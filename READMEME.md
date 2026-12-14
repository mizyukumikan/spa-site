<<<<<<< HEAD
# spa-site
スパ創作専用の応援サイトです。これからどんどん機能を増やしていきます。
=======
# スパ創作応援室

React、TypeScript、Viteで作られた創作練習アプリです。Supabase Authでメールアドレス認証を行い、プロフィールと小説の下書きをユーザーごとに保存します。GitHub ActionsからGitHub Pagesへデプロイできます。

## ローカルで起動

Node.js 20.19+ または 22.12+ を用意し、プロジェクトのフォルダーで依存パッケージをインストールします。

```sh
npm ci
```

`.env.example` を `.env.local` にコピーし、SupabaseプロジェクトのURLと公開キーを入力してください。

```dotenv
VITE_SUPABASE_URL=https://your-project.supabase.co
VITE_SUPABASE_ANON_KEY=your-supabase-publishable-key
```

SupabaseのSQL Editorで [`supabase/migrations/20261214000000_create_profiles_and_drafts.sql`](./supabase/migrations/20261214000000_create_profiles_and_drafts.sql) の内容を実行し、テーブルとRow Level Security（RLS）ポリシーを作成します。

```sh
npm run dev
```

本番ビルドは `npm run build`、ビルド結果の確認は `npm run preview` で実行できます。

## SupabaseとGitHub Pagesの設定

### 1. Supabaseを設定

1. Supabaseでプロジェクトを作成します。
2. SQL Editorで `supabase/migrations/` 内のSQLを実行します。
3. Project Settings → APIからProject URLとpublishable key（またはanon key）を取得します。
4. ローカル開発では、その値を `.env.local` に設定します。`.env.local` はGit管理対象外です。
5. Authentication → URL ConfigurationでSite URLに公開後のGitHub Pages URLを設定し、Redirect URLsに公開URLと `http://localhost:5173/` を追加します。
6. Authenticationのメール確認設定を確認します。新規登録で確認メールを使う場合、確認リンクの遷移先URLもRedirect URLsに含めます。

プロフィールの表示名は `profiles` テーブルに、メールアドレスとパスワードはSupabase Authに保存されます。小説の下書きは `drafts` テーブルに自動保存されます。両テーブルはRLSで保護され、ログイン中のユーザーが自分のデータだけを読んだり更新したりできる設定です。

ブラウザーに埋め込まれるSupabaseキーは公開キーです。データ保護はキーを隠すことではなく、RLSポリシーで行います。**service_roleキーはクライアント設定やGitHub Secretsに絶対に設定しないでください。**

### 2. GitHub Pagesへ公開

1. GitHubに新しい公開リポジトリを作成します（例: `sousaku-studio`）。
2. プロジェクトをそのリポジトリにpushします。Gitを使う場合は、プロジェクトフォルダーで次のようにします。

   ```sh
   git init
   git add .
   git commit -m "Initial Sousaku Studio app"
   git branch -M main
   git remote add origin https://github.com/<OWNER>/<REPOSITORY>.git
   git push -u origin main
   ```

3. GitHubリポジトリの Settings → Secrets and variables → Actions で次のRepository secretsを追加します。
   - `VITE_SUPABASE_URL`: Supabase Project URL
   - `VITE_SUPABASE_ANON_KEY`: Supabase publishable key（またはanon key）
4. Settings → PagesでBuild and deploymentのSourceを「GitHub Actions」にします。
5. `main` ブランチへのpushで `.github/workflows/deploy.yml` がビルドとデプロイを行います。Actionsが完了すると `https://<OWNER>.github.io/<REPOSITORY>/` で公開されます。

GitHub Actionsでビルド時に環境変数を渡します。リポジトリのコードだけをcloneしてローカルでビルドする場合は、別途 `.env.local` の設定が必要です。

## データとプライバシー

- Supabaseに保存するのは、ユーザーIDに紐づく表示名と小説の下書きです。
- メールアドレスと認証情報はSupabase Authが管理します。
- イラストのお題やお題ガチャのデータはCSVから読み込み、ユーザー情報として保存しません。
- データベースアクセスはログインユーザー本人の行に制限されます。
>>>>>>> 4a7a69e (Initial commit)
