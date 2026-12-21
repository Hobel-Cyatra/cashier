pub mod database;
pub mod identity;
pub mod preferences;

use database::{AppResult, Database, Fault, cash};
use preferences::Preferences;
use serde_json::Value;
use tauri::{Emitter, Manager, State, WebviewUrl, WebviewWindow, WebviewWindowBuilder};

type AppState = Result<Database, &'static str>;

static LOG_PATH: std::sync::OnceLock<std::path::PathBuf> = std::sync::OnceLock::new();

fn log_failure(message: &str) {
    if cfg!(debug_assertions) {
        eprintln!("{message}");
        return;
    }
    use std::io::Write;
    if let Some(path) = LOG_PATH.get()
        && let Ok(mut file) = std::fs::OpenOptions::new()
            .create(true)
            .append(true)
            .open(path)
    {
        let _ = writeln!(file, "{} {message}", database::now());
    }
}

fn database_error(error: impl std::fmt::Display) -> &'static str {
    log_failure(&format!("Database operation failed: {error}"));
    "database_unavailable"
}

#[tauri::command]
async fn get_preferences(state: State<'_, AppState>) -> Result<Preferences, &'static str> {
    let database = state.inner().as_ref().map_err(|code| *code)?;
    database.preferences().map_err(database_error)
}

#[tauri::command]
async fn set_theme(
    state: State<'_, AppState>,
    request: Preferences,
    window: WebviewWindow,
) -> Result<(), &'static str> {
    let database = state.inner().as_ref().map_err(|code| *code)?;
    database.set_theme(request.theme).map_err(database_error)?;
    notify(&window, "theme-changed");
    Ok(())
}

fn db<'a>(state: &'a State<'_, AppState>) -> AppResult<&'a Database> {
    state.inner().as_ref().map_err(|_| {
        Fault::new(
            "",
            "Basis data tidak tersedia. Tutup aplikasi lalu coba lagi.",
        )
    })
}
fn window_error(error: tauri::Error) -> Fault {
    log_failure(&format!("Window operation failed: {error}"));
    Fault::new(
        "",
        "Jendela tidak dapat dibuka atau ditutup. Silakan coba lagi.",
    )
}
fn notify(window: &WebviewWindow, event: &str) {
    let other = if window.label() == "main" {
        "counter"
    } else {
        "main"
    };
    if let Some(peer) = window.get_webview_window(other) {
        let _ = peer.emit_to(other, event, ());
    }
}

#[tauri::command]
async fn launch(state: State<'_, AppState>) -> AppResult<Value> {
    db(&state)?.launch()
}
#[tauri::command]
async fn register_owner(state: State<'_, AppState>, request: identity::Owner) -> AppResult<()> {
    db(&state)?.register_owner(request)
}
#[tauri::command]
async fn finish_setup(state: State<'_, AppState>, request: identity::Store) -> AppResult<()> {
    db(&state)?.finish_setup(request)
}
#[tauri::command]
async fn login(state: State<'_, AppState>, identifier: String, password: String) -> AppResult<()> {
    db(&state)?.login(&identifier, &password)
}
#[tauri::command]
async fn logout(
    state: State<'_, AppState>,
    ticket: String,
    window: WebviewWindow,
    peer_checked: bool,
) -> AppResult<()> {
    let other = if window.label() == "main" {
        "counter"
    } else {
        "main"
    };
    if !peer_checked && let Some(peer) = window.get_webview_window(other) {
        let user = db(&state)?.authorized(&ticket, false, |_, a| Ok(a.id))?;
        focus(&peer)?;
        return peer
            .emit_to(other, "confirm-logout", user)
            .map_err(window_error);
    }
    db(&state)?.logout(&ticket)?;
    notify(&window, "session-changed");
    Ok(())
}
#[tauri::command]
async fn admin_snapshot(
    state: State<'_, AppState>,
    ticket: String,
    section: String,
) -> AppResult<Value> {
    db(&state)?.admin_snapshot(&ticket, &section)
}
#[tauri::command]
async fn admin_action(
    state: State<'_, AppState>,
    ticket: String,
    request: identity::Action,
    window: WebviewWindow,
) -> AppResult<Value> {
    let result = db(&state)?.admin_action(&ticket, request)?;
    notify(&window, "session-changed");
    Ok(result)
}
#[tauri::command]
async fn cash_snapshot(
    state: State<'_, AppState>,
    ticket: String,
    counter: bool,
) -> AppResult<Value> {
    db(&state)?.authorized(&ticket, false, |c, a| {
        if !a.module(if counter { "counter" } else { "cash" }) {
            return Err(Fault::denied());
        }
        cash::snapshot(c, a, counter)
    })
}
#[tauri::command]
async fn cash_execute(
    state: State<'_, AppState>,
    ticket: String,
    request: cash::Request,
    window: WebviewWindow,
) -> AppResult<()> {
    db(&state)?.authorized(&ticket, true, |c, a| cash::execute(c, a, request))?;
    notify(&window, "ledger-changed");
    Ok(())
}
fn focus(window: &WebviewWindow) -> AppResult<()> {
    window
        .unminimize()
        .and_then(|()| window.set_focus())
        .map_err(window_error)
}
#[tauri::command]
async fn counter_open(window: WebviewWindow) -> bool {
    window.get_webview_window("counter").is_some()
}
#[tauri::command]
async fn open_counter(
    state: State<'_, AppState>,
    ticket: String,
    window: WebviewWindow,
) -> AppResult<Vec<(i64, String)>> {
    let blocked = db(&state)?.authorized(&ticket, false, |c, a| {
        if !a.module("counter") {
            return Err(Fault::denied());
        }
        cash::blockers(c)
    })?;
    if blocked.is_empty() {
        if let Some(other) = window.get_webview_window("counter") {
            focus(&other)?;
        } else {
            WebviewWindowBuilder::new(
                window.app_handle(),
                "counter",
                WebviewUrl::App("index.html".into()),
            )
            .title("Kas Cepat · Hobel Cyatra")
            .maximized(true)
            .visible(false)
            .min_inner_size(560., 480.)
            .build()
            .map_err(window_error)?;
        }
    }
    Ok(blocked)
}
#[tauri::command]
async fn show_cash(
    state: State<'_, AppState>,
    ticket: String,
    initial: String,
    window: WebviewWindow,
) -> AppResult<()> {
    let code = match initial.as_str() {
        "sessions" => "cash.session.read",
        "settings" => "cash.setting.read",
        _ => return Err(Fault::denied()),
    };
    db(&state)?.authorized(&ticket, false, |_, a| a.require(code))?;
    let main = window
        .get_webview_window("main")
        .ok_or_else(Fault::internal)?;
    focus(&main)?;
    main.emit_to("main", "show-cash", initial)
        .map_err(window_error)
}
#[tauri::command]
async fn close_counter(window: WebviewWindow) -> AppResult<()> {
    if window.label() != "counter" {
        return Err(Fault::denied());
    }
    window.destroy().map_err(window_error)
}
#[tauri::command]
async fn log_path() -> AppResult<String> {
    LOG_PATH
        .get()
        .map(|p| p.display().to_string())
        .ok_or_else(Fault::internal)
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
                    let _ = LOG_PATH.set(path.join("critical.log"));
                    let original = std::panic::take_hook();
                    std::panic::set_hook(Box::new(move |info| {
                        if cfg!(debug_assertions) {
                            original(info);
                        } else {
                            log_failure(&format!("Unexpected panic at {:?}", info.location()));
                        }
                    }));
                    Database::open(&path).map_err(database_error)
                });
            app.manage(database);
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            get_preferences,
            set_theme,
            launch,
            register_owner,
            finish_setup,
            login,
            logout,
            admin_snapshot,
            admin_action,
            cash_snapshot,
            cash_execute,
            open_counter,
            show_cash,
            close_counter,
            log_path,
            counter_open
        ])
        .run(tauri::generate_context!())
        .expect("Failed to start the desktop runtime");
}
