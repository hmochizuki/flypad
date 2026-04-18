mod commands;
mod models;
mod storage;

use models::StickyNote;
use std::sync::atomic::{AtomicBool, Ordering};
use tauri::{Emitter, Manager, WebviewUrl, WebviewWindowBuilder};
use tauri_plugin_global_shortcut::{Code, GlobalShortcutExt, Modifiers, Shortcut, ShortcutState};

static NOTES_ON_TOP: AtomicBool = AtomicBool::new(false);

const PROMPT_LABEL: &str = "prompt";
const PROMPT_WIDTH: f64 = 520.0;
const PROMPT_HEIGHT: f64 = 56.0;

const LIST_LABEL: &str = "list";
const LIST_WIDTH: f64 = 640.0;
const LIST_HEIGHT: f64 = 560.0;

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
const STACK_OFFSET: f64 = 6.0;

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

fn toggle_list_window(app: &tauri::AppHandle) -> Result<(), String> {
    if let Some(window) = app.get_webview_window(LIST_LABEL) {
        window.close().map_err(|e| e.to_string())?;
        return Ok(());
    }

    WebviewWindowBuilder::new(app, LIST_LABEL, WebviewUrl::App("index.html".into()))
        .title("Sticky Notes - List")
        .inner_size(LIST_WIDTH, LIST_HEIGHT)
        .center()
        .decorations(true)
        .always_on_top(true)
        .skip_taskbar(true)
        .resizable(true)
        .focused(true)
        .visible(true)
        .build()
        .map_err(|e| e.to_string())?;

    Ok(())
}

#[tauri::command]
fn focus_note(app: tauri::AppHandle, id: String, edit: Option<bool>) -> Result<(), String> {
    let label = format!("note-{}", id);
    if let Some(window) = app.get_webview_window(&label) {
        let _ = window.set_always_on_top(true);
        let _ = window.set_always_on_bottom(false);
        window.set_focus().map_err(|e| e.to_string())?;
        if edit.unwrap_or(false) {
            let _ = window.emit("start-edit", ());
        }
    }
    Ok(())
}

#[tauri::command]
fn list_all_notes() -> Result<Vec<StickyNote>, String> {
    storage::load_all_notes()
}

#[tauri::command]
fn close_list(app: tauri::AppHandle) -> Result<(), String> {
    if let Some(window) = app.get_webview_window(LIST_LABEL) {
        window.close().map_err(|e| e.to_string())?;
    }
    Ok(())
}

fn fallback_command(note: &StickyNote) -> String {
    let mut prompt = String::new();
    if !note.title.is_empty() {
        prompt.push_str(&note.title);
    }
    if !note.content.is_empty() {
        if !prompt.is_empty() {
            prompt.push_str("\n\n");
        }
        prompt.push_str(&note.content);
    }
    let escaped = prompt
        .replace('\\', "\\\\")
        .replace('"', "\\\"");
    format!("claude \"{}\"", escaped)
}

fn send_command_via_warp(command_line: &str) -> Result<(), String> {
    let applescript_payload = command_line
        .replace('\\', "\\\\")
        .replace('"', "\\\"");

    let applescript = format!(
        r#"set the clipboard to "{}"
tell application "Warp" to activate
delay 0.2
tell application "System Events"
    keystroke "t" using command down
    delay 0.3
    keystroke "v" using command down
end tell"#,
        applescript_payload
    );

    std::process::Command::new("osascript")
        .arg("-e")
        .arg(applescript)
        .spawn()
        .map_err(|e| e.to_string())?;

    Ok(())
}

#[tauri::command]
fn regenerate_command(app: tauri::AppHandle, id: String) -> Result<(), String> {
    generate_command_async(app, id);
    Ok(())
}

#[tauri::command]
fn resolve_command(id: String) -> Result<String, String> {
    let note = storage::load_note(&id)?;
    if note.title.is_empty() && note.content.is_empty() {
        return Err("空の付箋は送信できません".into());
    }
    let command_line = note
        .executable_command
        .clone()
        .filter(|s| !s.trim().is_empty())
        .unwrap_or_else(|| fallback_command(&note));
    Ok(command_line)
}

#[tauri::command]
fn save_executable_command(id: String, command: String) -> Result<(), String> {
    let mut note = storage::load_note(&id)?;
    let trimmed = command.trim();
    note.executable_command = if trimmed.is_empty() {
        None
    } else {
        Some(trimmed.to_string())
    };
    note.updated_at = chrono::Utc::now().to_rfc3339();
    storage::save_note(&note)?;
    Ok(())
}

#[tauri::command]
fn send_to_claude(id: String, command_override: Option<String>) -> Result<(), String> {
    let command_line = match command_override.and_then(|s| {
        let trimmed = s.trim().to_string();
        if trimmed.is_empty() {
            None
        } else {
            Some(trimmed)
        }
    }) {
        Some(cmd) => cmd,
        None => resolve_command(id)?,
    };
    send_command_via_warp(&command_line)
}

fn sanitize_command(raw: &str) -> Option<String> {
    let mut lines: Vec<&str> = raw.lines().collect();
    // Remove empty lines and fenced code markers
    lines.retain(|l| {
        let t = l.trim();
        !t.is_empty() && !t.starts_with("```")
    });

    // Prefer the line that starts with `cd ` and includes `claude ` (paired form),
    // fall back to the first line starting with `claude `.
    let candidate = lines
        .iter()
        .find(|l| {
            let t = l.trim_start_matches('$').trim();
            t.starts_with("cd ") && t.contains("claude ")
        })
        .or_else(|| {
            lines.iter().find(|l| {
                let t = l.trim_start_matches('$').trim();
                t.starts_with("claude ")
            })
        })?;

    let cleaned = candidate
        .trim()
        .trim_start_matches('$')
        .trim()
        .trim_matches('`')
        .to_string();

    if cleaned.is_empty() {
        return None;
    }
    Some(cleaned)
}

fn generate_command_async(app: tauri::AppHandle, note_id: String) {
    std::thread::spawn(move || {
        let note = match storage::load_note(&note_id) {
            Ok(n) => n,
            Err(_) => return,
        };

        if note.title.is_empty() && note.content.is_empty() {
            return;
        }

        let body = format!(
            "付箋のタイトル: {}\n付箋の本文:\n{}\n\nこの付箋の内容を実行するために最適な作業ディレクトリと claude コマンドを1行で出力してください。\n形式: cd <絶対パス> && claude \"<prompt>\"\n- 作業ディレクトリが不要なら cd は省略し、claude \"...\" のみで構いません\n- 他の説明は一切出力しないこと",
            note.title, note.content
        );

        let output = std::process::Command::new("claude")
            .arg("-p")
            .arg(&body)
            .output();

        let Ok(output) = output else { return };
        if !output.status.success() {
            return;
        }

        let raw = String::from_utf8_lossy(&output.stdout).to_string();
        let generated = sanitize_command(&raw);

        let Ok(mut latest) = storage::load_note(&note_id) else {
            return;
        };
        latest.executable_command = generated;
        latest.updated_at = chrono::Utc::now().to_rfc3339();
        let _ = storage::save_note(&latest);

        if let Some(list_window) = app.get_webview_window(LIST_LABEL) {
            let _ = list_window.emit("note-updated", &note_id);
        }
    });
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
    let mut note = StickyNote::new(id.clone(), 0.0, 0.0);
    let (x, y) = next_stack_position(&app, note.size.width, note.size.height);
    note.position.x = x;
    note.position.y = y;
    note.title = title;
    note.content = content;
    storage::save_note(&note)?;
    create_note_window(&app, &note)?;
    close_prompt(app.clone())?;
    generate_command_async(app, id);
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
            focus_note,
            list_all_notes,
            close_list,
            send_to_claude,
            regenerate_command,
            resolve_command,
            save_executable_command,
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

            let list_shortcut =
                Shortcut::new(Some(Modifiers::SUPER | Modifiers::SHIFT), Code::KeyL);
            app.global_shortcut()
                .on_shortcut(list_shortcut, |app, _, event| {
                    if event.state == ShortcutState::Pressed {
                        let _ = toggle_list_window(app);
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
