import { getCurrentWebviewWindow } from "@tauri-apps/api/webviewWindow";
import { StickyNoteView } from "./components/StickyNote";
import { NotePrompt } from "./components/NotePrompt";

const label = getCurrentWebviewWindow().label;

function App() {
  if (label === "prompt") {
    return <NotePrompt />;
  }
  if (label.startsWith("note-")) {
    return <StickyNoteView noteId={label.slice(5)} />;
  }
  return null;
}

export default App;
