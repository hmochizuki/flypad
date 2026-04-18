import { useEffect, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import type { StickyNote } from "../types/note";

const COLOR_MAP: Record<string, string> = {
  yellow: "#fff9c4",
  pink: "#f8bbd0",
  blue: "#bbdefb",
  green: "#c8e6c9",
  purple: "#e1bee7",
  orange: "#ffe0b2",
};

export function NoteList() {
  const [notes, setNotes] = useState<StickyNote[]>([]);

  const load = async () => {
    const list = await invoke<StickyNote[]>("list_all_notes");
    list.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
    setNotes(list);
  };

  useEffect(() => {
    load();
    const interval = setInterval(load, 2000);
    return () => clearInterval(interval);
  }, []);

  const focus = (id: string) => {
    invoke("focus_note", { id });
  };

  return (
    <div
      style={{
        width: "100%",
        height: "100%",
        padding: 16,
        boxSizing: "border-box",
        overflowY: "auto",
        backgroundColor: "#fafafa",
        fontFamily: "-apple-system, BlinkMacSystemFont, sans-serif",
      }}
    >
      <div
        style={{
          display: "flex",
          alignItems: "baseline",
          justifyContent: "space-between",
          marginBottom: 12,
        }}
      >
        <h1 style={{ margin: 0, fontSize: 18, fontWeight: 700, color: "#222" }}>
          付箋一覧
        </h1>
        <span style={{ fontSize: 12, color: "#888" }}>{notes.length} 件</span>
      </div>

      {notes.length === 0 ? (
        <div style={{ padding: 24, color: "#888", fontSize: 13, textAlign: "center" }}>
          付箋はまだありません。Cmd+Shift+N で作成できます。
        </div>
      ) : (
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fill, minmax(180px, 1fr))",
            gap: 10,
          }}
        >
          {notes.map((note) => {
            const bg = COLOR_MAP[note.color] ?? COLOR_MAP.yellow;
            return (
              <button
                key={note.id}
                onClick={() => focus(note.id)}
                style={{
                  display: "flex",
                  flexDirection: "column",
                  alignItems: "flex-start",
                  textAlign: "left",
                  backgroundColor: bg,
                  border: "1px solid rgba(0,0,0,0.08)",
                  borderRadius: 6,
                  padding: "8px 10px",
                  cursor: "pointer",
                  boxShadow: "1px 2px 4px rgba(0,0,0,0.08)",
                  minHeight: 80,
                  fontFamily: "inherit",
                }}
              >
                <div
                  style={{
                    fontWeight: 700,
                    fontSize: 13,
                    color: note.title ? "#222" : "#999",
                    marginBottom: 4,
                    width: "100%",
                    whiteSpace: "nowrap",
                    overflow: "hidden",
                    textOverflow: "ellipsis",
                  }}
                >
                  {note.title || "(無題)"}
                </div>
                <div
                  style={{
                    fontSize: 12,
                    color: "#444",
                    whiteSpace: "pre-wrap",
                    lineHeight: 1.4,
                    flex: 1,
                    overflow: "hidden",
                    display: "-webkit-box",
                    WebkitLineClamp: 4,
                    WebkitBoxOrient: "vertical",
                  }}
                >
                  {note.content || ""}
                </div>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
