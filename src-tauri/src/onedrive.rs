/// On Windows, the OneDrive client sets one or more of these environment
/// variables to the local path it keeps in sync with the cloud —
/// e.g. `C:\Users\<name>\OneDrive`. We use this only to *suggest* a default
/// folder in the picker; the user can always browse to a different one
/// (a OneDrive subfolder, a different sync client, or any shared folder).
#[tauri::command]
pub fn detect_onedrive_path() -> Option<String> {
    for var in ["OneDriveConsumer", "OneDriveCommercial", "OneDrive"] {
        if let Ok(path) = std::env::var(var) {
            if !path.trim().is_empty() {
                return Some(path);
            }
        }
    }
    None
}
