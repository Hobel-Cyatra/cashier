use super::*;
use crate::database::test_db;

fn run(c: &Connection, actor: &Actor, data: Value) -> AppResult<()> {
    let tx = c.unchecked_transaction()?;
    execute(&tx, actor, serde_json::from_value(data).unwrap())?;
    tx.commit()?;
    Ok(())
}

fn ok(c: &Connection, data: Value) {
    run(c, &Actor::owner(), data).unwrap();
}

fn view(c: &Connection, counter: bool) -> Value {
    snapshot(c, &Actor::owner(), counter).unwrap()
}

fn account_id(c: &Connection, name: &str) -> Id {
    c.query_row("SELECT id FROM cash_accounts WHERE name=?", [name], |r| {
        r.get(0)
    })
    .unwrap()
}

fn session_id(c: &Connection) -> Id {
    c.query_row("SELECT id FROM cash_sessions", [], |r| r.get(0))
        .unwrap()
}

fn entry_id(c: &Connection, kind: &str) -> Id {
    c.query_row("SELECT id FROM cash_entries WHERE kind=?", [kind], |r| {
        r.get(0)
    })
    .unwrap()
}

fn setup() -> Connection {
    let c = test_db();
    for (name, kind, amount) in [
        ("Laci", "cash", "100"),
        ("Bank", "bank", "200"),
        ("Dompet", "wallet", "0"),
    ] {
        ok(
            &c,
            json!({"action":"account","name":name,"kind":kind,"amount":amount}),
        );
    }
    assert_eq!(view(&c, false)["accounts"][0]["active"], false);
    let mut settings = view(&c, false)["settings"].take();
    settings["sale"] = json!(account_id(&c, "Laci"));
    ok(&c, json!({"action":"settings","settings":settings}));
    ok(
        &c,
        json!({"action":"activate","accounts":[account_id(&c, "Laci"),account_id(&c, "Bank")]}),
    );
    c
}

fn open(c: &Connection) {
    ok(c, json!({"action":"open","actual":"100","confirmation":""}));
}

#[test]
fn opening_and_signed_adjustments_round_trip_without_floats() {
    let c = test_db();
    for (name, amount, want) in [
        ("A", "2600000.897650", "2600000.89765"),
        ("B", "9256009.220000", "9256009.22"),
        ("C", "10000.000000", "10000"),
        ("D", "10000.000001", "10000.000001"),
        ("E", "0.010020", "0.01002"),
        ("F", "0.000001", "0.000001"),
        ("G", "0", "0"),
        ("H", "9223372036854.775807", "9223372036854.775807"),
    ] {
        ok(
            &c,
            json!({"action":"account","name":name,"kind":"cash","amount":amount}),
        );
        let state = view(&c, false);
        assert_eq!(
            state["accounts"].as_array().unwrap().last().unwrap()["balance"],
            want
        );
        assert_eq!(
            state["transactions"].as_array().unwrap().last().unwrap()["lines"][0]["amount"],
            want
        );
    }
    for invalid in ["-1", "0.0000001", "1e2", "9223372036854.775808"] {
        assert!(
            run(
                &c,
                &Actor::owner(),
                json!({"action":"account","name":"I","kind":"bank","amount":invalid})
            )
            .is_err()
        );
    }
    ok(
        &c,
        json!({"action":"transaction","kind":"adjustment","account":account_id(&c, "G"),"amount":"-9223372036854.775808","description":"a".repeat(50),"post":true}),
    );
    assert_eq!(
        view(&c, false)["accounts"][6]["balance"],
        "-9223372036854.775808"
    );
}

#[test]
fn session_freezes_member_accounts_but_not_other_accounts() {
    let c = setup();
    ok(
        &c,
        json!({"action":"transaction","kind":"transfer","account":account_id(&c, "Dompet"),"destination":account_id(&c, "Bank"),"amount":"1","description":"Kirim","post":false}),
    );
    open(&c);
    ok(
        &c,
        json!({"action":"activate","accounts":[account_id(&c, "Dompet")]}),
    );
    assert!(
        run(
            &c,
            &Actor::owner(),
            json!({"action":"post","id":entry_id(&c, "transfer")})
        )
        .is_err()
    );
    ok(
        &c,
        json!({"action":"transaction","kind":"income","account":account_id(&c, "Dompet"),"amount":"0.1","description":"Jual","post":true}),
    );
    ok(
        &c,
        json!({"action":"transaction","kind":"income","account":account_id(&c, "Dompet"),"amount":"0.2","description":"Jual","post":true}),
    );
    assert_eq!(view(&c, false)["accounts"][2]["balance"], "0.3");
    assert!(
        run(
            &c,
            &Actor::owner(),
            json!({"action":"payment","kind":"sale","session":session_id(&c),"amount":"1","receiver":account_id(&c, "Dompet")})
        )
        .is_err()
    );
    ok(
        &c,
        json!({"action":"close","session":session_id(&c),"closing":"100"}),
    );
    assert_eq!(view(&c, false)["transactions"][3]["status"], "draft");
    ok(&c, json!({"action":"post","id":entry_id(&c, "transfer")}));
    assert_eq!(view(&c, false)["accounts"][2]["balance"], "-0.7");
    assert!(
        run(
            &c,
            &Actor::owner(),
            json!({"action":"post","id":entry_id(&c, "transfer")})
        )
        .is_err()
    );
    ok(
        &c,
        json!({"action":"transaction","kind":"reversal","reversal":entry_id(&c, "transfer"),"description":"a".repeat(100),"post":true}),
    );
    assert_eq!(view(&c, false)["accounts"][2]["balance"], "0.3");
}

#[test]
fn deferred_adjustment_excludes_later_payments_and_posts_once() {
    let c = setup();
    let mut request = json!({"action":"open","actual":"97","confirmation":""});
    assert!(run(&c, &Actor::owner(), request.clone()).is_err());
    request["confirmation"] = json!("Saya memutuskan selesaikan nanti");
    ok(&c, request);
    ok(
        &c,
        json!({"action":"payment","kind":"sale","session":session_id(&c),"amount":"10","receiver":account_id(&c, "Laci")}),
    );
    let close = json!({"action":"close","session":session_id(&c),"closing":"107"});
    assert!(run(&c, &Actor::owner(), close.clone()).is_err());
    let adjust = json!({"action":"adjust","session":session_id(&c),"description":"a".repeat(50)});
    let ordinary = Actor {
        owner: false,
        permissions: vec![
            "cash.transaction.read".into(),
            "cash.transaction.post".into(),
        ],
        ..Actor::owner()
    };
    assert!(run(&c, &ordinary, adjust.clone()).is_err());
    ok(&c, adjust.clone());
    assert!(run(&c, &Actor::owner(), adjust).is_err());
    let active = &view(&c, true)["active"];
    assert_eq!(active["discrepancy"], "0");
    assert_eq!(active["accounts"][0]["adjustment"], "-3");
    assert_eq!(active["accounts"][0]["balance"], "107");
    ok(&c, close);
    assert_eq!(view(&c, false)["accounts"][0]["balance"], "97");
    assert_eq!(blockers(&c).unwrap().len(), 1);
    assert!(
        run(
            &c,
            &Actor::owner(),
            json!({"action":"open","actual":"97","confirmation":""})
        )
        .is_err()
    );
    ok(&c, json!({"action":"postSession","session":session_id(&c)}));
    assert_eq!(view(&c, false)["accounts"][0]["balance"], "107");
    assert!(blockers(&c).unwrap().is_empty());
}

#[test]
fn transfer_keeps_five_components_and_rechecks_fractional_ranges() {
    let c = setup();
    for (lower, upper, fee) in [("0", "100000", "3000"), ("100000", "200000", "5000")] {
        ok(
            &c,
            json!({"action":"tariff","kind":"transfer","lower":lower,"upper":upper,"fee":fee}),
        );
    }
    assert!(run(&c,&Actor::owner(),json!({"action":"tariff","kind":"transfer","lower":"99999.999999","upper":"100000","fee":"1"})).is_err());
    open(&c);
    let cashier = Actor {
        owner: false,
        permissions: vec![
            "counter.transaction.read".into(),
            "counter.transaction.create".into(),
        ],
        ..Actor::owner()
    };
    let mut payment = json!({"action":"payment","session":session_id(&c),"kind":"transfer","amount":"100000","receiver":account_id(&c, "Laci"),"feeAccount":account_id(&c, "Laci"),"source":account_id(&c, "Bank"),"fee":"3000","platformFee":"2500","platformSource":account_id(&c, "Bank")});
    run(&c, &cashier, payment.clone()).unwrap();
    let active = &view(&c, true)["active"];
    assert_eq!(
        active["transactions"][0]["lines"].as_array().unwrap().len(),
        5
    );
    assert_eq!(active["transactions"][0]["total"], "105500");
    assert_eq!(active["transactions"][0]["fee"], "3000");
    assert_eq!(active["accounts"][0]["incoming"], "105500");
    assert_eq!(active["accounts"][1]["outgoing"], "102500");
    payment["amount"] = json!("100000.000001");
    assert!(run(&c, &cashier, payment.clone()).is_err());
    payment["fee"] = json!("5000");
    run(&c, &cashier, payment).unwrap();
    assert_eq!(view(&c, false)["active"]["transactions"], json!([]));
    assert_eq!(view(&c, true)["transactions"], json!([]));
    assert!(snapshot(&c, &cashier, false).is_err());
}

#[test]
fn overflow_rolls_back_the_whole_session_and_a_retry_cannot_post_twice() {
    let c = setup();
    open(&c);
    for account in [account_id(&c, "Laci"), account_id(&c, "Bank")] {
        ok(
            &c,
            json!({"action":"payment","kind":"sale","session":session_id(&c),"amount":"1","receiver":account}),
        );
    }
    ok(
        &c,
        json!({"action":"close","session":session_id(&c),"closing":"101"}),
    );
    ok(
        &c,
        json!({"action":"transaction","kind":"income","account":account_id(&c, "Bank"),"amount":"9223372036654.775807","description":"Masuk","post":true}),
    );
    let post = json!({"action":"postSession","session":session_id(&c)});
    assert!(run(&c, &Actor::owner(), post.clone()).is_err());
    assert_eq!(view(&c, false)["accounts"][0]["balance"], "100");
    assert_eq!(view(&c, false)["sessions"][0]["status"], "draft");
    ok(
        &c,
        json!({"action":"transaction","kind":"expense","account":account_id(&c, "Bank"),"amount":"1","description":"Keluar","post":true}),
    );
    ok(&c, post.clone());
    assert!(run(&c, &Actor::owner(), post).is_err());
    assert_eq!(view(&c, false)["accounts"][0]["balance"], "101");
    assert_eq!(view(&c, false)["sessions"][0]["status"], "posted");
}

#[test]
fn failed_close_keeps_session_running_and_unposted_sessions_never_age_out() {
    let c = setup();
    open(&c);
    c.execute_batch(
        "CREATE TEMP TRIGGER closing_failure BEFORE INSERT ON cash_entries WHEN NEW.kind='session'
        BEGIN SELECT RAISE(ABORT,'simulated insert failure'); END;",
    )
    .unwrap();
    let close = json!({"action":"close","session":session_id(&c),"closing":"100"});
    assert!(run(&c, &Actor::owner(), close.clone()).is_err());
    assert_eq!(view(&c, true)["active"]["id"], json!(session_id(&c)));
    assert!(blockers(&c).unwrap().is_empty());
    c.execute_batch("DROP TRIGGER closing_failure;").unwrap();
    ok(&c, close.clone());
    assert!(run(&c, &Actor::owner(), close).is_err());
    c.execute(
        "UPDATE cash_sessions SET closed_at='2000-01-01T00:00:00' WHERE id=?",
        [session_id(&c)],
    )
    .unwrap();
    assert_eq!(
        blockers(&c).unwrap(),
        vec![(session_id(&c), "2000-01-01T00:00:00".to_owned())]
    );
    assert!(
        run(
            &c,
            &Actor::owner(),
            json!({"action":"open","actual":"100","confirmation":""})
        )
        .is_err()
    );
    assert!(
        run(
            &c,
            &Actor::owner(),
            json!({"action":"post","id":entry_id(&c, "session")})
        )
        .is_err()
    );
}

#[test]
fn deferred_drawer_adjustment_cannot_make_the_session_unrecoverable() {
    let c = setup();
    ok(
        &c,
        json!({"action":"open","actual":"9223372036854.775807","confirmation":"Saya memutuskan selesaikan nanti"}),
    );
    let sale = json!({"action":"payment","session":session_id(&c),"kind":"sale","amount":"0.000001","receiver":account_id(&c, "Laci")});
    assert!(run(&c, &Actor::owner(), sale).is_err());
    ok(
        &c,
        json!({"action":"adjust","session":session_id(&c),"description":"x".repeat(50)}),
    );
    let active = &view(&c, true)["active"];
    assert_eq!(active["transactions"], json!([]));
    assert_eq!(active["accounts"][0]["balance"], "9223372036854.775807");
}

fn with_permissions(permissions: &[&str]) -> Actor {
    Actor {
        owner: false,
        permissions: permissions.iter().map(|s| s.to_string()).collect(),
        ..Actor::owner()
    }
}

#[test]
fn restricted_snapshots_only_expose_authorized_history_and_balances() {
    let c = setup();
    open(&c);
    ok(
        &c,
        json!({"action":"payment","session":session_id(&c),"kind":"voucher","amount":"30","receiver":account_id(&c, "Laci")}),
    );
    let accounts = snapshot(&c, &with_permissions(&["cash.account.read"]), false).unwrap();
    assert!(accounts["active"].is_null());
    assert_eq!(accounts["transactions"], json!([]));
    let cashier = with_permissions(&["counter.transaction.read", "counter.transaction.create"]);
    let read = snapshot(&c, &cashier, true).unwrap();
    assert_eq!(read["active"]["transactions"][0]["total"], "30");
    assert_eq!(read["active"]["accounts"][0]["opening"], "0");
    assert_eq!(read["active"]["actual"], "0");
    let custom = json!({"action":"payment","session":session_id(&c),"kind":"custom","amount":"3","outgoing":"4","receiver":account_id(&c, "Laci"),"source":account_id(&c, "Bank")});
    assert!(run(&c, &cashier, custom.clone()).is_err());
    ok(&c, custom);
    ok(
        &c,
        json!({"action":"close","session":session_id(&c),"closing":"133"}),
    );
    let read = snapshot(&c, &cashier, true).unwrap();
    assert_eq!(read["sessions"], json!([]));
    assert_eq!(read["blockers"][0][0], json!(session_id(&c)));
    let counter = snapshot(&c, &with_permissions(&["counter.history.read"]), true).unwrap();
    assert_eq!(counter["sessions"][0]["accounts"][1]["outgoing"], "4");
    assert_eq!(counter["transactions"], json!([]));
    let kas = snapshot(&c, &with_permissions(&["cash.session.read"]), false).unwrap();
    assert_eq!(kas["sessions"], counter["sessions"]);
    assert_eq!(kas["transactions"], json!([]));
    assert_eq!(kas["accounts"][0]["balance"], "0");
    assert_eq!(kas["accounts"].as_array().unwrap().len(), 2);
}

#[test]
fn invalid_inputs_do_not_change_settings_or_accept_fabricated_payment_components() {
    let c = setup();
    let original = view(&c, false)["settings"].clone();
    let mut s = original.clone();
    s["platformFee"] = json!("2500");
    let save = |s: &Value| {
        run(
            &c,
            &Actor::owner(),
            json!({"action":"settings","settings":s}),
        )
    };
    assert_eq!(save(&s).unwrap_err().field, "platformSource");
    s["platformSource"] = json!(account_id(&c, "Bank"));
    s["withdrawal"]["source"] = json!(account_id(&c, "Bank"));
    assert_eq!(save(&s).unwrap_err().field, "withdrawalSource");
    assert_eq!(view(&c, false)["settings"], original);
    s["withdrawal"]["source"] = json!(account_id(&c, "Laci"));
    save(&s).unwrap();
    ok(
        &c,
        json!({"action":"tariff","kind":"withdrawal","lower":"0","upper":"10000000","fee":"3000"}),
    );
    open(&c);
    let mut input = json!({"action":"payment","session":session_id(&c),"kind":"withdrawal","amount":"100000","receiver":account_id(&c, "Bank"),"source":account_id(&c, "Laci"),"feeAccount":account_id(&c, "Bank"),"fee":"3000"});
    let mut forged = input.clone();
    forged["total"] = json!("5");
    assert!(serde_json::from_value::<Request>(forged).is_err());
    input["platformFee"] = json!("2500");
    assert!(run(&c, &Actor::owner(), input.clone()).is_err());
    input.as_object_mut().unwrap().remove("platformFee");
    ok(&c, input);
    ok(
        &c,
        json!({"action":"removeTariff","id":view(&c,false)["tariffs"][0]["id"]}),
    );
    let active = &view(&c, true)["active"];
    assert_eq!(active["accounts"][1]["incoming"], "103000");
    assert_eq!(active["accounts"][0]["outgoing"], "100000");
    assert_eq!(active["transactions"][0]["fee"], "3000");
}
