import Papa from "papaparse";
import themeCsv from "./odai.csv?raw";
import { useEffect, useState, type FormEvent } from "react";
import type { User } from "@supabase/supabase-js";
import { supabase } from "./lib/supabase";
import Community from "./Community";

type Screen = "home" | "illustration" | "novel" | "gacha" | "community" | "profile";
type PromptKind = "all" | "illustration" | "novel";
type AuthMode = "sign_in" | "sign_up";
type DraftSaveState = "idle" | "saving" | "saved" | "error";
type IconName =
  | "home"
  | "pencil"
  | "book"
  | "sparkles"
  | "arrow"
  | "refresh"
  | "copy"
  | "clock"
  | "play"
  | "pause"
  | "sun"
  | "chevron"
  | "user";

const icons: Record<IconName, string> = {
  home: "M3 10.5 12 3l9 7.5M5.5 9v11h13V9M9 20v-6h6v6",
  pencil: "m15 5 4 4M4 20l4.5-1 11-11a2.1 2.1 0 0 0-3-3l-11 11L4 20Z",
  book: "M4 5.5A2.5 2.5 0 0 1 6.5 3H20v17H6.5A2.5 2.5 0 0 0 4 22V5.5Zm0 0V22",
  sparkles: "m12 3 1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8L12 3Zm7 11 1 2.5 2.5 1-2.5 1-1 2.5-1-2.5-2.5-1 2.5-1 1-2.5Z",
  arrow: "M5 12h14m-6-6 6 6-6 6",
  refresh: "M20 7v5h-5M4 17v-5h5m-4.1-3A7.5 7.5 0 0 1 18 7l2 5M4 12l2 5a7.5 7.5 0 0 0 13.1-2",
  copy: "M8 8V4h12v12h-4M4 8h12v12H4z",
  clock: "M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20Zm0-16v6l4 2",
  play: "m8 5 12 7-12 7V5Z",
  pause: "M8 5h3v14H8zm6 0h3v14h-3z",
  sun: "M12 3v2m0 14v2M5.64 5.64l1.42 1.42m9.88 9.88 1.42 1.42M3 12h2m14 0h2M5.64 18.36l1.42-1.42m9.88-9.88 1.42-1.42M16 12a4 4 0 1 1-8 0 4 4 0 0 1 8 0Z",
  chevron: "m9 18 6-6-6-6",
  user: "M20 21a8 8 0 0 0-16 0m8-10a4 4 0 1 0 0-8 4 4 0 0 0 0 8Z",
};

function Icon({
  name,
  size = 18,
  className,
}: {
  name: IconName;
  size?: number;
  className?: string;
}) {
  return (
    <svg
      aria-hidden="true"
      className={className}
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={icons[name]} />
    </svg>
  );
}

const navigation: { id: Screen; label: string; icon: IconName }[] = [
  { id: "home", label: "ホーム", icon: "home" },
  { id: "illustration", label: "イラスト練習", icon: "pencil" },
  { id: "novel", label: "小説練習", icon: "book" },
  { id: "gacha", label: "お題ガチャ", icon: "sparkles" },
  { id: "community", label: "創作ひろば", icon: "sun" },
  { id: "profile", label: "アカウント", icon: "user" },
];

type PromptType = "illustration" | "novel";
type Prompt = {
  type: PromptType;
  title: string;
  tag: string;
  detail: string;
};

const guestDraftStorageKey = "spa-site-guest-draft";

function readGuestDraft(): string | null {
  try {
    return window.localStorage.getItem(guestDraftStorageKey);
  } catch (error) {
    console.error("ゲストの下書きを読み込めませんでした。", error);
    return null;
  }
}

function writeGuestDraft(content: string): boolean {
  try {
    window.localStorage.setItem(guestDraftStorageKey, content);
    return true;
  } catch (error) {
    console.error("ゲストの下書きを保存できませんでした。", error);
    return false;
  }
}

function clearGuestDraft(): void {
  try {
    window.localStorage.removeItem(guestDraftStorageKey);
  } catch (error) {
    console.error("ゲストの下書きを削除できませんでした。", error);
  }
}

function parseThemeCsv(csv: string): Prompt[] {
  const result = Papa.parse<Record<string, string>>(csv, {
    header: true,
    skipEmptyLines: "greedy",
    transformHeader: (header) => header.replace(/^\uFEFF/, "").trim(),
  });

  if (result.errors.length > 0) {
    throw new Error(`CSVを解析できません: ${result.errors[0].message}`);
  }

  const fields = result.meta.fields ?? [];
  const required = ["type", "title", "tag", "detail"];
  const missing = required.filter((field) => !fields.includes(field));
  if (missing.length > 0) {
    throw new Error(`CSVに必要な列がありません: ${missing.join(", ")}`);
  }

  const prompts = result.data.map((row, index): Prompt => {
    const type = row.type?.trim();
    const title = row.title?.trim();
    const tag = row.tag?.trim();
    const detail = row.detail?.trim();

    if (type !== "illustration" && type !== "novel") {
      throw new Error(`CSVの${index + 2}行目: typeは illustration または novel にしてください`);
    }
    if (!title || !tag || !detail) {
      throw new Error(`CSVの${index + 2}行目: title、tag、detailを入力してください`);
    }

    return { type, title, tag, detail };
  });

  if (!prompts.some((prompt: Prompt) => prompt.type === "illustration")) {
    throw new Error("CSVに illustration のお題がありません");
  }
  if (!prompts.some((prompt: Prompt) => prompt.type === "novel")) {
    throw new Error("CSVに novel のお題がありません");
  }

  return prompts;
}

const prompts = parseThemeCsv(themeCsv);
const illustrationPrompts = prompts.filter((prompt: Prompt) => prompt.type === "illustration");
const novelPrompts = prompts.filter((prompt: Prompt) => prompt.type === "novel");

function randomFrom<T,>(items: readonly T[]): T {
  return items[Math.floor(Math.random() * items.length)];
}

function getErrorMessage(error: unknown): string {
  return error instanceof Error ? error.message : "予期しないエラーが発生しました。";
}

function App() {
  const [screen, setScreen] = useState<Screen>("home");
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [guestMode, setGuestMode] = useState(false);
  const [authMode, setAuthMode] = useState<AuthMode>("sign_in");
  const [authEmail, setAuthEmail] = useState("");
  const [authPassword, setAuthPassword] = useState("");
  const [signupName, setSignupName] = useState("");
  const [authError, setAuthError] = useState("");
  const [authNotice, setAuthNotice] = useState("");
  const [isSubmittingAuth, setIsSubmittingAuth] = useState(false);
  const [displayName, setDisplayName] = useState("");
  const [profileNameInput, setProfileNameInput] = useState("");
  const [accountDataUserId, setAccountDataUserId] = useState<string | null>(null);
  const [accountError, setAccountError] = useState("");
  const [isSavingProfile, setIsSavingProfile] = useState(false);
  const [draftSaveState, setDraftSaveState] = useState<DraftSaveState>("idle");
  const [guestDraftSaveState, setGuestDraftSaveState] = useState<"saved" | "error">("saved");
  const [promptKind, setPromptKind] = useState<PromptKind>("all");
  const [gachaPrompt, setGachaPrompt] = useState<Prompt>(novelPrompts[0]);
  const [illustrationPrompt, setIllustrationPrompt] = useState<Prompt>(illustrationPrompts[0]);
  const [novelPrompt, setNovelPrompt] = useState<Prompt>(novelPrompts[0]);
  const [draft, setDraft] = useState("");
  const [seconds, setSeconds] = useState(0);
  const [timerRunning, setTimerRunning] = useState(false);
  const [copyFeedback, setCopyFeedback] = useState<"copied" | "error" | null>(null);

  useEffect(() => {
    if (!supabase) {
      setAuthReady(true);
      return;
    }

    let active = true;
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      if (active) {
        setUser(session?.user ?? null);
        setAuthReady(true);
      }
    });

    void supabase.auth.getSession().then(({ data, error }) => {
      if (error) throw error;
      if (active) {
        setUser(data.session?.user ?? null);
        setAuthReady(true);
      }
    }).catch((error: unknown) => {
      console.error("ログイン状態を取得できませんでした。", error);
      if (active) {
        setAuthError("ログイン状態を確認できませんでした。ページを再読み込みしてください。");
        setAuthReady(true);
      }
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    if (!supabase || !user) {
      if (!user && !guestMode) setScreen("home");
      setAccountDataUserId(null);
      setDisplayName("");
      setProfileNameInput("");
      if (!guestMode) {
        setDraft("");
        setDraftSaveState("idle");
      }
      return;
    }

    let active = true;
    setAccountDataUserId(null);
    setAccountError("");

    void Promise.all([
      supabase.from("profiles").select("display_name").eq("id", user.id).maybeSingle(),
      supabase.from("drafts").select("content").eq("user_id", user.id).maybeSingle(),
    ]).then(([profileResult, draftResult]) => {
      if (profileResult.error) throw profileResult.error;
      if (draftResult.error) throw draftResult.error;
      if (!active) return;

      const metadataName = user.user_metadata.display_name;
      const name = profileResult.data?.display_name
        ?? (typeof metadataName === "string" ? metadataName : "");
      setDisplayName(name);
      setProfileNameInput(name);
      setDraft(draftResult.data?.content ?? readGuestDraft() ?? "");
      setAccountDataUserId(user.id);
    }).catch((error: unknown) => {
      console.error("プロフィールと下書きを読み込めませんでした。", error);
      if (active) {
        setAccountError("プロフィールまたは下書きを読み込めませんでした。Supabaseの設定とデータベースを確認してください。");
      }
    });

    return () => {
      active = false;
    };
  }, [guestMode, user]);

  useEffect(() => {
    if (!guestMode) return;
    setGuestDraftSaveState(writeGuestDraft(draft) ? "saved" : "error");
  }, [draft, guestMode]);

  useEffect(() => {
    const client = supabase;
    if (!client || !user || accountDataUserId !== user.id) return;

    setDraftSaveState("saving");
    const timeoutId = window.setTimeout(() => {
      void (async () => {
        try {
          const { error } = await client.from("drafts").upsert({
            user_id: user.id,
            content: draft,
            updated_at: new Date().toISOString(),
          });
          if (error) throw error;
          clearGuestDraft();
          setDraftSaveState("saved");
        } catch (error) {
          console.error("下書きを保存できませんでした。", error);
          setDraftSaveState("error");
        }
      })();
    }, 800);

    return () => window.clearTimeout(timeoutId);
  }, [accountDataUserId, draft, user]);

  useEffect(() => {
    if (!timerRunning) return;
    const timerId = window.setInterval(() => setSeconds((value) => value + 1), 1000);
    return () => window.clearInterval(timerId);
  }, [timerRunning]);

  const today = new Intl.DateTimeFormat("ja-JP", {
    month: "long",
    day: "numeric",
    weekday: "long",
  }).format(new Date());
  const currentLabel = navigation.find((item) => item.id === screen)?.label ?? "ホーム";

  async function submitAuth(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!supabase) return;

    setIsSubmittingAuth(true);
    setAuthError("");
    setAuthNotice("");
    try {
      if (authMode === "sign_up") {
        const { data, error } = await supabase.auth.signUp({
          email: authEmail.trim(),
          password: authPassword,
          options: {
            data: { display_name: signupName.trim() },
            emailRedirectTo: new URL(import.meta.env.BASE_URL, window.location.origin).toString(),
          },
        });
        if (error) throw error;
        if (!data.session) {
          setAuthNotice("確認メールを送信しました。メール内のリンクから登録を完了してください。");
        }
      } else {
        const { error } = await supabase.auth.signInWithPassword({
          email: authEmail.trim(),
          password: authPassword,
        });
        if (error) throw error;
      }
    } catch (error) {
      console.error("認証に失敗しました。", error);
      setAuthError(getErrorMessage(error));
    } finally {
      setIsSubmittingAuth(false);
    }
  }

  async function saveProfile(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!supabase || !user) return;

    const name = profileNameInput.trim();
    setIsSavingProfile(true);
    setAccountError("");
    try {
      const { error } = await supabase.from("profiles").upsert({
        id: user.id,
        display_name: name,
        updated_at: new Date().toISOString(),
      });
      if (error) throw error;
      setDisplayName(name);
    } catch (error) {
      console.error("プロフィールを保存できませんでした。", error);
      setAccountError(`プロフィールを保存できませんでした: ${getErrorMessage(error)}`);
    } finally {
      setIsSavingProfile(false);
    }
  }

  async function signOut() {
    if (!supabase) return;
    setAccountError("");
    try {
      const { error } = await supabase.auth.signOut();
      if (error) throw error;
    } catch (error) {
      console.error("ログアウトできませんでした。", error);
      setAccountError(`ログアウトできませんでした: ${getErrorMessage(error)}`);
    }
  }

  function drawGacha() {
    const pool =
      promptKind === "illustration"
        ? illustrationPrompts
        : promptKind === "novel"
          ? novelPrompts
          : [...illustrationPrompts, ...novelPrompts];
    setGachaPrompt(randomFrom(pool));
  }

  async function copyPrompt(prompt: Prompt) {
    try {
      await navigator.clipboard.writeText(`${prompt.title}\n${prompt.detail}`);
      setCopyFeedback("copied");
      window.setTimeout(() => setCopyFeedback(null), 1800);
    } catch (error) {
      console.error("お題をコピーできませんでした。", error);
      setCopyFeedback("error");
      window.setTimeout(() => setCopyFeedback(null), 2500);
    }
  }

  function formatTime(totalSeconds: number) {
    const minutes = Math.floor(totalSeconds / 60).toString().padStart(2, "0");
    const secondsPart = (totalSeconds % 60).toString().padStart(2, "0");
    return `${minutes}:${secondsPart}`;
  }

  function enterGuestMode() {
    const savedDraft = readGuestDraft();
    if (savedDraft !== null) setDraft(savedDraft);
    setGuestDraftSaveState("saved");
    setAuthError("");
    setAuthNotice("");
    setScreen("home");
    setGuestMode(true);
  }

  function openAuth(mode: AuthMode) {
    if (guestMode && draft && !writeGuestDraft(draft)) {
      setAuthError("ゲストの下書きを引き継げませんでした。この画面を閉じずに内容をコピーしてから登録してください。");
    } else {
      setAuthError("");
    }
    setAuthMode(mode);
    setAuthNotice("");
    setGuestMode(false);
  }

  if (!authReady) {
    return <main className="auth-page"><section className="auth-card"><p>ログイン状態を確認しています…</p></section></main>;
  }

  if (!user && !guestMode) {
    return (
      <main className="auth-page">
        <section className="auth-card">
          <div className="auth-brand"><span className="brand-mark"><span /></span><strong>スパ創作応援室</strong></div>
          <p className="eyebrow">YOUR CREATIVE SPACE</p>
          <h1>{authMode === "sign_up" ? "アカウントをつくる" : "創作をはじめよう"}</h1>
          <p className="auth-description">登録なしですぐに練習できます。アカウントを作ると、小説の下書きとプロフィールを保存できます。</p>
          <button className="button button-primary auth-submit" type="button" onClick={enterGuestMode}>登録せずに使う</button>
          {supabase ? (
            <>
              <div className="auth-tabs" role="group" aria-label="認証方法">
                <button type="button" className={authMode === "sign_in" ? "selected" : ""} onClick={() => { setAuthMode("sign_in"); setAuthError(""); setAuthNotice(""); }}>ログイン</button>
                <button type="button" className={authMode === "sign_up" ? "selected" : ""} onClick={() => { setAuthMode("sign_up"); setAuthError(""); setAuthNotice(""); }}>新規登録</button>
              </div>
              <form className="auth-form" onSubmit={submitAuth}>
                {authMode === "sign_up" && (
                  <label>
                    表示名
                    <input value={signupName} onChange={(event) => setSignupName(event.target.value)} maxLength={80} autoComplete="nickname" required />
                  </label>
                )}
                <label>
                  メールアドレス
                  <input type="email" value={authEmail} onChange={(event) => setAuthEmail(event.target.value)} autoComplete="email" required />
                </label>
                <label>
                  パスワード
                  <input type="password" value={authPassword} onChange={(event) => setAuthPassword(event.target.value)} minLength={8} autoComplete={authMode === "sign_up" ? "new-password" : "current-password"} required />
                </label>
                {authError && <p className="form-message error-message" role="alert">{authError}</p>}
                {authNotice && <p className="form-message success-message" role="status">{authNotice}</p>}
                <button className="button button-outline auth-submit" type="submit" disabled={isSubmittingAuth}>
                  {isSubmittingAuth ? "処理中…" : authMode === "sign_up" ? "アカウントを作成" : "ログイン"}
                </button>
              </form>
              <p className="auth-footnote">パスワードはSupabase Authで安全に管理されます。</p>
            </>
          ) : (
            <p className="auth-footnote">現在、アカウント登録とオンライン保存は利用できません。練習機能はゲストとして使えます。</p>
          )}
        </section>
      </main>
    );
  }

  if (user && accountDataUserId !== user.id && !accountError) {
    return <main className="auth-page"><section className="auth-card"><p>プロフィールと下書きを読み込んでいます…</p></section></main>;
  }

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <button className="brand" onClick={() => setScreen("home")} aria-label="ホームへ">
          <span className="brand-mark"><span /></span>
          <span className="brand-type">
            <strong>スパ創作応援室</strong>
            <small>SPA SOUSAKU STUDIO</small>
          </span>
        </button>

        <div className="sidebar-caption">YOUR WORKSPACE</div>
        <nav className="main-nav" aria-label="メインナビゲーション">
          {navigation.map((item) => {
            const label = guestMode && item.id === "profile" ? "登録して保存" : item.label;
            return (
              <button
                className={`nav-link ${screen === item.id ? "active" : ""}`}
                key={item.id}
                onClick={() => setScreen(item.id)}
                aria-current={screen === item.id ? "page" : undefined}
              >
                <Icon name={item.icon} size={16} />
                <span>{label}</span>
              </button>
            );
          })}
        </nav>

      </aside>

      <main className="main-area">
        <header className="topbar">
          <div className="breadcrumb"><span>スパ創作応援室</span><Icon name="chevron" size={14} /><strong>{currentLabel}</strong></div>
          <div className="topbar-actions">
            <div className="global-timer" aria-label="創作タイマー">
              <Icon name="clock" size={15} />
              <strong className="global-timer-display">{formatTime(seconds)}</strong>
              <button
                className="global-timer-button"
                aria-label={timerRunning ? "タイマーを一時停止" : "タイマーをスタート"}
                title={timerRunning ? "一時停止" : "スタート"}
                onClick={() => setTimerRunning((running) => !running)}
              >
                <Icon name={timerRunning ? "pause" : "play"} size={14} />
              </button>
              <button
                className="global-timer-button"
                aria-label="タイマーをリセット"
                title="リセット"
                onClick={() => { setTimerRunning(false); setSeconds(0); }}
              >
                <Icon name="refresh" size={14} />
              </button>
            </div>
            <div className="topbar-right"><span>{today}</span><div className="avatar" title={user?.email ?? (guestMode ? "ゲスト利用" : undefined)}>{guestMode ? "G" : (displayName || user?.email || "創").slice(0, 1)}</div></div>
          </div>
        </header>

        {accountError && <p className="account-alert" role="alert">{accountError}</p>}

        <div className="page-content">
          {screen === "home" && (
            <>
              <section className="welcome-row">
                <div>
                  <p className="eyebrow"><span className="eyebrow-line" /> YOUR CREATIVE SPACE</p>
                </div>
              </section>

              <section className="hero-card">
                <div className="hero-copy">
                  <button className="button button-light" onClick={() => setScreen("gacha")}>
                    お題をひく <Icon name="arrow" size={17} />
                  </button>
                </div>
                <div className="hero-art" aria-hidden="true">
                  <div className="art-orbit orbit-one" /><div className="art-orbit orbit-two" />
                  <div className="art-sun" /><div className="art-window"><div /><div /></div>
                  <div className="art-leaf leaf-one" /><div className="art-leaf leaf-two" />
                  <span className="art-star star-one">✳</span><span className="art-star star-two">✳</span>
                </div>
              </section>

              <section className="section-block">
                <div className="practice-grid">
                  <button className="practice-card illustration-card" onClick={() => setScreen("illustration")}>
                    <span className="practice-icon"><Icon name="pencil" size={20} /></span>
                    <span className="practice-meta">01 / DRAWING</span>
                    <strong>イラストを描く</strong>
                    <span className="card-arrow"><Icon name="arrow" size={17} /></span>
                  </button>
                  <button className="practice-card novel-card" onClick={() => setScreen("novel")}>
                    <span className="practice-icon"><Icon name="book" size={20} /></span>
                    <span className="practice-meta">02 / WRITING</span>
                    <strong>小説を書く
                    </strong>
                    <span className="card-arrow"><Icon name="arrow" size={17} /></span>
                  </button>
                  <button className="practice-card gacha-card" onClick={() => setScreen("gacha")}>
                    <span className="practice-icon"><Icon name="sparkles" size={20} /></span>
                    <span className="practice-meta">03 / INSPIRATION</span>
                    <strong>お題をひいてみる</strong>
                    <span className="card-arrow"><Icon name="arrow" size={17} /></span>
                  </button>
                  <button className="practice-card community-card" onClick={() => setScreen("community")}>
                    <span className="practice-icon"><Icon name="sun" size={20} /></span>
                    <span className="practice-meta">04 / COMMUNITY</span>
                    <strong>創作ひろば</strong>
                    <span className="practice-description">ネタ、月のお題、ポーズ集</span>
                    <span className="card-arrow"><Icon name="arrow" size={17} /></span>
                  </button>
                </div>
              </section>
            </>
          )}

          {screen === "illustration" && (
            <section className="practice-page">
              <div className="exercise-feature draw-feature">
                <div className="feature-topline"><span>✳ 今日のスケッチお題</span><span>01 / 06</span></div>
                <div className="feature-content">
                  <div className="feature-emblem"><span className="emblem-circle" /><span className="emblem-square" /><span className="emblem-dot" /></div>
                  <div className="feature-text"><span className="prompt-tag">{illustrationPrompt.tag}</span><h2>{illustrationPrompt.title}</h2><p>{illustrationPrompt.detail}</p></div>
                </div>
                <div className="feature-actions">
                  <button className="button button-primary" onClick={() => setIllustrationPrompt(randomFrom(illustrationPrompts))}><Icon name="refresh" size={16} /> 別のお題にする</button>
                  <button className="button button-outline" onClick={() => copyPrompt(illustrationPrompt)}><Icon name="copy" size={16} /> {copyFeedback === "copied" ? "コピーしました" : copyFeedback === "error" ? "コピーできません" : "お題をコピー"}</button>
                </div>
              </div>
            </section>
          )}

          {screen === "novel" && (
            <section className="practice-page">
              <div className="page-heading">
                <p className="eyebrow">WRITING PRACTICE</p>
              </div>
              <div className="writing-layout">
                <div className="writing-main">
                  <div className="exercise-feature write-feature">
                    <div className="feature-topline"><span>✳ 今日の物語の種</span><span>{novelPrompt.tag}</span></div>
                    <h2>{novelPrompt.title}</h2>
                    <p className="writing-prompt-detail">{novelPrompt.detail}</p>
                    <button className="text-button" onClick={() => setNovelPrompt(randomFrom(novelPrompts))}><Icon name="refresh" size={15} /> 別のお題にする</button>
                  </div>
                  <div className="draft-box">
                    <div className="draft-heading"><span>あなたの物語</span><span>{draft.length} 文字</span></div>
                    <textarea aria-label="小説の下書き" value={draft} onChange={(event) => setDraft(event.target.value)} maxLength={100000} placeholder="最初の一行を書いてみよう。&#10;&#10;どんなに小さな言葉でも、ここから物語が始まります。" />
                    <div className="draft-footer">
                      <span>{user ? "下書きはアカウントに自動保存されます" : "ゲストの下書きはこの端末に保存されます"}</span>
                      <span className={`draft-status ${draftSaveState === "error" || guestDraftSaveState === "error" ? "draft-status-error" : ""}`}>
                        <span />
                        {user
                          ? draftSaveState === "saving" ? "保存中" : draftSaveState === "saved" ? "保存しました" : draftSaveState === "error" ? "保存に失敗しました" : "保存準備中"
                          : guestDraftSaveState === "saved" ? "端末内に保存" : "端末に保存できません"}
                      </span>
                    </div>
                  </div>
                </div>
                <aside className="writing-sidebar">
                </aside>
              </div>
            </section>
          )}

          {screen === "gacha" && (
            <section className="gacha-page">
              <div className="page-heading centered-heading">
                <p className="eyebrow">A SPARK OF INSPIRATION</p>
                <p>何をつくるか迷ったら、お題ガチャをひとつ。</p>
              </div>
              <div className="gacha-stage">
                <div className="gacha-spark spark-a">✳</div><div className="gacha-spark spark-b">✳</div>
                <span className="gacha-overline">YOUR NEXT CREATIVE PROMPT</span>
                <div className="gacha-card">
                  <span className="gacha-card-tag">{gachaPrompt.tag}</span>
                  <span className="gacha-quote-mark">“</span>
                  <h2>{gachaPrompt.title}</h2>
                  <p>{gachaPrompt.detail}</p>
                  <div className="gacha-card-bottom"><span>スパ創作応援室のお題カード</span><span>NO. 0{((gachaPrompt.title.length + gachaPrompt.detail.length) % 9) + 1}</span></div>
                </div>
                <div className="gacha-type-select" role="group" aria-label="お題の種類">
                  {([
                    ["all", "おまかせ"],
                    ["illustration", "イラスト"],
                    ["novel", "小説"],
                  ] as const).map(([kind, label]) => (
                    <button key={kind} className={promptKind === kind ? "selected" : ""} onClick={() => setPromptKind(kind)} aria-pressed={promptKind === kind}>{label}</button>
                  ))}
                </div>
                <button className="button button-primary gacha-button" onClick={drawGacha}><Icon name="refresh" size={17} /> もう一度ひく</button>
                <button className="text-button gacha-copy" onClick={() => copyPrompt(gachaPrompt)}><Icon name="copy" size={15} /> {copyFeedback === "copied" ? "コピーしました" : copyFeedback === "error" ? "コピーできません" : "お題をコピー"}</button>
              </div>
              <div className="gacha-footnote"><Icon name="sun" size={16} /><span>気に入ったお題は、自由にアレンジして使ってください。随時お題募集中です。</span></div>
            </section>
          )}

          {screen === "community" && (
            <Community
              displayName={displayName}
              isAdmin={user?.app_metadata.role === "admin"}
              onUseIdea={(plot) => {
                setDraft((current) => current ? `${current}\n\n${plot}\n\n` : `${plot}\n\n`);
                setScreen("novel");
              }}
            />
          )}

          {screen === "profile" && guestMode && (
            <section className="practice-page profile-page">
              <div className="page-heading">
                <p className="eyebrow">SAVE YOUR WORK</p>
                <h1>作品を<span>保存する</span></h1>
                <p>アカウントを作成すると、下書きをオンラインに保存して別の端末からも続けられます。</p>
              </div>
              <div className="profile-card guest-account-card">
                {supabase ? (
                  <div className="profile-actions">
                    <button className="button button-primary" type="button" onClick={() => openAuth("sign_up")}>アカウントを作成</button>
                    <button className="button button-outline" type="button" onClick={() => openAuth("sign_in")}>登録済みの方はログイン</button>
                  </div>
                ) : (
                  <p className="field-note">現在、アカウント登録とオンライン保存は利用できません。</p>
                )}
              </div>
            </section>
          )}

          {screen === "profile" && user && (
            <section className="practice-page profile-page">
              <div className="page-heading">
                <p className="eyebrow">YOUR ACCOUNT</p>
                <h1>アカウント<span>設定</span></h1>
                <p>プロフィールを管理し、いつでもログアウトできます。</p>
              </div>
              <form className="profile-card" onSubmit={saveProfile}>
                <label>
                  表示名
                  <input value={profileNameInput} onChange={(event) => setProfileNameInput(event.target.value)} maxLength={80} required disabled={accountDataUserId !== user.id || isSavingProfile} />
                </label>
                <label>
                  メールアドレス
                  <input type="email" value={user.email ?? ""} readOnly />
                  <span className="field-note">メールアドレスはログインに使用し、Supabase Authで管理されます。</span>
                </label>
                <div className="profile-actions">
                  <button className="button button-primary" type="submit" disabled={accountDataUserId !== user.id || isSavingProfile}>
                    {isSavingProfile ? "保存中…" : "プロフィールを保存"}
                  </button>
                  <button className="button button-outline" type="button" onClick={() => void signOut()}>ログアウト</button>
                </div>
                {accountDataUserId !== user.id && !accountError && <p className="field-note" role="status">アカウント情報を読み込んでいます…</p>}
              </form>
            </section>
          )}
        </div>

        <footer className="page-footer"><span>© 未熟蜜柑</span><span>自分のペースでスパ創作が楽しめますように！</span></footer>
      </main>
    </div>
  );
}

export default App;
