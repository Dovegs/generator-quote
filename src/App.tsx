import { useEffect, useMemo, useState } from "react";
import "./App.css";

/* Универсальный тип — допускаем вариативность структуры в content.json */
type ContentItem = {
  id?: string;
  text?: any; // {en,ru} или string
  author?: any; // string или {en,ru}
  bio?: any; // string или {en,ru}
  tags?: string[]; // ключи
  tags_labels?: { en?: string[]; ru?: string[] };
  image?: string | null;
  link?: string; // ссылка на вики/страницу автора (опционально)
};

type Lang = "en" | "ru";

/* ---- Helpers: надёжно получить имя и био на нужном языке ---- */
function safeGetLangField(obj: any, lang: Lang): string {
  if (!obj) return "";
  if (typeof obj === "string") return obj;
  if (typeof obj === "object") {
    if (typeof obj[lang] === "string" && obj[lang].trim()) return obj[lang].trim();
    if (typeof obj["ru"] === "string" && obj["ru"].trim()) return obj["ru"].trim();
    if (typeof obj["en"] === "string" && obj["en"].trim()) return obj["en"].trim();
  }
  return "";
}

function getAuthorName(item: ContentItem, lang: Lang): string {
  // 1) author field
  const author = item?.author;
  const fromAuthor = safeGetLangField(author, lang);
  if (fromAuthor) return fromAuthor;

  // 2) top-level fields
  const topRu = (item as any).author_ru || (item as any).name_ru;
  const topEn = (item as any).author_en || (item as any).name;
  if (lang === "ru" && typeof topRu === "string" && topRu.trim()) return topRu.trim();
  if (typeof topEn === "string" && topEn.trim()) return topEn.trim();

  return "";
}

function getBioText(item: ContentItem, lang: Lang): string {
  const bioCandidate = item?.bio;
  const bio = safeGetLangField(bioCandidate, lang);
  if (bio) return bio;

  // top-level fields
  const topRu = (item as any).bio_ru;
  const topEn = (item as any).bio_en;
  if (lang === "ru" && typeof topRu === "string" && topRu.trim()) return topRu.trim();
  if (typeof topEn === "string" && topEn.trim()) return topEn.trim();

  return "";
}

/* ---- App ---- */
export default function App() {
  const [content, setContent] = useState<ContentItem[]>([]);
  const [lang, setLang] = useState<Lang>(() => {
    try {
      return localStorage.getItem("app-lang") === "ru" ? "ru" : "en";
    } catch {
      return "en";
    }
  });
  const [theme, setTheme] = useState<"light" | "dark">(() => {
    try {
      return (localStorage.getItem("app-theme") as "light" | "dark") || "dark";
    } catch {
      return "dark";
    }
  });

  const [selectedTag, setSelectedTag] = useState<string>("all");
  const [authorSearch, setAuthorSearch] = useState<string>("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // load content.json
  useEffect(() => {
    setLoading(true);
    fetch("/data/content.json")
      .then((r) => {
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        return r.json();
      })
      .then((data: ContentItem[]) => {
        setContent(Array.isArray(data) ? data : []);
        setLoading(false);
      })
      .catch((err) => {
        console.error("Ошибка загрузки content.json", err);
        setError("Не удалось загрузить данные");
        setLoading(false);
      });
  }, []);

  // apply theme & lang to body + persist + favicon + title
  useEffect(() => {
    try {
      document.body.classList.remove("light", "dark");
      document.body.classList.add(theme === "light" ? "light" : "dark");
      localStorage.setItem("app-theme", theme);
    } catch {}

    try {
      localStorage.setItem("app-lang", lang);
    } catch {}

    document.title = lang === "ru" ? "Генератор цитат" : "Quote Generator";

    const iconHref = lang === "ru" ? "/favicon-ru.png" : "/favicon.png";
    const existing = document.querySelector("link[rel~='icon']") as HTMLLinkElement | null;
    if (existing) {
      existing.href = iconHref;
    } else {
      const link = document.createElement("link");
      link.rel = "icon";
      link.href = iconHref;
      document.head.appendChild(link);
    }
  }, [lang, theme]);

  // build tags map: key -> {en, ru}
  const tagsMap = useMemo(() => {
    const map = new Map<string, { en: string; ru: string }>();
    for (const it of content) {
      const keys = Array.isArray(it.tags) ? it.tags : [];
      const labelsEn = it.tags_labels?.en ?? [];
      const labelsRu = it.tags_labels?.ru ?? [];
      for (let i = 0; i < keys.length; i++) {
        const k = keys[i];
        const en = labelsEn[i] ?? k;
        const ru = labelsRu[i] ?? en;
        if (!map.has(k)) map.set(k, { en, ru });
      }
    }
    return map;
  }, [content]);

  // filter by tag + author search (search in both en and ru)
  const filtered = useMemo(() => {
    const s = authorSearch.trim().toLowerCase();
    return content.filter((it) => {
      if (selectedTag !== "all" && (!Array.isArray(it.tags) || !it.tags.includes(selectedTag))) return false;
      if (!s) return true;
      const nameEn = safeGetLangField(it.author, "en").toLowerCase();
      const nameRu = safeGetLangField(it.author, "ru").toLowerCase();
      const topEn = ((it as any).author_en ?? "").toLowerCase();
      const topRu = ((it as any).author_ru ?? "").toLowerCase();
      return nameEn.includes(s) || nameRu.includes(s) || topEn.includes(s) || topRu.includes(s);
    });
  }, [content, selectedTag, authorSearch]);

  // current index
  const [idx, setIdx] = useState<number | null>(null);
  useEffect(() => {
    if (filtered.length === 0) {
      setIdx(null);
      return;
    }
    if (idx === null || idx >= filtered.length) {
      setIdx(Math.floor(Math.random() * filtered.length));
    }
  }, [filtered, idx]);

  const nextQuote = () => {
    if (filtered.length === 0) return;
    setIdx((prev) => {
      if (prev === null) return 0;
      let next = Math.floor(Math.random() * filtered.length);
      if (filtered.length > 1 && next === prev) next = (next + 1) % filtered.length;
      return next;
    });
  };

  const current = idx !== null ? filtered[idx] : null;
  const imageSrc = (img?: string | null) => (img ? `/images/authors/${img}` : "/images/authors/fallback.jpg");

  return (
    <div className="app">
      <header className="header">
        <h1 className="title">{lang === "ru" ? "Генератор цитат" : "Quote Generator"}</h1>

        <div className="controls-row">
          <div className="left-controls">
            <select
              className="select-tag"
              value={selectedTag}
              onChange={(e) => setSelectedTag(e.target.value)}
            >
              <option value="all">{lang === "ru" ? "Все теги" : "All tags"}</option>
              {Array.from(tagsMap.keys()).map((k) => (
                <option key={k} value={k}>
                  {tagsMap.get(k)?.[lang] ?? k}
                </option>
              ))}
            </select>

            <input
              className="search"
              placeholder={lang === "ru" ? "Поиск по автору" : "Search by author"}
              value={authorSearch}
              onChange={(e) => setAuthorSearch(e.target.value)}
            />
          </div>

          <div className="right-controls">
            <button
              className="lang-btn"
              onClick={() => setLang((l) => (l === "en" ? "ru" : "en"))}
              title={lang === "ru" ? "Переключить на английский" : "Switch to Russian"}
            >
              {lang === "ru" ? "EN" : "RU"}
            </button>

            <button
              className="theme-btn"
              onClick={() => setTheme((t) => (t === "light" ? "dark" : "light"))}
              title={theme === "light" ? "Темная тема" : "Светлая тема"}
            >
              {theme === "light" ? "🌙" : "☀️"}
            </button>

            <button className="next-btn" onClick={nextQuote}>
              {lang === "ru" ? "Ещё цитата" : "New quote"}
            </button>
          </div>
        </div>
      </header>

      <main className="main">
        {loading && <div className="loading">{lang === "ru" ? "Загрузка..." : "Loading..."}</div>}
        {error && <div className="error">{error}</div>}

        {!loading && !error && current && (
          <article className="card">
            <div className="image-area">
              <img
                className="author-image"
                src={imageSrc(current.image)}
                alt={getAuthorName(current, lang) || getAuthorName(current, "en")}
                onError={(e) => {
                  (e.target as HTMLImageElement).src = "/images/authors/fallback.jpg";
                }}
              />

              {/* Hover / overlay with bio (desktop) and always visible on mobile via CSS media queries */}
              <div className="image-hover" role="dialog" aria-label="Author bio">
                <div className="hover-inner">
                  <h3 className="hover-author">{getAuthorName(current, lang) || getAuthorName(current, "en")}</h3>
                  {current.link && (
                    <div className="hover-link">
                      <a href={current.link} target="_blank" rel="noreferrer">
                        {lang === "ru" ? "Страница автора" : "Author page"}
                      </a>
                    </div>
                  )}
                  <p className="hover-desc">
                    {getBioText(current, lang) || (lang === "ru" ? "Биография отсутствует" : "No bio available")}
                  </p>
                </div>
              </div>
            </div>

            <div className="quote-area">
              <blockquote className="quote">
                “{(current.text && (current.text[lang] ?? current.text.en)) ?? ""}”
              </blockquote>

              <div className="meta-row">
                <span className="author-name">— {getAuthorName(current, lang) || getAuthorName(current, "en")}</span>

                <div className="tags-row">
                  {((current.tags_labels && (current.tags_labels[lang] ?? current.tags_labels.en)) ?? current.tags ?? []).map((tLabel: string, i: number) => {
                    const key = (current.tags && current.tags[i]) ?? tLabel;
                    return (
                      <button
                        key={key}
                        className="tag"
                        onClick={() => setSelectedTag(key)}
                        title={tLabel}
                      >
                        {tLabel}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </article>
        )}

        {!loading && !error && !current && <div className="empty">{lang === "ru" ? "Нет цитат по фильтру" : "No quotes for current filter"}</div>}
      </main>

      <footer className="footer">
        <div>© {new Date().getFullYear()} — {lang === "ru" ? "Кравин В.А." : "Kravin V.A."}</div>
      </footer>
    </div>
  );
}