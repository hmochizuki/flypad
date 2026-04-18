import { useRef, useState } from "react";
import { useNote } from "../hooks/useNote";
import { ColorPicker } from "./ColorPicker";
import { SIZE_PRESETS } from "../types/note";
import type { NoteSize, StickyNote } from "../types/note";

const COLOR_MAP: Record<string, string> = {
  yellow: "#fff9c4",
  pink: "#f8bbd0",
  blue: "#bbdefb",
  green: "#c8e6c9",
  purple: "#e1bee7",
  orange: "#ffe0b2",
};

const SIZES: NoteSize[] = ["S", "M", "L"];

function currentSize(note: StickyNote): NoteSize | null {
  for (const size of SIZES) {
    const preset = SIZE_PRESETS[size];
    if (preset.width === note.size.width && preset.height === note.size.height) {
      return size;
    }
  }
  return null;
}

interface Props {
  noteId: string;
}

export function StickyNoteView({ noteId }: Props) {
  const {
    note,
    updateTitle,
    updateContent,
    updateColor,
    updateSize,
    deleteNote,
  } = useNote(noteId);
  const [showColors, setShowColors] = useState(false);
  const [editingTitle, setEditingTitle] = useState(false);
  const [editingContent, setEditingContent] = useState(false);
  const titleRef = useRef<HTMLInputElement>(null);
  const contentRef = useRef<HTMLTextAreaElement>(null);

  if (!note) {
    return (
      <div
        style={{
          width: "100%",
          height: "100%",
          backgroundColor: "#fff9c4",
          borderRadius: 4,
        }}
      />
    );
  }

  const bg = COLOR_MAP[note.color] ?? COLOR_MAP.yellow;
  const active = currentSize(note);

  const enterTitleEdit = () => {
    setEditingTitle(true);
    setTimeout(() => titleRef.current?.focus(), 0);
  };

  const enterContentEdit = () => {
    setEditingContent(true);
    setTimeout(() => contentRef.current?.focus(), 0);
  };

  const handleMouseDownOutside = (e: React.MouseEvent) => {
    if (!editingTitle && !editingContent) return;
    const target = e.target as HTMLElement;
    if (target.closest("input, textarea")) return;
    setEditingTitle(false);
    setEditingContent(false);
  };

  const handleEditKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Escape") {
      e.preventDefault();
      setEditingTitle(false);
      setEditingContent(false);
      (e.target as HTMLElement).blur();
    }
  };

  return (
    <div
      data-tauri-drag-region
      onMouseDownCapture={handleMouseDownOutside}
      style={{
        width: "100%",
        height: "100%",
        backgroundColor: bg,
        borderRadius: 4,
        boxShadow: "2px 4px 12px rgba(0,0,0,0.15)",
        display: "flex",
        flexDirection: "column",
        overflow: "hidden",
        fontFamily: "-apple-system, BlinkMacSystemFont, sans-serif",
      }}
    >
      {/* Header */}
      <div
        data-tauri-drag-region
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          padding: "0 8px",
          height: 26,
          backgroundColor: "rgba(0,0,0,0.05)",
          flexShrink: 0,
        }}
      >
        <button
          data-tauri-drag-region="false"
          onClick={() => setShowColors(!showColors)}
          style={{
            width: 13,
            height: 13,
            borderRadius: "50%",
            border: "1px solid rgba(0,0,0,0.25)",
            backgroundColor: bg,
            cursor: "pointer",
            padding: 0,
            flexShrink: 0,
          }}
        />

        <div data-tauri-drag-region="false" style={{ display: "flex", gap: 2 }}>
          {SIZES.map((s) => (
            <button
              key={s}
              onClick={() => updateSize(s)}
              style={{
                border: "none",
                background: active === s ? "rgba(0,0,0,0.15)" : "transparent",
                cursor: "pointer",
                fontSize: 10,
                color: "#555",
                padding: "2px 5px",
                borderRadius: 3,
                lineHeight: 1,
                fontWeight: active === s ? 700 : 400,
              }}
            >
              {s}
            </button>
          ))}
        </div>

        <button
          data-tauri-drag-region="false"
          onClick={deleteNote}
          style={{
            border: "none",
            background: "transparent",
            cursor: "pointer",
            fontSize: 13,
            color: "#666",
            padding: "0 2px",
            lineHeight: 1,
          }}
        >
          ✕
        </button>
      </div>

      {/* Color picker */}
      {showColors && (
        <div
          data-tauri-drag-region="false"
          style={{ padding: "4px 8px", borderBottom: "1px solid rgba(0,0,0,0.08)" }}
        >
          <ColorPicker
            current={note.color}
            onSelect={(c) => {
              updateColor(c);
              setShowColors(false);
            }}
          />
        </div>
      )}

      {/* Title */}
      {editingTitle ? (
        <input
          ref={titleRef}
          data-tauri-drag-region="false"
          value={note.title}
          onChange={(e) => updateTitle(e.target.value)}
          onBlur={() => setEditingTitle(false)}
          onKeyDown={handleEditKeyDown}
          placeholder="タイトル"
          style={{
            border: "none",
            background: "transparent",
            fontWeight: 600,
            fontSize: 13,
            outline: "none",
            padding: "6px 10px 2px",
          }}
        />
      ) : (
        <div
          data-tauri-drag-region
          onDoubleClick={enterTitleEdit}
          style={{
            fontWeight: 600,
            fontSize: 13,
            padding: "6px 10px 2px",
            color: note.title ? "#222" : "#aaa",
            minHeight: 22,
            cursor: "move",
            userSelect: "none",
            whiteSpace: "nowrap",
            overflow: "hidden",
            textOverflow: "ellipsis",
          }}
        >
          {note.title || "タイトル"}
        </div>
      )}

      {/* Content */}
      {editingContent ? (
        <textarea
          ref={contentRef}
          data-tauri-drag-region="false"
          value={note.content}
          onChange={(e) => updateContent(e.target.value)}
          onBlur={() => setEditingContent(false)}
          onKeyDown={handleEditKeyDown}
          placeholder="メモを入力..."
          style={{
            flex: 1,
            border: "none",
            background: "transparent",
            resize: "none",
            outline: "none",
            padding: "4px 10px 10px",
            fontSize: 13,
            lineHeight: 1.5,
            fontFamily: "inherit",
          }}
        />
      ) : (
        <div
          data-tauri-drag-region
          onDoubleClick={enterContentEdit}
          style={{
            flex: 1,
            padding: "4px 10px 10px",
            fontSize: 13,
            lineHeight: 1.5,
            color: note.content ? "#222" : "#aaa",
            whiteSpace: "pre-wrap",
            overflow: "hidden",
            cursor: "move",
            userSelect: "none",
          }}
        >
          {note.content || "メモを入力..."}
        </div>
      )}
    </div>
  );
}
