use crate::preferences::{Preferences, Theme};
use rusqlite::Connection;
use rusqlite_migration::{M, Migrations};
use std::{error::Error, fs, path::Path, sync::Mutex, time::Duration};

const MIGRATIONS: &[M<'_>] = &[M::up(include_str!("../migrations/001_preferences.sql"))];

type Result<T> = std::result::Result<T, Box<dyn Error + Send + Sync>>;

pub struct Database(Mutex<Connection>);

impl Database {
    pub fn open(directory: &Path) -> Result<Self> {
        fs::create_dir_all(directory)?;
        let mut connection = Connection::open(directory.join("cashier.sqlite3"))?;
        connection.busy_timeout(Duration::from_secs(5))?;
        connection.pragma_update(None, "foreign_keys", true)?;
        connection.pragma_update(None, "journal_mode", "WAL")?;
        Migrations::from_slice(MIGRATIONS).to_latest(&mut connection)?;
        Ok(Self(Mutex::new(connection)))
    }

    pub fn preferences(&self) -> Result<Preferences> {
        let connection = self.0.lock().map_err(|_| "Database lock poisoned")?;
        let stored: String =
            connection.query_row("SELECT theme FROM preferences WHERE id = 1", [], |row| {
                row.get(0)
            })?;
        Ok(Preferences {
            theme: Theme::parse(&stored).ok_or("Unknown stored theme")?,
        })
    }

    pub fn set_theme(&self, theme: Theme) -> Result<()> {
        let connection = self.0.lock().map_err(|_| "Database lock poisoned")?;
        let updated = connection.execute(
            "UPDATE preferences SET theme = ?1 WHERE id = 1",
            [theme.as_str()],
        )?;
        if updated != 1 {
            return Err("Missing preferences row".into());
        }
        Ok(())
    }
}
