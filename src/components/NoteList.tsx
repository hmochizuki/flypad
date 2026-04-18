import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { getCurrentWebviewWindow } from "@tauri-apps/api/webviewWindow";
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
  const [selectedIdx, setSelectedIdx] = useState(0);
  const [cols, setCols] = useState(1);
  const gridRef = useRef<HTMLDivElement>(null);
  const itemRefs = useRef<Array<HTMLButtonElement | null>>([]);

  const load = async () => {
    const list = await invoke<StickyNote[]>("list_all_notes");
    list.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
    setNotes((prev) => {
      if (prev.length === 0 && list.length > 0) {
        setSelectedIdx(0);
      }
      return list;
    });
  };

  useEffect(() => {
    load();
    const interval = setInterval(load, 2000);
    const window = getCurrentWebviewWindow();
    const unlistenPromise = window.listen("note-updated", () => {
      load();
    });
    return () => {
      clearInterval(interval);
      unlistenPromise.then((unlisten) => unlisten());
    };
  }, []);

  useLayoutEffect(() => {
    const updateCols = () => {
      if (!gridRef.current) return;
      const children = Array.from(gridRef.current.children) as HTMLElement[];
      if (children.length < 2) {
        setCols(Math.max(1, children.length));
        return;
      }
      const firstTop = children[0].offsetTop;
      let count = 0;
      for (const child of children) {
        if (child.offsetTop === firstTop) count += 1;
        else break;
      }
      setCols(Math.max(1, count));
    };
    updateCols();
    window.addEventListener("resize", updateCols);
    return () => window.removeEventListener("resize", updateCols);
  }, [notes.length]);

  const focus = async (id: string) => {
    await invoke("focus_note", { id });
    await invoke("close_list");
  };

  const sendToClaude = async (id: string) => {
    await invoke("send_to_claude", { id });
    await invoke("close_list");
  };

  const closeList = () => {
    invoke("close_list");
  };

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (notes.length === 0) {
        if (e.key === "Escape") closeList();
        return;
      }
      const key = e.key;
      if (key === "Escape") {
        e.preventDefault();
        closeList();
        return;
      }
      if (key === "Enter") {
        e.preventDefault();
        const selected = notes[selectedIdx];
        if (!selected) return;
        if (e.metaKey || e.ctrlKey) {
          sendToClaude(selected.id);
        } else {
          focus(selected.id);
        }
        return;
      }
      if ((key === "r" || key === "R") && !e.metaKey && !e.ctrlKey && !e.altKey) {
        e.preventDefault();
        const selected = notes[selectedIdx];
        if (selected) {
          invoke("regenerate_command", { id: selected.id });
        }
        return;
      }
      if (key === "ArrowRight") {
        e.preventDefault();
        setSelectedIdx((i) => Math.min(notes.length - 1, i + 1));
      } else if (key === "ArrowLeft") {
        e.preventDefault();
        setSelectedIdx((i) => Math.max(0, i - 1));
      } else if (key === "ArrowDown") {
        e.preventDefault();
        setSelectedIdx((i) => Math.min(notes.length - 1, i + cols));
      } else if (key === "ArrowUp") {
        e.preventDefault();
        setSelectedIdx((i) => Math.max(0, i - cols));
      }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [notes, selectedIdx, cols]);

  useEffect(() => {
    itemRefs.current[selectedIdx]?.scrollIntoView({ block: "nearest" });
  }, [selectedIdx]);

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
        <span style={{ fontSize: 12, color: "#888" }}>
          {notes.length} 件 ・ ←→↑↓ 選択 / Enter 開く / ⌘Enter Claude実行 / R 再生成 / Esc 閉じる
        </span>
      </div>

      {notes.length === 0 ? (
        <div style={{ padding: 24, color: "#888", fontSize: 13, textAlign: "center" }}>
          付箋はまだありません。Cmd+Shift+N で作成できます。
        </div>
      ) : (
        <div
          ref={gridRef}
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fill, minmax(180px, 1fr))",
            gap: 10,
          }}
        >
          {notes.map((note, i) => {
            const bg = COLOR_MAP[note.color] ?? COLOR_MAP.yellow;
            const selected = i === selectedIdx;
            return (
              <button
                key={note.id}
                ref={(el) => {
                  itemRefs.current[i] = el;
                }}
                onClick={() => focus(note.id)}
                onMouseEnter={() => setSelectedIdx(i)}
                style={{
                  display: "flex",
                  flexDirection: "column",
                  alignItems: "flex-start",
                  textAlign: "left",
                  backgroundColor: bg,
                  border: selected
                    ? "2px solid #2277ee"
                    : "1px solid rgba(0,0,0,0.08)",
                  borderRadius: 6,
                  padding: selected ? "7px 9px" : "8px 10px",
                  cursor: "pointer",
                  boxShadow: selected
                    ? "0 0 0 2px rgba(34,119,238,0.2), 1px 2px 4px rgba(0,0,0,0.08)"
                    : "1px 2px 4px rgba(0,0,0,0.08)",
                  minHeight: 80,
                  fontFamily: "inherit",
                  outline: "none",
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
                    WebkitLineClamp: 3,
                    WebkitBoxOrient: "vertical",
                    marginBottom: 6,
                  }}
                >
                  {note.content || ""}
                </div>
                <div
                  style={{
                    width: "100%",
                    fontSize: 10,
                    color: note.executableCommand ? "#1c6b24" : "#aa6",
                    fontFamily:
                      "ui-monospace, SFMono-Regular, Menlo, monospace",
                    backgroundColor: "rgba(255,255,255,0.55)",
                    padding: "3px 6px",
                    borderRadius: 3,
                    whiteSpace: "nowrap",
                    overflow: "hidden",
                    textOverflow: "ellipsis",
                  }}
                  title={note.executableCommand || "生成中..."}
                >
                  {note.executableCommand || "⏳ コマンド生成中..."}
                </div>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
