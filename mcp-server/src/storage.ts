import { promises as fs } from "node:fs";
import path from "node:path";
import os from "node:os";
import crypto from "node:crypto";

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

const NOTES_DIR = path.join(os.homedir(), ".sticky-notes", "notes");

async function ensureDir(): Promise<void> {
  await fs.mkdir(NOTES_DIR, { recursive: true });
}

export async function listNotes(): Promise<StickyNote[]> {
  await ensureDir();
  const files = await fs.readdir(NOTES_DIR);
  const notes: StickyNote[] = [];
  for (const file of files) {
    if (!file.endsWith(".json")) continue;
    const content = await fs.readFile(path.join(NOTES_DIR, file), "utf-8");
    try {
      notes.push(JSON.parse(content) as StickyNote);
    } catch {
      // skip invalid files
    }
  }
  notes.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  return notes;
}

export async function getNote(id: string): Promise<StickyNote | null> {
  const filePath = path.join(NOTES_DIR, `${id}.json`);
  try {
    const content = await fs.readFile(filePath, "utf-8");
    return JSON.parse(content) as StickyNote;
  } catch {
    return null;
  }
}

export async function findNoteByTitle(titleQuery: string): Promise<StickyNote | null> {
  const all = await listNotes();
  const lower = titleQuery.toLowerCase();
  return all.find((n) => n.title.toLowerCase().includes(lower)) ?? null;
}

export async function saveNote(note: StickyNote): Promise<void> {
  await ensureDir();
  const filePath = path.join(NOTES_DIR, `${note.id}.json`);
  await fs.writeFile(filePath, JSON.stringify(note, null, 2));
}

export async function createNote(params: {
  title?: string;
  content: string;
  color?: NoteColor;
}): Promise<StickyNote> {
  const now = new Date().toISOString();
  const note: StickyNote = {
    id: crypto.randomUUID(),
    title: params.title ?? "",
    content: params.content,
    color: params.color ?? "yellow",
    position: { x: 100, y: 100 },
    size: { width: 250, height: 250 },
    createdAt: now,
    updatedAt: now,
  };
  await saveNote(note);
  return note;
}

export async function updateNote(
  id: string,
  updates: Partial<Pick<StickyNote, "title" | "content" | "color">>
): Promise<StickyNote | null> {
  const existing = await getNote(id);
  if (!existing) return null;
  const updated: StickyNote = {
    ...existing,
    ...updates,
    updatedAt: new Date().toISOString(),
  };
  await saveNote(updated);
  return updated;
}

export async function deleteNote(id: string): Promise<boolean> {
  const filePath = path.join(NOTES_DIR, `${id}.json`);
  try {
    await fs.unlink(filePath);
    return true;
  } catch {
    return false;
  }
}

export async function searchNotes(query: string): Promise<StickyNote[]> {
  const all = await listNotes();
  const lower = query.toLowerCase();
  return all.filter(
    (n) =>
      n.title.toLowerCase().includes(lower) ||
      n.content.toLowerCase().includes(lower)
  );
}
