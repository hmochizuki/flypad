# Sticky Notes

macOSデスクトップ付箋メモアプリ。`Cmd+Shift+N` で呼び出し、Claude CodeからMCP経由で付箋を操作できる。

## 構成

- `src-tauri/` - Tauri v2 + Rust（グローバルショートカット、ウィンドウ管理、ファイルI/O）
- `src/` - React + TypeScript（付箋UI、個別フローティングウィンドウ）
- `mcp-server/` - Node.js MCPサーバー（Claude Code連携）

## データ保存先

`~/.sticky-notes/notes/{id}.json`

## 開発

```bash
# 開発モード起動
pnpm tauri:dev

# 本番ビルド（必ず tauri build を使うこと、cargo build --release だけでは dev URL を参照してしまう）
pnpm tauri:build

# 本番バイナリ起動
./src-tauri/target/release/sticky-notes

# MCPサーバービルド
cd mcp-server && pnpm build
```

## ショートカット

- `Cmd+Shift+N`: 新しい付箋を作成

## MCP連携

`.claude/.mcp.json` に `sticky-notes` として登録済み。Claude Code再起動後に有効化される。

ツール: `list_notes`, `get_note`, `create_note`, `update_note`, `delete_note`, `search_notes`
