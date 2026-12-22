use hobel_cyatra::{
    database::{Database, UNSUPPORTED_SCHEMA},
    identity::Id,
    preferences::Theme,
};
use rusqlite::Connection;
use tempfile::tempdir;

#[test]
fn initial_schema_has_uuid_keys_and_preserves_contracts_on_reopen() {
    let temp = tempdir().unwrap();
    let directory = temp.path().join("data");
    let db = Database::open(&directory).unwrap();
    assert_eq!(db.launch().unwrap()["stage"], "owner");
    assert_eq!(db.preferences(None).unwrap().theme, Theme::System);
    db.transact(false, |c| {
        let version: u32 = c.pragma_query_value(None, "user_version", |row| row.get(0))?;
        assert_eq!(version, 1);
        let mode: String = c.pragma_query_value(None, "journal_mode", |row| row.get(0))?;
        assert_eq!(mode, "wal");
        let invalid_keys: i64 = c.query_row(
            "SELECT COUNT(*) FROM sqlite_schema t WHERE t.type='table'
             AND NOT EXISTS(SELECT 1 FROM pragma_table_info(t.name) p
                 WHERE p.name='id' AND p.pk=1 AND p.type='TEXT' AND p.dflt_value='uuid_v7()')",
            [], |r| r.get(0))?;
        assert_eq!(invalid_keys, 0);
        let mut ids = std::collections::BTreeSet::new();
        for row in c.prepare("SELECT id FROM permissions UNION ALL SELECT id FROM roles
            UNION ALL SELECT id FROM role_permissions UNION ALL SELECT id FROM description_rules
            UNION ALL SELECT id FROM cash_settings UNION ALL SELECT id FROM money_contract")?
            .query_map([], |r| r.get::<_, Id>(0))? {
            assert!(ids.insert(row?));
        }
        assert!(!ids.is_empty());
        for statement in [
            "INSERT INTO cash_settings DEFAULT VALUES",
            "INSERT INTO roles(id,name) VALUES('1','Incorrect ID')",
            "INSERT INTO role_permissions(role_id,permission_id) SELECT role_id,permission_id FROM role_permissions LIMIT 1",
            "INSERT INTO role_permissions(role_id,permission_id) SELECT uuid_v7(),id FROM permissions LIMIT 1",
        ] {
            let error = c.execute(statement, []).unwrap_err();
            assert_eq!(error.sqlite_error_code(), Some(rusqlite::ErrorCode::ConstraintViolation), "{error}");
        }
        Ok(())
    }).unwrap();
    drop(db);
    let reopened = Database::open(&directory).unwrap();
    assert_eq!(reopened.launch().unwrap()["stage"], "owner");
    reopened
        .transact(true, |c| {
            c.execute("UPDATE money_contract SET scale=2", [])?;
            Ok(())
        })
        .unwrap();
    drop(reopened);
    assert!(Database::open(&directory).is_err());
}

#[test]
fn unsupported_databases_are_left_intact_with_recovery_instructions() {
    for version in [0, 1, 2, 3, 999] {
        let temp = tempdir().unwrap();
        let path = temp.path().join("cashier.sqlite3");
        let legacy = Connection::open(&path).unwrap();
        legacy
            .execute_batch(
                "CREATE TABLE preferences(theme TEXT); INSERT INTO preferences VALUES('dark');",
            )
            .unwrap();
        legacy.pragma_update(None, "user_version", version).unwrap();
        drop(legacy);
        let before = std::fs::read(&path).unwrap();
        let error = Database::open(temp.path()).err().unwrap();
        assert_eq!(error.to_string(), UNSUPPORTED_SCHEMA);
        assert_eq!(std::fs::read(&path).unwrap(), before);
    }
}
