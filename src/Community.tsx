import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import { supabase } from "./lib/supabase";
import "./community.css";

type Idea = {
  id: string;
  title: string;
  plot: string;
  tags: string[];
  display_name: string;
  created_at: string;
};

type MonthlyPrompt = {
  id: string;
  month: string;
  text: string;
};

type Story = {
  id: string;
  prompt_id: string;
  title: string;
  story: string;
  display_name: string;
  created_at: string;
};

type PrivateStory = Story & { is_public: false };

type Pose = {
  id: string;
  title: string;
  category: string;
  image_url: string;
  created_at: string;
};

type CommunityProps = {
  displayName: string;
  isAdmin: boolean;
  onUseIdea: (plot: string) => void;
};

type Section = "ideas" | "monthly" | "poses";
type AuthorMode = "anonymous" | "name";

const ideaStorageKey = "spa-site-community-ideas";
const storyStorageKey = "spa-site-private-stories";
const poseStorageKey = "spa-site-local-poses";

function readLocal<T>(key: string): T[] {
  try {
    const stored = window.localStorage.getItem(key);
    return stored ? (JSON.parse(stored) as T[]) : [];
  } catch (error) {
    console.error("保存データを読み込めませんでした。", error);
    return [];
  }
}

function writeLocal<T>(key: string, value: T): boolean {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch (error) {
    console.error("この端末に保存できませんでした。", error);
    return false;
  }
}

function createFallbackPrompt(): MonthlyPrompt {
  const date = new Date();
  const year = date.getFullYear();
  const monthNumber = date.getMonth() + 1;
  return {
    id: `${year}-${String(monthNumber).padStart(2, "0")}`,
    month: `${year}年${monthNumber}月`,
    text: "雨上がりの駅前で、誰もが一度だけ見たことのない未来を思い出す。",
  };
}

function authorName(mode: AuthorMode, name: string, fallback: string): string {
  return mode === "anonymous" ? "匿名" : name.trim() || fallback || "名無し";
}

export default function Community({ displayName, isAdmin, onUseIdea }: CommunityProps) {
  const [section, setSection] = useState<Section>("ideas");
  const [ideas, setIdeas] = useState<Idea[]>(() => readLocal<Idea>(ideaStorageKey));
  const [stories, setStories] = useState<Story[]>([]);
  const [privateStories, setPrivateStories] = useState<PrivateStory[]>(
    () => readLocal<PrivateStory>(storyStorageKey).filter((story) => !story.is_public),
  );
  const [poses, setPoses] = useState<Pose[]>(() => readLocal<Pose>(poseStorageKey));
  const [monthlyPrompt, setMonthlyPrompt] = useState(createFallbackPrompt);
  const [drawnIdea, setDrawnIdea] = useState<Idea | null>(null);
  const [backendNotice, setBackendNotice] = useState("");

  const [ideaTitle, setIdeaTitle] = useState("");
  const [ideaPlot, setIdeaPlot] = useState("");
  const [ideaTags, setIdeaTags] = useState("");
  const [ideaAuthorMode, setIdeaAuthorMode] = useState<AuthorMode>("anonymous");
  const [ideaName, setIdeaName] = useState(displayName);
  const [ideaNotice, setIdeaNotice] = useState("");

  const [storyTitle, setStoryTitle] = useState("");
  const [storyText, setStoryText] = useState("");
  const [storyAuthorMode, setStoryAuthorMode] = useState<AuthorMode>("anonymous");
  const [storyName, setStoryName] = useState(displayName);
  const [allowPublic, setAllowPublic] = useState(false);
  const [storyNotice, setStoryNotice] = useState("");

  const [poseTitle, setPoseTitle] = useState("");
  const [poseCategory, setPoseCategory] = useState("立ち");
  const [poseFile, setPoseFile] = useState<File | null>(null);
  const [poseNotice, setPoseNotice] = useState("");

  function savePrivateStory(story: Story): boolean {
    const privateStory: PrivateStory = { ...story, is_public: false };
    const next = [privateStory, ...privateStories];
    if (!writeLocal(storyStorageKey, next)) return false;
    setPrivateStories(next);
    return true;
  }

  useEffect(() => {
    if (!supabase) return;
    let active = true;

    void Promise.all([
      supabase.from("creative_ideas").select("*").order("created_at", { ascending: false }),
      supabase.from("monthly_prompts").select("id, month, text").eq("is_active", true).order("created_at", { ascending: false }).limit(1).maybeSingle(),
      supabase.from("monthly_stories").select("*").eq("is_public", true).order("created_at", { ascending: false }),
      supabase.from("pose_images").select("*").order("created_at", { ascending: false }),
    ]).then(([ideaResult, promptResult, storyResult, poseResult]) => {
      if (!active) return;
      const failures = [ideaResult.error, promptResult.error, storyResult.error, poseResult.error].filter(Boolean);
      if (failures.length > 0) {
        console.error("共有コンテンツを読み込めませんでした。", failures);
        setBackendNotice("共有データベースの設定が未完了のため、一部の内容を読み込めません。ローカル保存の内容はこの端末でのみ見られます。");
      }
      if (!ideaResult.error && ideaResult.data) setIdeas(ideaResult.data as Idea[]);
      if (!promptResult.error && promptResult.data) setMonthlyPrompt(promptResult.data as MonthlyPrompt);
      if (!storyResult.error && storyResult.data) setStories(storyResult.data as Story[]);
      if (!poseResult.error && poseResult.data) setPoses(poseResult.data as Pose[]);
    }).catch((error: unknown) => {
      console.error("共有コンテンツを読み込めませんでした。", error);
      if (active) setBackendNotice("共有データを読み込めませんでした。時間をおいて再読み込みしてください。");
    });

    return () => {
      active = false;
    };
  }, []);

  async function submitIdea(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const plot = ideaPlot.trim();
    if (!plot || plot.length > 1000) {
      setIdeaNotice("プロットは1〜1000文字で入力してください。");
      return;
    }

    const tags = [...new Set(ideaTags.split(/[,、\s]+/).map((tag) => tag.trim().replace(/^#/, "")).filter(Boolean))].slice(0, 8);
    const idea: Idea = {
      id: crypto.randomUUID(),
      title: ideaTitle.trim() || "無題のネタ",
      plot,
      tags,
      display_name: authorName(ideaAuthorMode, ideaName, displayName),
      created_at: new Date().toISOString(),
    };

    if (supabase) {
      const { error } = await supabase.from("creative_ideas").insert(idea);
      if (error) {
        console.error("ネタを共有保存できませんでした。", error);
        const local = [idea, ...ideas];
        setIdeas(local);
        if (!writeLocal(ideaStorageKey, local)) {
          setIdeaNotice("共有保存と端末への保存に失敗しました。内容をコピーしてから再試行してください。");
          return;
        }
        setIdeaNotice("共有保存できなかったため、この端末にだけ保存しました。");
        return;
      }
      setIdeaNotice("ネタをみんなに共有しました。");
    } else {
      const local = [idea, ...ideas];
      if (!writeLocal(ideaStorageKey, local)) {
        setIdeaNotice("端末に保存できませんでした。内容をコピーしてから再試行してください。");
        return;
      }
      setIdeaNotice("この端末に保存しました。他の人とは共有されません。");
    }

    setIdeas((current) => [idea, ...current]);
    setIdeaTitle("");
    setIdeaPlot("");
    setIdeaTags("");
  }

  async function submitStory(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const storyTextTrimmed = storyText.trim();
    if (!storyTextTrimmed) {
      setStoryNotice("短編小説を入力してください。");
      return;
    }

    const story: Story = {
      id: crypto.randomUUID(),
      prompt_id: monthlyPrompt.id,
      title: storyTitle.trim() || "無題",
      story: storyTextTrimmed,
      display_name: authorName(storyAuthorMode, storyName, displayName),
      created_at: new Date().toISOString(),
    };

    if (allowPublic && supabase) {
      const { error } = await supabase.from("monthly_stories").insert({ ...story, is_public: true });
      if (error) {
        console.error("短編を公開できませんでした。", error);
        if (!savePrivateStory(story)) {
          setStoryNotice("公開にも端末保存にも失敗しました。原稿をコピーしてから再試行してください。");
          return;
        }
        setStoryNotice("公開に失敗したため、原稿をこの端末に非公開で保存しました。");
        return;
      }
      setStories((current) => [story, ...current]);
      setStoryNotice("短編を公開しました。");
    } else if (allowPublic) {
      if (!savePrivateStory(story)) {
        setStoryNotice("共有設定がなく、端末への保存にも失敗しました。原稿をコピーしてください。");
        return;
      }
      setStoryNotice("共有設定がないため公開されていません。原稿はこの端末に非公開で保存しました。");
    } else {
      if (!savePrivateStory(story)) {
        setStoryNotice("端末に保存できませんでした。原稿をコピーしてから再試行してください。");
        return;
      }
      setStoryNotice("公開せず、この端末に非公開で保存しました。");
    }

    setStoryTitle("");
    setStoryText("");
    setAllowPublic(false);
  }

  async function submitPose(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!isAdmin || !supabase) {
      setPoseNotice("ポーズ画像の登録はサイト管理者のみ利用できます。");
      return;
    }
    if (!poseFile || !poseFile.type.startsWith("image/")) {
      setPoseNotice("画像ファイルを選択してください。");
      return;
    }
    if (poseFile.size > 10 * 1024 * 1024) {
      setPoseNotice("画像は10MB以下にしてください。");
      return;
    }

    const id = crypto.randomUUID();
    const extension = poseFile.name.split(".").pop()?.toLowerCase() || "png";
    const path = `${id}.${extension}`;
    const { error: uploadError } = await supabase.storage.from("pose-images").upload(path, poseFile, {
      cacheControl: "3600",
      upsert: false,
    });
    if (uploadError) {
      console.error("ポーズ画像をアップロードできませんでした。", uploadError);
      setPoseNotice(`画像を登録できませんでした: ${uploadError.message}`);
      return;
    }

    const imageUrl = supabase.storage.from("pose-images").getPublicUrl(path).data.publicUrl;
    const pose: Pose = {
      id,
      title: poseTitle.trim() || "無題のポーズ",
      category: poseCategory,
      image_url: imageUrl,
      created_at: new Date().toISOString(),
    };
    const { error: insertError } = await supabase.from("pose_images").insert(pose);
    if (insertError) {
      console.error("ポーズ情報を保存できませんでした。", insertError);
      setPoseNotice(`画像情報を登録できませんでした: ${insertError.message}`);
      return;
    }
    setPoses((current) => [pose, ...current]);
    setPoseTitle("");
    setPoseCategory("立ち");
    setPoseFile(null);
    setPoseNotice("ポーズ画像を登録しました。");
  }

  function drawIdea() {
    if (ideas.length === 0) {
      setIdeaNotice("まだ共有ネタがありません。最初のネタを投稿してください。");
      return;
    }
    setDrawnIdea(ideas[Math.floor(Math.random() * ideas.length)]);
    setIdeaNotice("");
  }

  const currentMonthlyStories = stories.filter((story) => story.prompt_id === monthlyPrompt.id);

  return (
    <section className="community-page">
      <header className="community-header">
        <p className="eyebrow"><span className="eyebrow-line" /> IDEAS & STORIES</p>
        <h1>創作ひろば</h1>
        <p>みんなのアイデアから、次の表現を見つけましょう。</p>
      </header>

      <nav className="community-tabs" aria-label="創作ひろばの機能">
        {([
          ["ideas", "ネタガチャ"],
          ["monthly", "今月のお題"],
          ["poses", "ポーズ集"],
        ] as const).map(([id, label]) => (
          <button key={id} type="button" className={section === id ? "selected" : ""} onClick={() => setSection(id)} aria-pressed={section === id}>
            {label}
          </button>
        ))}
      </nav>

      {backendNotice && <p className="community-message" role="status">{backendNotice}</p>}

      {section === "ideas" && (
        <div className="community-columns">
          <div className="community-panel">
            <p className="eyebrow">IDEA GACHA</p>
            <h2>創作の種をひく</h2>
            <p>投稿されたネタから、ランダムにひとつ表示します。</p>
            <button type="button" className="button button-primary" onClick={drawIdea}>ネタをガチャる</button>
            {drawnIdea && (
              <article className="community-result">
                <div className="community-meta"><span>{drawnIdea.display_name}</span><span>{new Date(drawnIdea.created_at).toLocaleDateString("ja-JP")}</span></div>
                <h3>{drawnIdea.title}</h3>
                <p>{drawnIdea.plot}</p>
                <div className="community-tags">{drawnIdea.tags.map((tag) => <span key={tag}>#{tag}</span>)}</div>
                <button type="button" className="text-button" onClick={() => onUseIdea(drawnIdea.plot)}>このネタで小説を書く →</button>
              </article>
            )}
          </div>

          <form className="community-panel community-form" onSubmit={(event) => void submitIdea(event)}>
            <p className="eyebrow">SHARE AN IDEA</p>
            <h2>ネタを投稿する</h2>
            <label>タイトル（任意）<input value={ideaTitle} maxLength={80} onChange={(event) => setIdeaTitle(event.target.value)} /></label>
            <fieldset className="community-author">
              <legend>投稿者名</legend>
              <label><input type="radio" name="idea-author" checked={ideaAuthorMode === "anonymous"} onChange={() => setIdeaAuthorMode("anonymous")} />匿名</label>
              <label><input type="radio" name="idea-author" checked={ideaAuthorMode === "name"} onChange={() => setIdeaAuthorMode("name")} />名前を表示</label>
            </fieldset>
            {ideaAuthorMode === "name" && <label>表示名<input value={ideaName} maxLength={80} required onChange={(event) => setIdeaName(event.target.value)} placeholder="ペンネーム" /></label>}
            <label>プロット<textarea value={ideaPlot} maxLength={1000} rows={6} onChange={(event) => setIdeaPlot(event.target.value)} required placeholder="漫画や小説で使える設定、人物、展開のきっかけなど" /><span className="community-counter">{ideaPlot.length} / 1000</span></label>
            <label>タグ（最大8個）<input value={ideaTags} onChange={(event) => setIdeaTags(event.target.value)} placeholder="ファンタジー、短編、恋愛" /></label>
            {ideaNotice && <p className="community-message" role="status">{ideaNotice}</p>}
            <button className="button button-primary" type="submit">ネタを投稿</button>
          </form>
        </div>
      )}

      {section === "monthly" && (
        <>
          <section className="community-panel monthly-prompt-panel">
            <p className="eyebrow">MONTHLY PROMPT · {monthlyPrompt.month}</p>
            <h2>今月のお題</h2>
            <blockquote>{monthlyPrompt.text}</blockquote>
            <p>この一文をもとに短編小説を書いて、同じお題から生まれるさまざまな表現を楽しみましょう。</p>
            <p>お題の更新は管理者がSupabaseの `monthly_prompts` テーブルで行います。</p>
          </section>
          <div className="community-columns">
            <form className="community-panel community-form" onSubmit={(event) => void submitStory(event)}>
              <p className="eyebrow">WRITE A SHORT STORY</p>
              <h2>短編を投稿する</h2>
              <label>タイトル（任意）<input value={storyTitle} maxLength={80} onChange={(event) => setStoryTitle(event.target.value)} /></label>
              <fieldset className="community-author">
                <legend>投稿者名</legend>
                <label><input type="radio" name="story-author" checked={storyAuthorMode === "anonymous"} onChange={() => setStoryAuthorMode("anonymous")} />匿名</label>
                <label><input type="radio" name="story-author" checked={storyAuthorMode === "name"} onChange={() => setStoryAuthorMode("name")} />名前を表示</label>
              </fieldset>
              {storyAuthorMode === "name" && <label>表示名<input value={storyName} maxLength={80} required onChange={(event) => setStoryName(event.target.value)} placeholder="ペンネーム" /></label>}
              <label>短編小説<textarea value={storyText} rows={10} maxLength={50000} onChange={(event) => setStoryText(event.target.value)} required placeholder="今月のお題から広がる物語を書いてください" /><span className="community-counter">{storyText.length} 文字</span></label>
              <label className="community-consent"><input type="checkbox" checked={allowPublic} onChange={(event) => setAllowPublic(event.target.checked)} />この作品を他の人にも公開することを許可します</label>
              {storyNotice && <p className="community-message" role="status">{storyNotice}</p>}
              <button className="button button-primary" type="submit">作品を保存する</button>
              {privateStories.length > 0 && (
                <div className="private-story-list">
                  <p className="eyebrow">PRIVATE DRAFTS · THIS DEVICE</p>
                  {privateStories.map((privateStory) => (
                    <button
                      type="button"
                      key={privateStory.id}
                      onClick={() => {
                        setStoryTitle(privateStory.title);
                        setStoryText(privateStory.story);
                        setStoryAuthorMode(privateStory.display_name === "匿名" ? "anonymous" : "name");
                        setStoryName(privateStory.display_name === "匿名" ? displayName : privateStory.display_name);
                        setAllowPublic(false);
                      }}
                    >
                      {privateStory.title} <span>編集</span>
                    </button>
                  ))}
                </div>
              )}
            </form>
            <section className="community-panel">
              <p className="eyebrow">PUBLIC STORIES</p>
              <h2>みんなの表現</h2>
              {currentMonthlyStories.length === 0 ? <p>今月のお題の公開作品はまだありません。</p> : currentMonthlyStories.map((story) => (
                <article className="community-story" key={story.id}>
                  <div className="community-meta"><span>{story.display_name}</span><span>{new Date(story.created_at).toLocaleDateString("ja-JP")}</span></div>
                  <h3>{story.title}</h3>
                  <p>{story.story}</p>
                </article>
              ))}
            </section>
          </div>
        </>
      )}

      {section === "poses" && (
        <>
          <section className="community-panel pose-intro">
            <p className="eyebrow">POSE REFERENCE</p>
            <h2>トレースできるポーズ集</h2>
            <p>掲載画像はすべてサイト運営者の著作物です。トレースして練習にご利用いただけます。</p>
            <p className="community-license">著作権は運営者に帰属します。画像をトレースして練習にご利用いただけます。</p>
            {!isAdmin && <p>画像の追加はサイト管理者アカウントでログインすると行えます。</p>}
          </section>
          {isAdmin && (
            <form className="community-panel community-form pose-upload" onSubmit={(event) => void submitPose(event)}>
              <p className="eyebrow">ADMIN · ADD REFERENCE</p>
              <h2>ポーズ画像を登録</h2>
              <label>タイトル<input value={poseTitle} maxLength={80} onChange={(event) => setPoseTitle(event.target.value)} /></label>
              <label>カテゴリー<select value={poseCategory} onChange={(event) => setPoseCategory(event.target.value)}><option>立ち</option><option>座り</option><option>走り</option><option>ジャンプ</option><option>表情</option><option>手・腕</option><option>その他</option></select></label>
              <label>画像（10MB以下）<input type="file" accept="image/png,image/jpeg,image/webp,image/gif" onChange={(event) => setPoseFile(event.target.files?.[0] ?? null)} /></label>
              {poseNotice && <p className="community-message" role="status">{poseNotice}</p>}
              <button className="button button-primary" type="submit">画像を公開</button>
            </form>
          )}
          {poses.length === 0 ? <div className="community-panel"><p>ポーズ画像はまだ登録されていません。</p></div> : (
            <div className="pose-grid">
              {poses.map((pose) => (
                <article className="pose-card" key={pose.id}>
                  <a href={pose.image_url} target="_blank" rel="noreferrer"><img src={pose.image_url} alt={`${pose.title}（運営者の著作物・トレース可）`} loading="lazy" /></a>
                  <div><h3>{pose.title}</h3><span>{pose.category}</span><a href={pose.image_url} target="_blank" rel="noreferrer">画像を開く</a></div>
                </article>
              ))}
            </div>
          )}
        </>
      )}
    </section>
  );
}
