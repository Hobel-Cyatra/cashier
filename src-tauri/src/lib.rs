pub mod database;
pub mod preferences;

use database::Database;
use preferences::Preferences;
use tauri::{Manager, State};

type AppState = Result<Database, &'static str>;

fn database_error(error: impl std::fmt::Display) -> &'static str {
    eprintln!("Database operation failed: {error}");
    "database_unavailable"
}

#[tauri::command]
async fn get_preferences(state: State<'_, AppState>) -> Result<Preferences, &'static str> {
    let database = state.inner().as_ref().map_err(|code| *code)?;
    database.preferences().map_err(database_error)
}

#[tauri::command]
async fn set_theme(state: State<'_, AppState>, request: Preferences) -> Result<(), &'static str> {
    let database = state.inner().as_ref().map_err(|code| *code)?;
    database.set_theme(request.theme).map_err(database_error)
}

pub fn run() {
    tauri::Builder::default()
        .setup(|app| {
            let database = app
                .path()
                .app_local_data_dir()
                .map_err(database_error)
                .and_then(|mut path| {
                    if cfg!(debug_assertions) {
                        path.push("dev");
                    }
                    Database::open(&path).map_err(database_error)
                });
            app.manage(database);
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![get_preferences, set_theme])
        .run(tauri::generate_context!())
        .expect("Failed to start the desktop runtime");
}
