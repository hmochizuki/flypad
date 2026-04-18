# flypad

macOS 向けのデスクトップ付箋メモアプリ。`Cmd+Shift+N` で素早くメモを書き残し、書いたメモはそのまま **Claude Code に実行させる** ところまで繋げられる。

![icon](src-tauri/icons/icon.png)

## 特徴

- **Cmd+Shift+N** で画面中央にフローティング入力バー。1 行目がタイトル、改行以降が本文。
- 個別フローティングウィンドウとしてデスクトップに貼り付く付箋 UI。サイズは S / M / L のプリセット切替。
- **Cmd+Shift+L** で一覧ウィンドウを開閉。矢印キーで選択、`Enter` で編集、`⌘Enter` で Warp に Claude コマンドをペースト、`R` でコマンド再生成、`⌫` で削除。
- **Cmd+Shift+B** で全付箋の前面／背面を切替。
- 付箋作成時に `claude -p` をバックグラウンドで呼び、付箋内容に最適な作業ディレクトリ（`~/cosmos`, `~/private`, `~/zatta` 配下の git リポジトリを 3 時間キャッシュで走査）と `claude "..."` を自動生成。
- MCP サーバーとして Claude Code からも付箋の読み書きが可能（`list_notes` / `get_note` / `create_note` / `update_note` / `delete_note` / `search_notes`）。

## 構成

- `src-tauri/` - Tauri v2 + Rust（グローバルショートカット、ウィンドウ管理、ファイル I/O）
- `src/` - React + TypeScript（付箋 UI・入力プロンプト・一覧ウィンドウ）
- `mcp-server/` - Node.js MCP サーバー（`~/.flypad/notes/` を直接読む）

データは `~/.flypad/notes/{uuid}.json` に保存（旧 `~/.sticky-notes/` があれば初回起動時に自動移行）。

## セットアップ

```bash
pnpm install
cd mcp-server && pnpm install && pnpm build && cd ..
```

## 開発

```bash
pnpm tauri:dev
```

## 本番ビルド

```bash
pnpm tauri:build
./src-tauri/target/release/flypad
```

`cargo build --release` 単体では dev URL を参照して真っ白になるので注意。必ず `tauri build` を使う。

## Claude Code との連携

Claude Code 側の MCP 設定ファイル（例: `~/.claude/.mcp.json`）に以下を追記:

```json
{
  "mcpServers": {
    "flypad": {
      "command": "node",
      "args": [
        "/path/to/flypad/mcp-server/dist/index.js"
      ]
    }
  }
}
```

## 技術メモ

- Tauri v2 / React 19 / TypeScript
- 付箋ウィンドウは `decorations: false` + `always_on_bottom` でデスクトップに馴染む。`Cmd+Shift+B` で `always_on_top` へ切替可能。
- Warp への送信は `osascript` 経由で `set the clipboard` → `Cmd+D`（新規ペイン）→ `Cmd+V`。

## ライセンス

MIT
