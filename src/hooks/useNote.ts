import { useState, useEffect, useCallback, useRef } from "react";
import { invoke } from "@tauri-apps/api/core";
import { getCurrentWebviewWindow } from "@tauri-apps/api/webviewWindow";
import type { StickyNote, NoteColor } from "../types/note";

export function useNote(noteId: string) {
  const [note, setNote] = useState<StickyNote | null>(null);
  const saveTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    invoke<StickyNote>("get_note", { id: noteId }).then(setNote);
  }, [noteId]);

  const saveNote = useCallback(
    (updated: StickyNote) => {
      if (saveTimeoutRef.current) {
        clearTimeout(saveTimeoutRef.current);
      }
      saveTimeoutRef.current = setTimeout(() => {
        invoke<StickyNote>("update_note", { note: updated });
      }, 500);
    },
    []
  );

  const updateTitle = useCallback(
    (title: string) => {
      setNote((prev) => {
        if (!prev) return prev;
        const updated = { ...prev, title };
        saveNote(updated);
        return updated;
      });
    },
    [saveNote]
  );

  const updateContent = useCallback(
    (content: string) => {
      setNote((prev) => {
        if (!prev) return prev;
        const updated = { ...prev, content };
        saveNote(updated);
        return updated;
      });
    },
    [saveNote]
  );

  const updateColor = useCallback(
    (color: NoteColor) => {
      setNote((prev) => {
        if (!prev) return prev;
        const updated = { ...prev, color };
        invoke<StickyNote>("update_note", { note: updated });
        return updated;
      });
    },
    []
  );

  const deleteNote = useCallback(async () => {
    await invoke("delete_note", { id: noteId });
    await invoke("close_note_window", { id: noteId });
  }, [noteId]);

  const savePosition = useCallback(async () => {
    if (!note) return;
    const window = getCurrentWebviewWindow();
    const pos = await window.outerPosition();
    const size = await window.outerSize();
    const updated = {
      ...note,
      position: { x: pos.x, y: pos.y },
      size: { width: size.width, height: size.height },
    };
    setNote(updated);
    invoke<StickyNote>("update_note", { note: updated });
  }, [note]);

  return {
    note,
    updateTitle,
    updateContent,
    updateColor,
    deleteNote,
    savePosition,
  };
}
