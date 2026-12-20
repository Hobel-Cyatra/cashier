use hobel_cyatra::{database::Database, preferences::Theme};
use rusqlite::Connection;
use tempfile::tempdir;

#[test]
fn migrates_once_and_persists_the_theme_after_reopening() {
    let temp = tempdir().unwrap();
    let directory = temp.path().join("data");
    let db = Database::open(&directory).unwrap();
    assert_eq!(db.preferences().unwrap().theme, Theme::System);
    db.set_theme(Theme::Dark).unwrap();
    drop(db);

    let reopened = Database::open(&directory).unwrap();
    assert_eq!(reopened.preferences().unwrap().theme, Theme::Dark);
    let connection = Connection::open(directory.join("cashier.sqlite3")).unwrap();
    let version: u32 = connection
        .pragma_query_value(None, "user_version", |row| row.get(0))
        .unwrap();
    assert_eq!(version, 1);
    let mode: String = connection
        .pragma_query_value(None, "journal_mode", |row| row.get(0))
        .unwrap();
    assert_eq!(mode, "wal");
    assert!(
        connection
            .execute("UPDATE preferences SET theme = ?1", ["invalid"])
            .is_err()
    );
    assert_eq!(reopened.preferences().unwrap().theme, Theme::Dark);
}

#[test]
fn refuses_newer_schemas_without_resetting_them() {
    let temp = tempdir().unwrap();
    let connection = Connection::open(temp.path().join("cashier.sqlite3")).unwrap();
    connection.pragma_update(None, "user_version", 999).unwrap();
    assert!(Database::open(temp.path()).is_err());
    let version: u32 = connection
        .pragma_query_value(None, "user_version", |row| row.get(0))
        .unwrap();
    assert_eq!(version, 999);
}
