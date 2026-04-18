import { useEffect, useRef, useState } from "react";
import { invoke } from "@tauri-apps/api/core";

export function NotePrompt() {
  const [text, setText] = useState("");
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    textareaRef.current?.focus();
  }, []);

  const cancel = () => {
    invoke("close_prompt");
  };

  const submit = () => {
    const trimmed = text.trim();
    if (!trimmed) {
      cancel();
      return;
    }
    const newlineIdx = trimmed.indexOf("\n");
    const title = newlineIdx === -1 ? trimmed : trimmed.slice(0, newlineIdx);
    const content = newlineIdx === -1 ? "" : trimmed.slice(newlineIdx + 1).trim();
    invoke("create_note_from_prompt", { title, content });
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Escape") {
      e.preventDefault();
      cancel();
      return;
    }
    if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault();
      submit();
    }
  };

  return (
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        alignItems: "center",
        padding: "8px 12px",
        backgroundColor: "rgba(250, 250, 250, 0.98)",
        borderRadius: 12,
        boxShadow: "0 8px 32px rgba(0,0,0,0.25)",
        fontFamily: "-apple-system, BlinkMacSystemFont, sans-serif",
      }}
    >
      <textarea
        ref={textareaRef}
        value={text}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={handleKeyDown}
        placeholder="タイトル（Shift+Enterで改行＝本文へ、Enterで確定）"
        rows={1}
        style={{
          flex: 1,
          border: "none",
          outline: "none",
          resize: "none",
          background: "transparent",
          fontSize: 16,
          lineHeight: 1.4,
          fontFamily: "inherit",
          color: "#222",
        }}
      />
    </div>
  );
}
