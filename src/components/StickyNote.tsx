import { useState } from "react";
import { useNote } from "../hooks/useNote";
import { ColorPicker } from "./ColorPicker";

const COLOR_MAP: Record<string, string> = {
  yellow: "#fff9c4",
  pink: "#f8bbd0",
  blue: "#bbdefb",
  green: "#c8e6c9",
  purple: "#e1bee7",
  orange: "#ffe0b2",
};

interface Props {
  noteId: string;
}

export function StickyNoteView({ noteId }: Props) {
  const { note, updateTitle, updateContent, updateColor, deleteNote, savePosition } =
    useNote(noteId);
  const [showColors, setShowColors] = useState(false);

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

  return (
    <div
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
      {/* Header (draggable area) */}
      <div
        data-tauri-drag-region
        onMouseUp={() => setTimeout(savePosition, 100)}
        style={{
          display: "flex",
          alignItems: "center",
          padding: "6px 8px",
          gap: 4,
          borderBottom: "1px solid rgba(0,0,0,0.08)",
          cursor: "move",
          minHeight: 28,
        }}
      >
        <button
          onClick={(e) => {
            e.stopPropagation();
            setShowColors(!showColors);
          }}
          style={{
            width: 14,
            height: 14,
            borderRadius: "50%",
            border: "1px solid rgba(0,0,0,0.2)",
            backgroundColor: bg,
            cursor: "pointer",
            padding: 0,
            flexShrink: 0,
          }}
        />
        <input
          value={note.title}
          onChange={(e) => updateTitle(e.target.value)}
          placeholder="タイトル"
          style={{
            flex: 1,
            border: "none",
            background: "transparent",
            fontWeight: 600,
            fontSize: 13,
            outline: "none",
            padding: "2px 4px",
          }}
        />
        <button
          onClick={(e) => {
            e.stopPropagation();
            deleteNote();
          }}
          style={{
            border: "none",
            background: "transparent",
            cursor: "pointer",
            fontSize: 14,
            color: "#666",
            padding: "0 4px",
            lineHeight: 1,
          }}
        >
          ✕
        </button>
      </div>

      {/* Color picker */}
      {showColors && (
        <div style={{ padding: "4px 8px", borderBottom: "1px solid rgba(0,0,0,0.08)" }}>
          <ColorPicker
            current={note.color}
            onSelect={(c) => {
              updateColor(c);
              setShowColors(false);
            }}
          />
        </div>
      )}

      {/* Content */}
      <textarea
        value={note.content}
        onChange={(e) => updateContent(e.target.value)}
        placeholder="メモを入力..."
        style={{
          flex: 1,
          border: "none",
          background: "transparent",
          resize: "none",
          outline: "none",
          padding: "8px",
          fontSize: 13,
          lineHeight: 1.5,
          fontFamily: "inherit",
        }}
      />
    </div>
  );
}
