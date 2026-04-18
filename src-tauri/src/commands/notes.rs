use crate::models::StickyNote;
use crate::storage;

#[tauri::command]
pub fn get_note(id: String) -> Result<StickyNote, String> {
    storage::load_note(&id)
}

#[tauri::command]
pub fn update_note(note: StickyNote) -> Result<StickyNote, String> {
    let mut note = note;
    note.updated_at = chrono::Utc::now().to_rfc3339();
    storage::save_note(&note)?;
    Ok(note)
}

#[tauri::command]
pub fn delete_note(id: String) -> Result<(), String> {
    storage::delete_note(&id)
}
