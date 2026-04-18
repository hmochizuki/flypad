export type NoteColor = "yellow" | "pink" | "blue" | "green" | "purple" | "orange";

export interface StickyNote {
  id: string;
  title: string;
  content: string;
  color: NoteColor;
  position: { x: number; y: number };
  size: { width: number; height: number };
  createdAt: string;
  updatedAt: string;
}
