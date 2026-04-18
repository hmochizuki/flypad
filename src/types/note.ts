export type NoteColor = "yellow" | "pink" | "blue" | "green" | "purple" | "orange";

export type NoteSize = "S" | "M" | "L";

export const SIZE_PRESETS: Record<NoteSize, { width: number; height: number }> = {
  S: { width: 160, height: 110 },
  M: { width: 240, height: 180 },
  L: { width: 320, height: 250 },
};

export interface StickyNote {
  id: string;
  title: string;
  content: string;
  color: NoteColor;
  position: { x: number; y: number };
  size: { width: number; height: number };
  createdAt: string;
  updatedAt: string;
  executableCommand?: string;
}
