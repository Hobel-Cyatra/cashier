fn main() {
    let manifest = tauri_build::AppManifest::new().commands(&["get_preferences", "set_theme"]);
    tauri_build::try_build(tauri_build::Attributes::new().app_manifest(manifest))
        .expect("Failed to generate the desktop manifest");
}
