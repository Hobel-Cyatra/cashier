fn main() {
    let manifest = tauri_build::AppManifest::new().commands(&[
        "get_preferences",
        "set_theme",
        "launch",
        "register_owner",
        "finish_setup",
        "login",
        "logout",
        "admin_snapshot",
        "admin_action",
        "cash_snapshot",
        "cash_execute",
        "open_counter",
        "show_cash",
        "close_counter",
        "log_path",
        "counter_open",
    ]);
    tauri_build::try_build(tauri_build::Attributes::new().app_manifest(manifest))
        .expect("Failed to generate the desktop manifest");
}
