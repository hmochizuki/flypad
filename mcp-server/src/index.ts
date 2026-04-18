#!/usr/bin/env node
import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import {
  CallToolRequestSchema,
  ListToolsRequestSchema,
} from "@modelcontextprotocol/sdk/types.js";
import {
  listNotes,
  getNote,
  findNoteByTitle,
  createNote,
  updateNote,
  deleteNote,
  searchNotes,
  type NoteColor,
} from "./storage.js";

const server = new Server(
  {
    name: "sticky-notes",
    version: "0.1.0",
  },
  {
    capabilities: {
      tools: {},
    },
  }
);

server.setRequestHandler(ListToolsRequestSchema, async () => ({
  tools: [
    {
      name: "list_notes",
      description:
        "デスクトップ付箋の一覧を取得する。タイトル、本文の先頭、色、更新日時を返す。「付箋一覧」「メモ一覧」を聞かれたらこれを使う。",
      inputSchema: {
        type: "object",
        properties: {
          limit: {
            type: "number",
            description: "取得件数の上限（デフォルト: 50）",
          },
        },
      },
    },
    {
      name: "get_note",
      description:
        "特定の付箋の詳細を取得する。IDまたはタイトルの部分一致で検索する。「あの付箋」「例の付箋」と言われたらこれで取得する。",
      inputSchema: {
        type: "object",
        properties: {
          id: { type: "string", description: "付箋のID（UUID）" },
          title: {
            type: "string",
            description: "タイトルの部分一致検索",
          },
        },
      },
    },
    {
      name: "create_note",
      description: "新しい付箋を作成する。デスクトップにはTauriアプリが起動している場合のみ表示される。",
      inputSchema: {
        type: "object",
        properties: {
          title: { type: "string", description: "付箋のタイトル" },
          content: { type: "string", description: "付箋の本文" },
          color: {
            type: "string",
            enum: ["yellow", "pink", "blue", "green", "purple", "orange"],
            description: "付箋の色",
          },
        },
        required: ["content"],
      },
    },
    {
      name: "update_note",
      description: "既存の付箋を更新する。",
      inputSchema: {
        type: "object",
        properties: {
          id: { type: "string", description: "付箋のID" },
          title: { type: "string" },
          content: { type: "string" },
          color: {
            type: "string",
            enum: ["yellow", "pink", "blue", "green", "purple", "orange"],
          },
        },
        required: ["id"],
      },
    },
    {
      name: "delete_note",
      description: "付箋を削除する。",
      inputSchema: {
        type: "object",
        properties: {
          id: { type: "string", description: "削除する付箋のID" },
        },
        required: ["id"],
      },
    },
    {
      name: "search_notes",
      description: "付箋をタイトル・本文のキーワードで全文検索する。",
      inputSchema: {
        type: "object",
        properties: {
          query: { type: "string", description: "検索キーワード" },
        },
        required: ["query"],
      },
    },
  ],
}));

function formatNoteSummary(note: {
  id: string;
  title: string;
  content: string;
  color: string;
  updatedAt: string;
}): object {
  return {
    id: note.id,
    title: note.title || "(無題)",
    preview: note.content.slice(0, 100),
    color: note.color,
    updatedAt: note.updatedAt,
  };
}

server.setRequestHandler(CallToolRequestSchema, async (request) => {
  const { name, arguments: args } = request.params;

  try {
    switch (name) {
      case "list_notes": {
        const limit = (args?.limit as number | undefined) ?? 50;
        const notes = await listNotes();
        const result = notes.slice(0, limit).map(formatNoteSummary);
        return {
          content: [
            {
              type: "text",
              text: JSON.stringify(result, null, 2),
            },
          ],
        };
      }

      case "get_note": {
        const id = args?.id as string | undefined;
        const title = args?.title as string | undefined;
        let note = null;
        if (id) {
          note = await getNote(id);
        } else if (title) {
          note = await findNoteByTitle(title);
        } else {
          throw new Error("id または title のいずれかを指定してください");
        }
        if (!note) {
          return {
            content: [{ type: "text", text: "付箋が見つかりませんでした" }],
          };
        }
        return {
          content: [{ type: "text", text: JSON.stringify(note, null, 2) }],
        };
      }

      case "create_note": {
        const content = args?.content as string;
        const title = args?.title as string | undefined;
        const color = args?.color as NoteColor | undefined;
        const note = await createNote({ title, content, color });
        return {
          content: [
            {
              type: "text",
              text: `付箋を作成しました:\n${JSON.stringify(note, null, 2)}`,
            },
          ],
        };
      }

      case "update_note": {
        const id = args?.id as string;
        const updates: { title?: string; content?: string; color?: NoteColor } = {};
        if (typeof args?.title === "string") updates.title = args.title;
        if (typeof args?.content === "string") updates.content = args.content;
        if (typeof args?.color === "string")
          updates.color = args.color as NoteColor;
        const updated = await updateNote(id, updates);
        if (!updated) {
          return {
            content: [{ type: "text", text: "付箋が見つかりませんでした" }],
          };
        }
        return {
          content: [{ type: "text", text: JSON.stringify(updated, null, 2) }],
        };
      }

      case "delete_note": {
        const id = args?.id as string;
        const ok = await deleteNote(id);
        return {
          content: [
            {
              type: "text",
              text: ok ? "付箋を削除しました" : "付箋が見つかりませんでした",
            },
          ],
        };
      }

      case "search_notes": {
        const query = args?.query as string;
        const notes = await searchNotes(query);
        const result = notes.map(formatNoteSummary);
        return {
          content: [{ type: "text", text: JSON.stringify(result, null, 2) }],
        };
      }

      default:
        throw new Error(`Unknown tool: ${name}`);
    }
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    return {
      content: [{ type: "text", text: `エラー: ${message}` }],
      isError: true,
    };
  }
});

const transport = new StdioServerTransport();
await server.connect(transport);
