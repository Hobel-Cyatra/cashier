use super::*;
use serde_json::json;

#[test]
fn user_admin_cannot_grant_cash_privileges_or_reset_a_more_privileged_account() {
    let temp = tempfile::tempdir().unwrap();
    let db = Database::open(temp.path()).unwrap();
    let ticket = initialized(&db);
    let run = |t: &str, v: Value| db.admin_action(t, serde_json::from_value(v).unwrap());
    let user = |username: &str, roles: Vec<i64>| json!({"action":"user","profile":{"name":"Adi","username":username,"email":"","address":"","mobile":"","phone":"","npwp":""},"roles":roles});
    let password = run(&ticket, user("admin", vec![3])).unwrap();
    run(&ticket, user("kasir", vec![1])).unwrap();
    db.logout(&ticket).unwrap();
    db.login("admin", password.as_str().unwrap()).unwrap();
    let state = db.launch().unwrap();
    let ticket = state["ticket"].as_str().unwrap();
    let mut change = user("admin", vec![1, 3]);
    change["id"] = json!(2);
    assert!(run(ticket, change).is_err());
    assert!(run(ticket, user("baru", vec![1])).is_err());
    assert!(run(ticket, json!({"action":"reset","id":3})).is_err());
    assert!(
        run(
            ticket,
            json!({"action":"role","name":"Kas","permissions":["cash.session.post"]})
        )
        .is_err()
    );
    run(
        ticket,
        json!({"action":"role","name":"Lihat pengguna","permissions":["user.account.read"]}),
    )
    .unwrap();
    run(ticket, user("aman", vec![5])).unwrap();
}

#[test]
fn failed_write_records_a_sanitized_incident_after_rollback() {
    let temp = tempfile::tempdir().unwrap();
    let db = Database::open(temp.path()).unwrap();
    let ticket = initialized(&db);
    let failure: AppResult<()> = db.authorized(&ticket, true, |c, _| {
        c.execute("UPDATE users SET name='Changed' WHERE id=1", [])?;
        c.execute("UPDATE missing_test_table SET id=1", [])?;
        Ok(())
    });
    let message = serde_json::to_string(&failure.unwrap_err()).unwrap();
    assert!(!message.contains("missing_test_table"));
    assert_eq!(db.launch().unwrap()["user"]["name"], "Admin Utama");
    let entries = db.admin_snapshot(&ticket, "activity").unwrap();
    assert_eq!(entries["entries"][0]["entity"], "error");
    assert!(!entries.to_string().contains("missing_test_table"));
}

#[test]
fn an_administrator_changes_their_own_password_through_the_profile_only() {
    let temp = tempfile::tempdir().unwrap();
    let db = Database::open(temp.path()).unwrap();
    let ticket = initialized(&db);
    let command=serde_json::from_value(json!({"action":"user","profile":{"username":"lina","name":"Lina","mobile":"","email":"","phone":"","address":"","npwp":""},"roles":[3]})).unwrap();
    let generated = db.admin_action(&ticket, command).unwrap();
    db.logout(&ticket).unwrap();
    db.login("lina", generated.as_str().unwrap()).unwrap();
    let state = db.launch().unwrap();
    let ticket = state["ticket"].as_str().unwrap();
    let reset = serde_json::from_value(json!({"action":"reset","id":2})).unwrap();
    assert!(db.admin_action(ticket, reset).is_err());
    let status =
        serde_json::from_value(json!({"action":"status","id":2,"state":"disabled"})).unwrap();
    assert!(db.admin_action(ticket, status).is_err());
}

fn create_owner(db: &Database) {
    let request = serde_json::from_value(json!({
        "username":"owner","name":"Admin Utama","password":"StrongPass","confirm":"StrongPass",
        "mobile":"08123456789","email":"owner@example.test","phone":""
    }))
    .unwrap();
    db.register_owner(request).unwrap();
}
fn initialized(db: &Database) -> String {
    create_owner(db);
    db.finish_setup(serde_json::from_value(json!({"name":"Toko Kita","address":"Jalan Panjang 10","company":"","phone":"","mobile":"0812345678","npwp":""})).unwrap()).unwrap();
    db.login("owner", "StrongPass").unwrap();
    db.launch().unwrap()["ticket"].as_str().unwrap().to_owned()
}

#[test]
fn restart_never_skips_setup_and_only_current_day_session_persists() {
    let temp = tempfile::tempdir().unwrap();
    let db = Database::open(temp.path()).unwrap();
    assert_eq!(db.launch().unwrap()["stage"], "owner");
    create_owner(&db);
    drop(db);
    let db = Database::open(temp.path()).unwrap();
    assert_eq!(db.launch().unwrap()["stage"], "store");
    assert!(db.login("owner", "StrongPass").is_err());
    let mut store = json!({"name":"Toko Kita","address":"Jalan Panjang 10","company":"","phone":"+62 21","mobile":"","npwp":""});
    assert_eq!(
        db.finish_setup(serde_json::from_value(store.clone()).unwrap())
            .unwrap_err()
            .field,
        "mobile"
    );
    store["mobile"] = json!("0812345678");
    db.finish_setup(serde_json::from_value(store).unwrap())
        .unwrap();
    assert_eq!(db.launch().unwrap()["stage"], "login");
    assert!(db.login("owner", "wrong").is_err());
    db.login("08123456789", "StrongPass").unwrap();
    drop(db);
    let db = Database::open(temp.path()).unwrap();
    let state = db.launch().unwrap();
    assert_eq!(state["user"]["username"], "owner");
    assert!(!state.to_string().contains("StrongPass"));
    db.0.lock()
        .unwrap()
        .execute("UPDATE login SET day='2000-01-01'", [])
        .unwrap();
    assert_eq!(db.launch().unwrap()["stage"], "login");
    assert!(
        db.authorized(state["ticket"].as_str().unwrap(), false, |_, _| Ok(()))
            .is_err()
    );
}

#[test]
fn generated_password_and_role_union_are_revoked_without_exposing_secrets() {
    let temp = tempfile::tempdir().unwrap();
    let db = Database::open(temp.path()).unwrap();
    let ticket = initialized(&db);
    let run = |t: &str, v: Value| db.admin_action(t, serde_json::from_value(v).unwrap());
    let input = json!({"action":"user","id":null,"profile":{"name":"Adi","username":"adi","email":"adi@example.test","address":"","mobile":"","phone":"","npwp":""},"roles":[1,2]});
    let password = run(&ticket, input.clone()).unwrap();
    let password = password.as_str().unwrap();
    assert_eq!(password.len(), 12);
    assert!(run(&ticket, input).is_err());
    assert!(
        run(
            &ticket,
            json!({"action":"status","id":1,"state":"disabled"})
        )
        .is_err()
    );
    assert!(run(&ticket, json!({"action":"reset","id":1})).is_err());
    let log = db.admin_snapshot(&ticket, "activity").unwrap().to_string();
    assert!(!log.contains(password));
    assert!(!log.contains("$argon"));
    db.logout(&ticket).unwrap();
    db.login("adi@example.test", password).unwrap();
    let current = db.launch().unwrap();
    let user_ticket = current["ticket"].as_str().unwrap();
    assert!(db.admin_snapshot(&ticket, "activity").is_err());
    assert!(db.admin_snapshot(user_ticket, "activity").is_err());
    db.authorized(user_ticket, false, |_, actor| {
        assert!(actor.can("cash.transaction.post") && actor.can("counter.session.open"));
        assert!(!actor.can("user.account.reset"));
        Ok(())
    })
    .unwrap();
    db.0.lock()
        .unwrap()
        .execute("UPDATE roles SET archived_at='2026-01-01' WHERE id=2", [])
        .unwrap();
    assert_eq!(db.launch().unwrap()["stage"], "login");
    assert!(db.login("adi", password).is_err());
}

#[test]
fn saved_counter_session_survives_logout_restart_and_posting() {
    let temp = tempfile::tempdir().unwrap();
    let db = Database::open(temp.path()).unwrap();
    let ticket = initialized(&db);
    fn change(db: &Database, ticket: &str, command: Value) -> AppResult<()> {
        db.authorized(ticket, true, |c, a| {
            cash::execute(c, a, serde_json::from_value(command).unwrap())
        })
    }
    change(
        &db,
        &ticket,
        json!({"action":"account","name":"Laci","kind":"cash","amount":"10000.000001"}),
    )
    .unwrap();
    let mut settings = db
        .authorized(&ticket, false, |c, a| cash::snapshot(c, a, false))
        .unwrap()["settings"]
        .take();
    settings["sale"] = json!(1);
    change(
        &db,
        &ticket,
        json!({"action":"settings","settings":settings}),
    )
    .unwrap();
    change(&db, &ticket, json!({"action":"activate","accounts":[1]})).unwrap();
    change(
        &db,
        &ticket,
        json!({"action":"open","actual":"10000.000001","confirmation":""}),
    )
    .unwrap();
    change(
        &db,
        &ticket,
        json!({"action":"payment","kind":"voucher","session":1,"amount":"0.1","receiver":1}),
    )
    .unwrap();
    db.logout(&ticket).unwrap();
    drop(db);
    let db = Database::open(temp.path()).unwrap();
    db.login("owner@example.test", "StrongPass").unwrap();
    let fresh = db.launch().unwrap()["ticket"].as_str().unwrap().to_string();
    let close = json!({"action":"close","session":1,"closing":"10000.300001"});
    assert!(change(&db, &ticket, close.clone()).is_err());
    change(
        &db,
        &fresh,
        json!({"action":"payment","kind":"sale","session":1,"amount":"0.2","receiver":1}),
    )
    .unwrap();
    change(&db, &fresh, close).unwrap();
    let view = || {
        db.authorized(&fresh, false, |c, a| cash::snapshot(c, a, false))
            .unwrap()
    };
    assert_eq!(view()["accounts"][0]["balance"], "10000.000001");
    assert_eq!(
        view()["sessions"][0]["transactions"]
            .as_array()
            .unwrap()
            .len(),
        2
    );
    let post = json!({"action":"postSession","session":1});
    change(&db, &fresh, post.clone()).unwrap();
    assert!(change(&db, &fresh, post).is_err());
    assert_eq!(view()["accounts"][0]["balance"], "10000.300001");
}

#[test]
fn custom_roles_password_reset_and_description_rules_persist() {
    let temp = tempfile::tempdir().unwrap();
    let db = Database::open(temp.path()).unwrap();
    let ticket = initialized(&db);
    let run = |request| db.admin_action(&ticket, serde_json::from_value(request).unwrap());
    assert!(run(json!({"action":"role","id":1,"name":"Override","permissions":[]})).is_err());
    assert!(run(json!({"action":"archive","id":1})).is_err());
    run(json!({"action":"role","name":"Pemantau","permissions":["cash.account.read"]})).unwrap();
    let user = json!({"action":"user","profile":{"username":"rita","name":"Rita","mobile":"","phone":"","email":"","address":"","npwp":""},"roles":[5]});
    let old = run(user.clone()).unwrap();
    run(json!({"action":"status","id":2,"state":"disabled"})).unwrap();
    assert!(run(user).is_err());
    run(json!({"action":"status","id":2,"state":"active"})).unwrap();
    let new = run(json!({"action":"reset","id":2})).unwrap();
    run(json!({"action":"rule","kind":"expense","enabled":true,"minimum":15})).unwrap();
    let view = db
        .authorized(&ticket, false, |c, a| cash::snapshot(c, a, false))
        .unwrap();
    assert_eq!(view["rules"]["expense"]["minimum"], 15);
    db.logout(&ticket).unwrap();
    assert!(db.login("rita", old.as_str().unwrap()).is_err());
    db.login("rita", new.as_str().unwrap()).unwrap();
    let state = db.launch().unwrap();
    assert_eq!(state["user"]["permissions"], json!(["cash.account.read"]));
    assert!(
        db.admin_snapshot(state["ticket"].as_str().unwrap(), "accounts")
            .is_err()
    );
}
