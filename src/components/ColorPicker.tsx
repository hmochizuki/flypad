import type { NoteColor } from "../types/note";

const COLORS: { value: NoteColor; bg: string }[] = [
  { value: "yellow", bg: "#fff9c4" },
  { value: "pink", bg: "#f8bbd0" },
  { value: "blue", bg: "#bbdefb" },
  { value: "green", bg: "#c8e6c9" },
  { value: "purple", bg: "#e1bee7" },
  { value: "orange", bg: "#ffe0b2" },
];

interface ColorPickerProps {
  current: NoteColor;
  onSelect: (color: NoteColor) => void;
}

export function ColorPicker({ current, onSelect }: ColorPickerProps) {
  return (
    <div style={{ display: "flex", gap: 4 }}>
      {COLORS.map(({ value, bg }) => (
        <button
          key={value}
          onClick={() => onSelect(value)}
          style={{
            width: 16,
            height: 16,
            borderRadius: "50%",
            border: current === value ? "2px solid #333" : "1px solid #ccc",
            backgroundColor: bg,
            cursor: "pointer",
            padding: 0,
          }}
        />
      ))}
    </div>
  );
}
