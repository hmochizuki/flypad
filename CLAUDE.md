# flypad

macOSデスクトップ付箋メモアプリ。`Cmd+Shift+N` で入力プロンプトを呼び出し、書いた内容をそのまま付箋化。さらにClaude Codeに作業ディレクトリ付きで送信できる。

## 構成

- `src-tauri/` - Tauri v2 + Rust（グローバルショートカット、ウィンドウ管理、ファイルI/O）
- `src/` - React + TypeScript（付箋UI、個別フローティングウィンドウ）
- `mcp-server/` - Node.js MCPサーバー（Claude Code連携）

## データ保存先

`~/.flypad/notes/{id}.json`（旧 `~/.sticky-notes/` があれば初回起動時に自動移行）

## 開発

```bash
# 開発モード起動
pnpm tauri:dev

# 本番ビルド（必ず tauri build を使うこと、cargo build --release だけでは dev URL を参照してしまう）
pnpm tauri:build

# 本番バイナリ起動
./src-tauri/target/release/flypad

# MCPサーバービルド
cd mcp-server && pnpm build
```

## ショートカット

- `Cmd+Shift+N`: 新しい付箋を作成（中央プロンプト）
- `Cmd+Shift+B`: 全付箋の前面/背面切替
- `Cmd+Shift+L`: 一覧ウィンドウ開閉

一覧ウィンドウ:
- `←→↑↓` 選択
- `Enter` 付箋を前面＋編集モード
- `⌘Enter` 実行コマンド確認 → Warpに送信
- `R` 実行コマンド再生成
- `⌫ / Delete` 削除
- `Esc` 閉じる

## MCP連携

`~/.claude/.mcp.json` に `flypad` として登録する。ツール: `list_notes`, `get_note`, `create_note`, `update_note`, `delete_note`, `search_notes`

## プロジェクト候補

付箋作成時に `claude -p` で適切な作業ディレクトリを推定する。候補は `~/cosmos`, `~/private`, `~/zatta` 配下のgitリポジトリ（3階層まで走査、3時間キャッシュ）。
`~/.flypad/projects.txt` に絶対パスを1行ずつ書くと上書き可能。
