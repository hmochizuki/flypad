mod commands;
mod models;
mod storage;

use models::StickyNote;
use tauri::{Manager, WebviewUrl, WebviewWindowBuilder};
use tauri_plugin_global_shortcut::{Code, GlobalShortcutExt, Modifiers, Shortcut, ShortcutState};

const PROMPT_LABEL: &str = "prompt";
const PROMPT_WIDTH: f64 = 520.0;
const PROMPT_HEIGHT: f64 = 56.0;

fn create_note_window(app: &tauri::AppHandle, note: &StickyNote) -> Result<(), String> {
    let label = format!("note-{}", note.id);

    if app.get_webview_window(&label).is_some() {
        return Ok(());
    }

    WebviewWindowBuilder::new(app, &label, WebviewUrl::App("index.html".into()))
        .title("")
        .inner_size(note.size.width, note.size.height)
        .position(note.position.x, note.position.y)
        .decorations(false)
        .always_on_bottom(true)
        .skip_taskbar(true)
        .resizable(false)
        .visible(true)
        .build()
        .map_err(|e| e.to_string())?;

    Ok(())
}

fn show_prompt_window(app: &tauri::AppHandle) -> Result<(), String> {
    if let Some(window) = app.get_webview_window(PROMPT_LABEL) {
        window.show().map_err(|e| e.to_string())?;
        window.set_focus().map_err(|e| e.to_string())?;
        return Ok(());
    }

    WebviewWindowBuilder::new(app, PROMPT_LABEL, WebviewUrl::App("index.html".into()))
        .title("")
        .inner_size(PROMPT_WIDTH, PROMPT_HEIGHT)
        .center()
        .decorations(false)
        .always_on_top(true)
        .skip_taskbar(true)
        .resizable(false)
        .focused(true)
        .visible(true)
        .build()
        .map_err(|e| e.to_string())?;

    Ok(())
}

#[tauri::command]
fn close_note_window(app: tauri::AppHandle, id: String) -> Result<(), String> {
    let label = format!("note-{}", id);
    if let Some(window) = app.get_webview_window(&label) {
        window.close().map_err(|e| e.to_string())?;
    }
    Ok(())
}

#[tauri::command]
fn close_prompt(app: tauri::AppHandle) -> Result<(), String> {
    if let Some(window) = app.get_webview_window(PROMPT_LABEL) {
        window.close().map_err(|e| e.to_string())?;
    }
    Ok(())
}

#[tauri::command]
fn create_note_from_prompt(
    app: tauri::AppHandle,
    title: String,
    content: String,
) -> Result<(), String> {
    let id = uuid::Uuid::new_v4().to_string();
    let mut note = StickyNote::new(id, 100.0, 100.0);
    note.title = title;
    note.content = content;
    storage::save_note(&note)?;
    create_note_window(&app, &note)?;
    close_prompt(app)?;
    Ok(())
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    storage::ensure_dir();

    tauri::Builder::default()
        .plugin(tauri_plugin_global_shortcut::Builder::new().build())
        .invoke_handler(tauri::generate_handler![
            commands::get_note,
            commands::update_note,
            commands::delete_note,
            close_note_window,
            close_prompt,
            create_note_from_prompt,
        ])
        .setup(|app| {
            if let Ok(notes) = storage::load_all_notes() {
                for note in &notes {
                    let _ = create_note_window(app.handle(), note);
                }
            }

            let shortcut = Shortcut::new(Some(Modifiers::SUPER | Modifiers::SHIFT), Code::KeyN);
            app.global_shortcut()
                .on_shortcut(shortcut, move |app, _, event| {
                    if event.state == ShortcutState::Pressed {
                        let _ = show_prompt_window(app);
                    }
                })?;

            Ok(())
        })
        .build(tauri::generate_context!())
        .expect("error while building tauri application")
        .run(|_app, event| {
            if let tauri::RunEvent::ExitRequested { api, .. } = event {
                api.prevent_exit();
            }
        });
}
