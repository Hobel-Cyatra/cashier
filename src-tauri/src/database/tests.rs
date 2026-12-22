use super::*;
use serde_json::json;

fn role(db: &Database, name: &str) -> Id {
    db.0.lock()
        .unwrap()
        .query_row("SELECT id FROM roles WHERE name=?", [name], |r| r.get(0))
        .unwrap()
}

fn user_id(db: &Database, username: &str) -> Id {
    db.0.lock()
        .unwrap()
        .query_row("SELECT id FROM users WHERE username=?", [username], |r| {
            r.get(0)
        })
        .unwrap()
}

#[test]
fn user_admin_cannot_grant_cash_privileges_or_reset_a_more_privileged_account() {
    let temp = tempfile::tempdir().unwrap();
    let db = Database::open(temp.path()).unwrap();
    let ticket = initialized(&db);
    let run = |t: &str, v: Value| db.admin_action(t, serde_json::from_value(v).unwrap());
    let user = |username: &str, roles: Vec<Id>| json!({"action":"user","profile":{"name":"Adi","username":username,"email":"","address":"","mobile":"","phone":"","npwp":""},"roles":roles});
    let password = run(&ticket, user("admin", vec![role(&db, "User Admin")])).unwrap();
    run(&ticket, user("kasir", vec![role(&db, "Kas Admin")])).unwrap();
    db.logout(&ticket).unwrap();
    db.login("admin", password.as_str().unwrap()).unwrap();
    let state = db.launch().unwrap();
    let ticket = state["ticket"].as_str().unwrap();
    let mut change = user(
        "admin",
        vec![role(&db, "Kas Admin"), role(&db, "User Admin")],
    );
    change["id"] = json!(user_id(&db, "admin"));
    assert!(run(ticket, change).is_err());
    assert!(run(ticket, user("baru", vec![role(&db, "Kas Admin")])).is_err());
    assert!(run(ticket, json!({"action":"reset","id":user_id(&db,"kasir")})).is_err());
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
    run(ticket, user("aman", vec![role(&db, "Lihat pengguna")])).unwrap();
}

#[test]
fn failed_write_records_a_sanitized_incident_after_rollback() {
    let temp = tempfile::tempdir().unwrap();
    let db = Database::open(temp.path()).unwrap();
    let ticket = initialized(&db);
    let failure: AppResult<()> = db.authorized(&ticket, true, |c, _| {
        c.execute("UPDATE users SET name='Changed' WHERE owner=1", [])?;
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
    let command=serde_json::from_value(json!({"action":"user","profile":{"username":"lina","name":"Lina","mobile":"","email":"","phone":"","address":"","npwp":""},"roles":[role(&db,"User Admin")]})).unwrap();
    let generated = db.admin_action(&ticket, command).unwrap();
    db.logout(&ticket).unwrap();
    db.login("lina", generated.as_str().unwrap()).unwrap();
    let state = db.launch().unwrap();
    let ticket = state["ticket"].as_str().unwrap();
    let reset = serde_json::from_value(json!({"action":"reset","id":user_id(&db,"lina")})).unwrap();
    assert!(db.admin_action(ticket, reset).is_err());
    let status = serde_json::from_value(
        json!({"action":"status","id":user_id(&db,"lina"),"state":"disabled"}),
    )
    .unwrap();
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
fn only_current_authenticated_users_can_read_or_change_their_own_theme() {
    let temp = tempfile::tempdir().unwrap();
    let db = Database::open(temp.path()).unwrap();
    assert_eq!(db.preferences(None).unwrap().theme, Theme::System);
    let owner = initialized(&db);
    db.set_theme(&owner, Theme::Dark).unwrap();
    let request = json!({"action":"user","profile":{"username":"lina","name":"Lina","mobile":"","email":"","phone":"","address":"","npwp":""},"roles":[role(&db, "Kas Admin")]});
    let password = db
        .admin_action(&owner, serde_json::from_value(request).unwrap())
        .unwrap();
    let removed_state = json!({"action":"status","id":user_id(&db, "lina"),"state":"locked"});
    assert!(
        db.admin_action(&owner, serde_json::from_value(removed_state).unwrap())
            .is_err()
    );
    db.logout(&owner).unwrap();
    assert_eq!(db.preferences(Some(&owner)).unwrap().theme, Theme::System);
    db.login("lina", password.as_str().unwrap()).unwrap();
    let lina = db.launch().unwrap()["ticket"].as_str().unwrap().to_owned();
    assert_eq!(db.preferences(Some(&lina)).unwrap().theme, Theme::System);
    db.set_theme(&lina, Theme::Light).unwrap();
    assert!(db.set_theme(&owner, Theme::Dark).is_err());
    drop(db);
    let db = Database::open(temp.path()).unwrap();
    assert_eq!(db.preferences(Some(&lina)).unwrap().theme, Theme::Light);
    db.0.lock()
        .unwrap()
        .execute(
            "UPDATE users SET state='disabled' WHERE username='lina'",
            [],
        )
        .unwrap();
    assert_eq!(db.launch().unwrap()["stage"], "login");
    assert_eq!(db.preferences(Some(&lina)).unwrap().theme, Theme::System);
    assert!(db.set_theme(&lina, Theme::Dark).is_err());
    assert!(db.login("lina", password.as_str().unwrap()).is_err());
    db.login("owner", "StrongPass").unwrap();
    let fresh = db.launch().unwrap()["ticket"].as_str().unwrap().to_owned();
    assert_eq!(db.preferences(Some(&fresh)).unwrap().theme, Theme::Dark);
    db.0.lock()
        .unwrap()
        .execute("UPDATE login SET day='2000-01-01'", [])
        .unwrap();
    assert_eq!(db.preferences(Some(&fresh)).unwrap().theme, Theme::System);
    assert!(db.set_theme(&fresh, Theme::Light).is_err());
}

#[test]
fn reading_snapshots_and_preferences_never_appends_activity() {
    let temp = tempfile::tempdir().unwrap();
    let db = Database::open(temp.path()).unwrap();
    let ticket = initialized(&db);
    let entries = || {
        db.admin_snapshot(&ticket, "activity").unwrap()["entries"]
            .as_array()
            .unwrap()
            .len()
    };
    let initial = entries();
    for _ in 0..2 {
        db.launch().unwrap();
        db.preferences(Some(&ticket)).unwrap();
        for section in ["accounts", "roles", "permissions", "rules", "activity"] {
            db.admin_snapshot(&ticket, section).unwrap();
        }
        for counter in [false, true] {
            db.authorized(&ticket, false, |c, a| cash::snapshot(c, a, counter))
                .unwrap();
        }
    }
    assert_eq!(entries(), initial);
    db.admin_action(
        &ticket,
        serde_json::from_value(
            json!({"action":"rule","kind":"expense","enabled":true,"minimum":7}),
        )
        .unwrap(),
    )
    .unwrap();
    assert_eq!(entries(), initial + 1);
    db.logout(&ticket).unwrap();
    db.login("owner", "StrongPass").unwrap();
    let fresh = db.launch().unwrap()["ticket"].as_str().unwrap().to_owned();
    let log = db.admin_snapshot(&fresh, "activity").unwrap();
    assert_eq!(log["entries"].as_array().unwrap().len(), initial + 3);
}

#[test]
fn ipc_rejects_noncanonical_non_v7_and_numeric_identifiers() {
    for value in [
        json!(1),
        json!(""),
        json!("01890abc-0000-4000-8000-000000000000"),
        json!("01890abc-0000-7000-0000-000000000000"),
        json!("01890ABC-0000-7000-8000-000000000000"),
        json!("01890abc000070008000000000000000"),
    ] {
        assert!(
            serde_json::from_value::<cash::Request>(json!({"action":"post","id":value})).is_err()
        );
        assert!(serde_json::from_value::<Action>(json!({"action":"reset","id":value})).is_err());
    }
    let id = Id::new();
    assert_eq!(json!(id), id.to_string());
    assert_eq!(serde_json::from_value::<Id>(json!(id)).unwrap(), id);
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
fn login_distinguishes_a_wrong_password_from_an_inactive_account() {
    let temp = tempfile::tempdir().unwrap();
    let db = Database::open(temp.path()).unwrap();
    create_owner(&db);
    db.finish_setup(serde_json::from_value(json!({"name":"Toko Kita","address":"Jalan Panjang 10","company":"","phone":"","mobile":"0812345678","npwp":""})).unwrap()).unwrap();
    let wrong = db.login("owner", "WrongPass").unwrap_err();
    assert_eq!(wrong.field, "password");
    db.0.lock()
        .unwrap()
        .execute(
            "UPDATE users SET state='disabled' WHERE username='owner'",
            [],
        )
        .unwrap();
    let inactive = db.login("owner", "StrongPass").unwrap_err();
    assert_eq!(inactive.field, "identifier");
    assert!(inactive.message.contains("tidak aktif"));
    assert_ne!(wrong.message, inactive.message);
    assert_eq!(
        db.login("owner", "WrongPass").unwrap_err().field,
        "password"
    );
}

#[test]
fn generated_password_and_role_union_are_revoked_without_exposing_secrets() {
    let temp = tempfile::tempdir().unwrap();
    let db = Database::open(temp.path()).unwrap();
    let ticket = initialized(&db);
    let run = |t: &str, v: Value| db.admin_action(t, serde_json::from_value(v).unwrap());
    let input = json!({"action":"user","id":null,"profile":{"name":"Adi","username":"adi","email":"adi@example.test","address":"","mobile":"","phone":"","npwp":""},"roles":[role(&db,"Kas Admin"),role(&db,"Kas Counter Admin")]});
    let password = run(&ticket, input.clone()).unwrap();
    let password = password.as_str().unwrap();
    assert_eq!(password.len(), 12);
    assert!(run(&ticket, input).is_err());
    assert!(
        run(
            &ticket,
            json!({"action":"status","id":user_id(&db,"owner"),"state":"disabled"})
        )
        .is_err()
    );
    assert!(run(&ticket, json!({"action":"reset","id":user_id(&db,"owner")})).is_err());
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
        .execute(
            "UPDATE roles SET archived_at='2026-01-01' WHERE name='Kas Counter Admin'",
            [],
        )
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
    let drawer = db
        .authorized(&ticket, false, |c, a| cash::snapshot(c, a, false))
        .unwrap()["accounts"][0]["id"]
        .clone();
    settings["sale"] = drawer.clone();
    change(
        &db,
        &ticket,
        json!({"action":"settings","settings":settings}),
    )
    .unwrap();
    change(
        &db,
        &ticket,
        json!({"action":"activate","accounts":[drawer]}),
    )
    .unwrap();
    change(
        &db,
        &ticket,
        json!({"action":"open","actual":"10000.000001","confirmation":""}),
    )
    .unwrap();
    let session = db
        .authorized(&ticket, false, |c, a| cash::snapshot(c, a, true))
        .unwrap()["active"]["id"]
        .clone();
    change(
        &db,
        &ticket,
        json!({"action":"payment","kind":"voucher","session":session,"amount":"0.1","receiver":drawer}),
    )
    .unwrap();
    db.logout(&ticket).unwrap();
    drop(db);
    let db = Database::open(temp.path()).unwrap();
    db.login("owner@example.test", "StrongPass").unwrap();
    let fresh = db.launch().unwrap()["ticket"].as_str().unwrap().to_string();
    let close = json!({"action":"close","session":session,"closing":"10000.300001"});
    assert!(change(&db, &ticket, close.clone()).is_err());
    change(
        &db,
        &fresh,
        json!({"action":"payment","kind":"sale","session":session,"amount":"0.2","receiver":drawer}),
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
    let post = json!({"action":"postSession","session":session});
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
    assert!(
        run(json!({"action":"role","id":role(&db,"Kas Admin"),"name":"Override","permissions":[]}))
            .is_err()
    );
    assert!(run(json!({"action":"archive","id":role(&db,"Kas Admin")})).is_err());
    run(json!({"action":"role","name":"Pemantau","permissions":["cash.account.read"]})).unwrap();
    let user = json!({"action":"user","profile":{"username":"rita","name":"Rita","mobile":"","phone":"","email":"","address":"","npwp":""},"roles":[role(&db,"Pemantau")]});
    let old = run(user.clone()).unwrap();
    run(json!({"action":"status","id":user_id(&db,"rita"),"state":"disabled"})).unwrap();
    assert!(run(user).is_err());
    run(json!({"action":"status","id":user_id(&db,"rita"),"state":"active"})).unwrap();
    let new = run(json!({"action":"reset","id":user_id(&db,"rita")})).unwrap();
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
