mod commands;
mod models;
mod storage;

use models::StickyNote;
use std::sync::atomic::{AtomicBool, Ordering};
use tauri::{Manager, WebviewUrl, WebviewWindowBuilder};
use tauri_plugin_global_shortcut::{Code, GlobalShortcutExt, Modifiers, Shortcut, ShortcutState};

static NOTES_ON_TOP: AtomicBool = AtomicBool::new(false);

const PROMPT_LABEL: &str = "prompt";
const PROMPT_WIDTH: f64 = 520.0;
const PROMPT_HEIGHT: f64 = 56.0;

fn create_note_window(app: &tauri::AppHandle, note: &StickyNote) -> Result<(), String> {
    let label = format!("note-{}", note.id);

    if app.get_webview_window(&label).is_some() {
        return Ok(());
    }

    let on_top = NOTES_ON_TOP.load(Ordering::Relaxed);
    WebviewWindowBuilder::new(app, &label, WebviewUrl::App("index.html".into()))
        .title("")
        .inner_size(note.size.width, note.size.height)
        .position(note.position.x, note.position.y)
        .decorations(false)
        .always_on_top(on_top)
        .always_on_bottom(!on_top)
        .skip_taskbar(true)
        .resizable(false)
        .visible(true)
        .build()
        .map_err(|e| e.to_string())?;

    Ok(())
}

const STACK_MARGIN: f64 = 16.0;
const STACK_OFFSET: f64 = 4.0;
const GRID_GAP: f64 = 8.0;

fn screen_size(app: &tauri::AppHandle) -> (f64, f64) {
    let monitor = app
        .primary_monitor()
        .ok()
        .flatten()
        .or_else(|| {
            app.webview_windows()
                .values()
                .next()
                .and_then(|w| w.current_monitor().ok().flatten())
        });

    match monitor {
        Some(m) => {
            let size = m.size();
            let scale = m.scale_factor();
            (size.width as f64 / scale, size.height as f64 / scale)
        }
        None => (1440.0, 900.0),
    }
}

fn next_stack_position(app: &tauri::AppHandle, width: f64, height: f64) -> (f64, f64) {
    let (screen_width, screen_height) = screen_size(app);

    let base_x = screen_width - width - STACK_MARGIN;
    let base_y = screen_height - height - STACK_MARGIN;

    let stack_count = app
        .webview_windows()
        .keys()
        .filter(|label| label.starts_with("note-"))
        .count() as f64;

    let offset = stack_count * STACK_OFFSET;
    let x = (base_x - offset).max(STACK_MARGIN);
    let y = (base_y - offset).max(STACK_MARGIN);
    (x, y)
}

fn arrange_grid(app: &tauri::AppHandle) {
    let (screen_width, screen_height) = screen_size(app);

    let notes: Vec<StickyNote> = storage::load_all_notes().unwrap_or_default();
    if notes.is_empty() {
        return;
    }

    let col_width = notes.iter().map(|n| n.size.width as i64).max().unwrap_or(200) as f64;
    let row_height = notes.iter().map(|n| n.size.height as i64).max().unwrap_or(150) as f64;

    let cols = ((screen_width - STACK_MARGIN) / (col_width + GRID_GAP))
        .floor()
        .max(1.0) as usize;

    for (i, note) in notes.iter().enumerate() {
        let col = (i % cols) as f64;
        let row = (i / cols) as f64;
        let x = STACK_MARGIN + col * (col_width + GRID_GAP);
        let y = STACK_MARGIN + row * (row_height + GRID_GAP);

        if y + note.size.height + STACK_MARGIN > screen_height {
            break;
        }

        let label = format!("note-{}", note.id);
        if let Some(window) = app.get_webview_window(&label) {
            let _ = window.set_position(tauri::LogicalPosition::new(x, y));
            let _ = window.set_always_on_top(true);
            let _ = window.set_always_on_bottom(false);
        }

        let mut updated = note.clone();
        updated.position.x = x;
        updated.position.y = y;
        let _ = storage::save_note(&updated);
    }
}

fn toggle_notes_z_order(app: &tauri::AppHandle) {
    let new_on_top = !NOTES_ON_TOP.load(Ordering::Relaxed);
    NOTES_ON_TOP.store(new_on_top, Ordering::Relaxed);

    for (label, window) in app.webview_windows() {
        if !label.starts_with("note-") {
            continue;
        }
        let _ = window.set_always_on_bottom(!new_on_top);
        let _ = window.set_always_on_top(new_on_top);
    }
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
    let mut note = StickyNote::new(id, 0.0, 0.0);
    let (x, y) = next_stack_position(&app, note.size.width, note.size.height);
    note.position.x = x;
    note.position.y = y;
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

            let new_note_shortcut =
                Shortcut::new(Some(Modifiers::SUPER | Modifiers::SHIFT), Code::KeyN);
            app.global_shortcut()
                .on_shortcut(new_note_shortcut, move |app, _, event| {
                    if event.state == ShortcutState::Pressed {
                        let _ = show_prompt_window(app);
                    }
                })?;

            let toggle_shortcut =
                Shortcut::new(Some(Modifiers::SUPER | Modifiers::SHIFT), Code::KeyB);
            app.global_shortcut()
                .on_shortcut(toggle_shortcut, |app, _, event| {
                    if event.state == ShortcutState::Pressed {
                        toggle_notes_z_order(app);
                    }
                })?;

            let arrange_shortcut =
                Shortcut::new(Some(Modifiers::SUPER | Modifiers::SHIFT), Code::KeyL);
            app.global_shortcut()
                .on_shortcut(arrange_shortcut, |app, _, event| {
                    if event.state == ShortcutState::Pressed {
                        arrange_grid(app);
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
