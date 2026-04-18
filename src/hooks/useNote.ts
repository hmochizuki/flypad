import { useState, useEffect, useCallback, useRef } from "react";
import { invoke } from "@tauri-apps/api/core";
import { getCurrentWebviewWindow } from "@tauri-apps/api/webviewWindow";
import { LogicalSize } from "@tauri-apps/api/window";
import type { StickyNote, NoteColor, NoteSize } from "../types/note";
import { SIZE_PRESETS } from "../types/note";

export function useNote(noteId: string) {
  const [note, setNote] = useState<StickyNote | null>(null);
  const saveTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    invoke<StickyNote>("get_note", { id: noteId }).then(setNote);
  }, [noteId]);

  useEffect(() => {
    const window = getCurrentWebviewWindow();
    const unlistenPromise = window.onMoved(async ({ payload }) => {
      setNote((prev) => {
        if (!prev) return prev;
        const updated = {
          ...prev,
          position: { x: payload.x, y: payload.y },
        };
        invoke<StickyNote>("update_note", { note: updated });
        return updated;
      });
    });
    return () => {
      unlistenPromise.then((unlisten) => unlisten());
    };
  }, []);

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

  const updateSize = useCallback(
    async (size: NoteSize) => {
      const preset = SIZE_PRESETS[size];
      const window = getCurrentWebviewWindow();
      await window.setSize(new LogicalSize(preset.width, preset.height));
      setNote((prev) => {
        if (!prev) return prev;
        const updated = { ...prev, size: preset };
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

  return {
    note,
    updateTitle,
    updateContent,
    updateColor,
    updateSize,
    deleteNote,
  };
}
