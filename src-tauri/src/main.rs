// Prevents an extra console window from appearing on Windows in release builds.
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

mod http_client;
mod github_auth;
mod onedrive;

fn main() {
    tauri::Builder::default()
        .plugin(tauri_plugin_shell::init())
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_fs::init())
        .invoke_handler(tauri::generate_handler![
            http_client::execute_request,
            github_auth::github_device_start,
            github_auth::github_poll_token,
            github_auth::github_fetch_user,
            onedrive::detect_onedrive_path
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
