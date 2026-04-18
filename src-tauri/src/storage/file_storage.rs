use crate::models::StickyNote;
use std::fs;
use std::path::PathBuf;

fn flypad_dir() -> PathBuf {
    let home = dirs::home_dir().expect("Failed to get home directory");
    home.join(".flypad")
}

fn legacy_dir() -> PathBuf {
    let home = dirs::home_dir().expect("Failed to get home directory");
    home.join(".sticky-notes")
}

fn notes_dir() -> PathBuf {
    flypad_dir().join("notes")
}

pub fn ensure_dir() {
    let dir = notes_dir();
    if !dir.exists() {
        let legacy = legacy_dir();
        if legacy.exists() && !flypad_dir().exists() {
            let _ = fs::rename(&legacy, flypad_dir());
        }
    }
    if !dir.exists() {
        fs::create_dir_all(&dir).expect("Failed to create notes directory");
    }
}

pub fn save_note(note: &StickyNote) -> Result<(), String> {
    ensure_dir();
    let path = notes_dir().join(format!("{}.json", note.id));
    let json = serde_json::to_string_pretty(note).map_err(|e| e.to_string())?;
    fs::write(&path, json).map_err(|e| e.to_string())
}

pub fn load_note(id: &str) -> Result<StickyNote, String> {
    let path = notes_dir().join(format!("{}.json", id));
    let json = fs::read_to_string(&path).map_err(|e| e.to_string())?;
    serde_json::from_str(&json).map_err(|e| e.to_string())
}

pub fn load_all_notes() -> Result<Vec<StickyNote>, String> {
    ensure_dir();
    let dir = notes_dir();
    let mut notes = Vec::new();
    let entries = fs::read_dir(&dir).map_err(|e| e.to_string())?;
    for entry in entries {
        let entry = entry.map_err(|e| e.to_string())?;
        let path = entry.path();
        if path.extension().and_then(|e| e.to_str()) == Some("json") {
            let json = fs::read_to_string(&path).map_err(|e| e.to_string())?;
            if let Ok(note) = serde_json::from_str::<StickyNote>(&json) {
                notes.push(note);
            }
        }
    }
    notes.sort_by(|a, b| a.created_at.cmp(&b.created_at));
    Ok(notes)
}

pub fn delete_note(id: &str) -> Result<(), String> {
    let path = notes_dir().join(format!("{}.json", id));
    if path.exists() {
        fs::remove_file(&path).map_err(|e| e.to_string())
    } else {
        Err(format!("Note {} not found", id))
    }
}
