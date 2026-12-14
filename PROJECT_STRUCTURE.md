# ファイル・フォルダーの役割

このプロジェクトは、React と TypeScript で作られたWebアプリです。認証とユーザー別データの保存にSupabaseを使用します。

## フォルダー構成

```text
sites/
├─ src/                 アプリ本体のソースコード
│  ├─ App.tsx
│  ├─ Community.tsx       ネタ共有、お題小説、ポーズ集
│  ├─ community.css       創作ひろばの画面スタイル
│  ├─ lib/
│  │  └─ supabase.ts
│  ├─ main.tsx
│  ├─ styles.css
│  └─ vite-env.d.ts
├─ supabase/
│  └─ migrations/       Supabaseデータベースのテーブルとアクセス制御
│     └─ 20261214000001_create_community_content.sql
├─ .github/
│  └─ workflows/        GitHub Actionsの公開設定
├─ dist/                本番ビルドの出力先（自動生成）
├─ node_modules/        npmでインストールした依存パッケージ
├─ index.html
├─ .env.example
├─ package.json
├─ package-lock.json
├─ tsconfig.json
├─ vite.config.ts
├─ README.md
└─ .gitignore
```

## ファイル

| ファイル | 役割 |
| --- | --- |
| `.gitignore` | Gitで管理しない生成物や依存パッケージ（`node_modules/`、`dist/`、TypeScriptのビルド情報）を指定します。 |
| `index.html` | Webページの土台です。日本語のページ情報や、Reactアプリを表示する場所（`#root`）を定義します。 |
| `package.json` | プロジェクト名、Reactなどの依存パッケージ、開発・ビルド用コマンドを管理します。 |
| `package-lock.json` | インストールされた依存パッケージの具体的なバージョンを記録し、環境間で揃えやすくします。通常は手で編集せず、npmコマンドで更新します。 |
| `README.md` | アプリの概要と、開発サーバーの起動やビルドの手順を説明します。 |
| `PROJECT_STRUCTURE.md` | このファイルです。プロジェクト内のファイルとフォルダーの役割を説明します。 |
| `.env.example` | Supabase接続に必要な環境変数名と記入例です。実際の値は `.env.local` やGitHub Secretsに設定します。 |
| `tsconfig.json` | TypeScriptのコンパイル設定です。型チェックや、JSX・モジュールの扱い方を指定します。 |
| `vite.config.ts` | Viteの設定です。React用プラグインを有効にします。 |
| `.github/workflows/deploy.yml` | `main` へのpushをきっかけにアプリをビルドし、GitHub Pagesへデプロイします。 |
| `supabase/migrations/20261214000000_create_profiles_and_drafts.sql` | プロフィール・小説下書きテーブルを作成し、Row Level Securityでユーザーごとにデータを保護します。 |
| `supabase/migrations/20261214000001_create_community_content.sql` | 共有ネタ、月のお題、公開許可済み短編、管理者登録のポーズ画像とStorageバケットを作成します。 |

ポーズ画像の登録には、Supabase Authの管理者ユーザーの `app_metadata` に `role: "admin"` を設定します。月のお題は `monthly_prompts` の有効行を毎月手動で更新します。

## `src/` のファイル

| ファイル | 役割 |
| --- | --- |
| `src/main.tsx` | アプリのエントリーポイントです。`App`をHTMLの`#root`に表示し、スタイルシートを読み込みます。 |
| `src/App.tsx` | 画面の内容と動作をまとめています。メール認証、プロフィール更新、下書き保存、練習画面とお題ガチャを扱います。 |
| `src/Community.tsx` | 創作ひろば。ネタガチャと投稿、月のお題短編の投稿・公開、トレース用ポーズ集を扱います。 |
| `src/community.css` | 創作ひろばの投稿フォーム、公開作品、ポーズギャラリーをスタイリングします。 |
| `src/lib/supabase.ts` | 環境変数を使ってSupabaseクライアントを初期化します。認証やユーザー別データの読み書きに使います。 |
| `src/styles.css` | 色、レイアウト、文字、ボタン、画面幅に応じた表示など、アプリ全体の見た目を定義します。 |
| `src/vite-env.d.ts` | Viteが提供する型定義をTypeScriptに読み込ませます。CSSの読み込みなどを型チェックできるようにします。 |

## 自動生成されるフォルダー

- `node_modules/` は `npm install` で作られます。ReactやViteなど、アプリの実行・開発に必要なパッケージが入ります。
- `dist/` は `npm run build` で作られます。公開用に変換・最適化されたファイルが入ります。ソースコードを編集する場所ではありません。
