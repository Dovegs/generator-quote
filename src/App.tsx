import { useEffect, useMemo, useState, useRef } from "react";
import "./App.css";

/* Типы */
type Lang = "en" | "ru";

type ContentItem = {
  id?: string;
  text?: { en?: string; ru?: string } | string;
  author?: { en?: string; ru?: string } | string;
  bio?: { en?: string; ru?: string } | string;
  tags?: string[];
  tags_labels?: { en?: string[]; ru?: string[] };
  image?: string | null;
  imageData?: string | null;
  link?: string;
};

/* ADMIN PASSWORD */
const ADMIN_PASS = (import.meta as any).env?.VITE_ADMIN_PASS ?? "admin123";

/* Генератор ID */
const id = () => Math.random().toString(36).slice(2, 9);

/* Хелпер для получения полей по языку */
function safeGetLangField(obj: any, lang: Lang) {
  if (!obj) return "";
  if (typeof obj === "string") return obj;
  if (typeof obj === "object") {
    if (obj[lang]) return obj[lang];
    if (obj["en"]) return obj["en"];
    if (obj["ru"]) return obj["ru"];
  }
  return "";
}

export default function App() {
  const [content, setContent] = useState<ContentItem[]>([]);
  const [lang, setLang] = useState<Lang>(() => 
    (localStorage.getItem("app-lang") as Lang) || "en"
  );
  const [theme, setTheme] = useState<"light" | "dark">(() => 
    (localStorage.getItem("app-theme") as "light" | "dark") || "dark"
  );
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  
  /* Навигация по цитатам */
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isAnimating, setIsAnimating] = useState(false);
  
  /* Admin state */
  const [isAdminOpen, setIsAdminOpen] = useState(false);
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [adminPassword, setAdminPassword] = useState("");
  const [editing, setEditing] = useState<ContentItem | null>(null);
  const [filterQ, setFilterQ] = useState("");

  const audioRef = useRef<HTMLAudioElement | null>(null);

  /* Загрузка контента */
  useEffect(() => {
    setLoading(true);
    fetch("/data/content.json")
      .then((r) => {
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        return r.json();
      })
      .then((data) => {
        const contentArray = Array.isArray(data) ? data : [];
        setContent(contentArray);
        if (contentArray.length > 0) {
          setCurrentIndex(Math.floor(Math.random() * contentArray.length));
        }
        setLoading(false);
      })
      .catch((e) => {
        console.error(e);
        setError("Failed to load content");
        setLoading(false);
      });
  }, []);

  /* Сохранение темы/языка */
  useEffect(() => {
    document.documentElement.setAttribute("data-theme", theme);
    localStorage.setItem("app-theme", theme);
  }, [theme]);

  useEffect(() => {
    localStorage.setItem("app-lang", lang);
    document.title = lang === "ru" ? "Генератор цитат" : "Quote Generator";
  }, [lang]);

  /* Новая случайная цитата */
  const getRandomQuote = () => {
    if (content.length === 0 || isAnimating) return;
    
    setIsAnimating(true);
    if (audioRef.current) {
      audioRef.current.currentTime = 0;
      audioRef.current.play().catch(e => console.log("Audio error:", e));
    }
    
    setTimeout(() => {
      setCurrentIndex((prev) => {
        if (content.length <= 1) return prev;
        let newIndex;
        do {
          newIndex = Math.floor(Math.random() * content.length);
        } while (newIndex === prev && content.length > 1);
        return newIndex;
      });
      setIsAnimating(false);
    }, 400);
  };

  /* Admin функции */
  const openAdmin = () => setIsAdminOpen(true);
  const closeAdmin = () => {
    setIsAdminOpen(false);
    setIsAuthenticated(false);
    setAdminPassword("");
    setEditing(null);
  };

  const tryLogin = () => {
    if (adminPassword === ADMIN_PASS) {
      setIsAuthenticated(true);
      setAdminPassword("");
    } else {
      alert(lang === "ru" ? "Неверный пароль" : "Incorrect password");
    }
  };

  const addEmptyQuote = () => {
    const newQ: ContentItem = {
      id: id(),
      text: { en: "New quote text", ru: "Новый текст цитаты" },
      author: { en: "Author", ru: "Автор" },
      bio: { en: "Author biography", ru: "Биография автора" },
      tags: [],
      image: null,
      imageData: null,
    };
    setContent((s) => [newQ, ...s]);
    setEditing(newQ);
  };

  const saveEditing = (item: ContentItem) => {
    setContent((s) => {
      const exists = s.find((x) => x.id === item.id);
      if (exists) {
        return s.map((x) => (x.id === item.id ? item : x));
      }
      return [item, ...s];
    });
    setEditing(null);
  };

  const removeQuote = (qid?: string) => {
    if (!qid) return;
    if (!confirm(lang === "ru" ? "Удалить цитату?" : "Delete quote?")) return;
    setContent((s) => s.filter((x) => x.id !== qid));
    setEditing(null);
    // Если удаляем текущую цитату, переходим к случайной
    if (content[currentIndex]?.id === qid) {
      getRandomQuote();
    }
  };

  const importJson = (file: File) => {
    const r = new FileReader();
    r.onload = () => {
      try {
        const parsed = JSON.parse(String(r.result));
        if (Array.isArray(parsed)) {
          setContent(parsed);
          alert(lang === "ru" ? "Импорт выполнен" : "Import successful");
          setCurrentIndex(0);
        } else {
          alert(lang === "ru" ? "Формат не массив" : "Invalid format: not an array");
        }
      } catch (e) {
        alert(lang === "ru" ? "Ошибка парсинга JSON" : "JSON parsing error");
      }
    };
    r.readAsText(file, "utf-8");
  };

  const exportJson = () => {
    const blob = new Blob([JSON.stringify(content, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `content.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const resetToInitial = () => {
    if (confirm(lang === "ru" 
      ? "Сбросить базу данных к начальному состоянию из файла? Все текущие данные будут потеряны."
      : "Reset database to initial state from file? All current data will be lost."
    )) {
      fetch("/data/content.initial.json")
        .then((r) => {
          if (!r.ok) throw new Error(`HTTP ${r.status}`);
          return r.json();
        })
        .then((data) => {
          const contentArray = Array.isArray(data) ? data : [];
          setContent(contentArray);
          if (contentArray.length > 0) {
            setCurrentIndex(0);
          }
          alert(lang === "ru" ? "База данных сброшена из файла" : "Database reset from file");
        })
        .catch((e) => {
          console.error(e);
          alert(lang === "ru" 
            ? "Ошибка загрузки файла content.initial.json" 
            : "Error loading content.initial.json file"
          );
        });
    }
  };

  const saveContent = () => {
    exportJson();
    alert(lang === "ru" 
      ? "Файл content.json скачан. Замените им текущий файл в папке /public/data/"
      : "File content.json downloaded. Replace the current file in /public/data/ folder."
    );
  };

  const adminFiltered = useMemo(() => {
    const q = filterQ.trim().toLowerCase();
    if (!q) return content;
    return content.filter((it) => {
      const t = (safeGetLangField(it.text, lang) ?? "").toLowerCase();
      const a = (safeGetLangField(it.author, lang) ?? "").toLowerCase();
      const tagsStr = (it.tags ?? []).join(" ").toLowerCase();
      return t.includes(q) || a.includes(q) || tagsStr.includes(q);
    });
  }, [content, filterQ, lang]);

  /* Компонент редактора */
  const AdminEditor = ({ item }: { item: ContentItem }) => {
    const [local, setLocal] = useState<ContentItem>(() => 
      JSON.parse(JSON.stringify(item))
    );

    useEffect(() => {
      setLocal(JSON.parse(JSON.stringify(item)));
    }, [item?.id]);

    const updateText = (lang: Lang, value: string) => {
      const textObj = typeof local.text === "object" ? { ...(local.text as any) } : { en: "", ru: "" };
      textObj[lang] = value;
      setLocal({ ...local, text: textObj });
    };

    const updateAuthor = (lang: Lang, value: string) => {
      const authorObj = typeof local.author === "object" ? { ...(local.author as any) } : { en: "", ru: "" };
      authorObj[lang] = value;
      setLocal({ ...local, author: authorObj });
    };

    const updateBio = (lang: Lang, value: string) => {
      const bioObj = typeof local.bio === "object" ? { ...(local.bio as any) } : { en: "", ru: "" };
      bioObj[lang] = value;
      setLocal({ ...local, bio: bioObj });
    };

    return (
      <div className="admin-editor">
        <h3>{lang === "ru" ? "Редактирование цитаты" : "Edit Quote"}</h3>
        
        <div className="editor-section">
          <h4>{lang === "ru" ? "Текст цитаты" : "Quote Text"}</h4>
          <div className="editor-row">
            <div className="editor-field">
              <label>EN</label>
              <textarea 
                value={safeGetLangField(local.text, "en")}
                onChange={(e) => updateText("en", e.target.value)}
                rows={3}
              />
            </div>
            <div className="editor-field">
              <label>RU</label>
              <textarea 
                value={safeGetLangField(local.text, "ru")}
                onChange={(e) => updateText("ru", e.target.value)}
                rows={3}
              />
            </div>
          </div>
        </div>

        <div className="editor-section">
          <h4>{lang === "ru" ? "Автор" : "Author"}</h4>
          <div className="editor-row">
            <div className="editor-field">
              <label>EN</label>
              <input 
                value={safeGetLangField(local.author, "en")}
                onChange={(e) => updateAuthor("en", e.target.value)}
              />
            </div>
            <div className="editor-field">
              <label>RU</label>
              <input 
                value={safeGetLangField(local.author, "ru")}
                onChange={(e) => updateAuthor("ru", e.target.value)}
              />
            </div>
          </div>
        </div>

        <div className="editor-section">
          <h4>{lang === "ru" ? "Биография" : "Biography"}</h4>
          <div className="editor-row">
            <div className="editor-field">
              <label>EN</label>
              <textarea 
                value={safeGetLangField(local.bio, "en")}
                onChange={(e) => updateBio("en", e.target.value)}
                rows={2}
              />
            </div>
            <div className="editor-field">
              <label>RU</label>
              <textarea 
                value={safeGetLangField(local.bio, "ru")}
                onChange={(e) => updateBio("ru", e.target.value)}
                rows={2}
              />
            </div>
          </div>
        </div>

        <div className="editor-section">
          <h4>{lang === "ru" ? "Изображение" : "Image"}</h4>
          <div className="editor-field">
            <input 
              type="file" 
              accept="image/*"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (!file) return;
                const reader = new FileReader();
                reader.onload = () => {
                  setLocal({ 
                    ...local, 
                    image: file.name, 
                    imageData: String(reader.result) 
                  });
                };
                reader.readAsDataURL(file);
              }}
            />
            {local.imageData && (
              <div className="image-preview">
                <img src={local.imageData} alt="Preview" />
                <button 
                  type="button"
                  onClick={() => setLocal({ ...local, image: null, imageData: null })}
                >
                  {lang === "ru" ? "Удалить" : "Remove"}
                </button>
              </div>
            )}
          </div>
        </div>

        <div className="editor-actions">
          <button 
            className="btn-save"
            onClick={() => {
              saveEditing(local);
              alert(lang === "ru" ? "Изменения сохранены!" : "Changes saved!");
            }}
          >
            {lang === "ru" ? "Сохранить" : "Save"}
          </button>
          <button 
            className="btn-cancel"
            onClick={() => setEditing(null)}
          >
            {lang === "ru" ? "Отмена" : "Cancel"}
          </button>
        </div>
      </div>
    );
  };

  const currentQuote = content[currentIndex];

  return (
    <div className={`app ${theme}`}>
      <audio ref={audioRef} src="/sounds/page-turn.mp3" preload="auto" />
      
      {/* Header */}
      <header className="header">
        <div className="header-content">
          <div className="brand">
            <h1 className="logo">{lang === "ru" ? "Цитатник" : "Quotes"}</h1>
          </div>
          
          <div className="header-controls">
            <button 
              className="icon-btn" 
              onClick={() => setTheme(t => t === "light" ? "dark" : "light")}
              title={theme === "light" ? "Темная тема" : "Светлая тема"}
            >
              {theme === "light" ? "🌙" : "☀️"}
            </button>
            
            <button 
              className="lang-btn"
              onClick={() => setLang(l => l === "en" ? "ru" : "en")}
            >
              {lang === "en" ? "RU" : "EN"}
            </button>
            
            <button className="admin-btn" onClick={openAdmin}>
              {lang === "ru" ? "Управление" : "Admin"}
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="main">
        {loading && (
          <div className="loading">
            {lang === "ru" ? "Загрузка..." : "Loading..."}
          </div>
        )}
        
        {error && (
          <div className="error">
            {error}
            <button onClick={() => window.location.reload()}>
              {lang === "ru" ? "Повторить" : "Retry"}
            </button>
          </div>
        )}
        
        {!loading && !error && content.length > 0 && currentQuote && (
          <div className={`quote-container ${isAnimating ? 'fade-out' : 'fade-in'}`}>
            <div className="quote-card">
              <div className="quote-content">
                <div className="quote-text">
                  "{safeGetLangField(currentQuote.text, lang)}"
                </div>
                
                <div className="quote-author">
                  <div className="author-image">
                    <img 
                      src={
                        currentQuote.imageData || 
                        (currentQuote.image ? `/images/authors/${currentQuote.image}` : "/images/authors/fallback.png")
                      } 
                      alt={safeGetLangField(currentQuote.author, lang)}
                      onError={(e) => {
                        (e.target as HTMLImageElement).src = "/images/authors/fallback.png";
                      }}
                    />
                  </div>
                  <div className="author-info">
                    <div className="author-name">
                      {safeGetLangField(currentQuote.author, lang)}
                    </div>
                    {currentQuote.bio && (
                      <div className="author-bio">
                        {safeGetLangField(currentQuote.bio, lang)}
                      </div>
                    )}
                  </div>
                </div>
              </div>
              
              <div className="quote-footer">
                <div className="quote-counter">
                  {currentIndex + 1} / {content.length}
                </div>
                <button 
                  className="random-btn"
                  onClick={getRandomQuote}
                  disabled={content.length <= 1 || isAnimating}
                >
                  🎲 {lang === "ru" ? "Случайная цитата" : "Random quote"}
                </button>
                <button 
                  className="share-btn"
                  onClick={() => {
                    const text = safeGetLangField(currentQuote.text, lang);
                    const author = safeGetLangField(currentQuote.author, lang);
                    navigator.clipboard.writeText(`"${text}" — ${author}`);
                    alert(lang === "ru" ? "Скопировано!" : "Copied!");
                  }}
                >
                  📋
                </button>
              </div>
            </div>
          </div>
        )}
        
        {!loading && !error && content.length === 0 && (
          <div className="empty">
            {lang === "ru" ? "Нет цитат" : "No quotes"}
            <button className="add-first-btn" onClick={openAdmin}>
              {lang === "ru" ? "Добавить первую" : "Add first"}
            </button>
          </div>
        )}
      </main>

      {/* Footer */}
      <footer className="footer">
        <div className="footer-content">
          © {new Date().getFullYear()} • {lang === "ru" ? "Кравин В.А." : "Kravin V.A."}
        </div>
      </footer>

      {/* Admin Modal */}
      {isAdminOpen && (
        <div className="admin-overlay">
          <div className="admin-panel">
            <div className="admin-header">
              <h2>📝 {lang === "ru" ? "Управление цитатами" : "Quotes Management"}</h2>
              <button className="close-btn" onClick={closeAdmin}>✕</button>
            </div>
            
            {!isAuthenticated ? (
              <div className="admin-login">
                <h3>{lang === "ru" ? "Вход в админку" : "Admin Login"}</h3>
                <input
                  type="password"
                  placeholder={lang === "ru" ? "Пароль" : "Password"}
                  value={adminPassword}
                  onChange={(e) => setAdminPassword(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && tryLogin()}
                />
                <div className="login-actions">
                  <button onClick={tryLogin}>
                    {lang === "ru" ? "Войти" : "Login"}
                  </button>
                  <button onClick={closeAdmin}>
                    {lang === "ru" ? "Отмена" : "Cancel"}
                  </button>
                </div>
              </div>
            ) : (
              <div className="admin-body">
                <div className="admin-tools">
                  <div className="tools-row">
                    <button onClick={addEmptyQuote}>
                      ＋ {lang === "ru" ? "Добавить" : "Add"}
                    </button>
                    <input
                      type="text"
                      placeholder={lang === "ru" ? "Поиск..." : "Search..."}
                      value={filterQ}
                      onChange={(e) => setFilterQ(e.target.value)}
                    />
                    <div className="tools-actions">
                      <button onClick={saveContent}>
                        💾 {lang === "ru" ? "Сохранить" : "Save"}
                      </button>
                      <label className="import-btn">
                        📥 {lang === "ru" ? "Импорт" : "Import"}
                        <input 
                          type="file" 
                          accept=".json"
                          onChange={(e) => {
                            const file = e.target.files?.[0];
                            if (file) importJson(file);
                            e.target.value = '';
                          }}
                          hidden
                        />
                      </label>
                      <button className="reset-btn" onClick={resetToInitial}>
                        🔄 {lang === "ru" ? "Сброс" : "Reset"}
                      </button>
                    </div>
                  </div>
                </div>
                
                <div className="admin-main">
                  <div className="quotes-list">
                    <div className="list-header">
                      <span>{lang === "ru" ? "Цитаты" : "Quotes"} ({adminFiltered.length})</span>
                    </div>
                    <div className="list-content">
                      {adminFiltered.map((quote) => (
                        <div 
                          key={quote.id} 
                          className={`quote-item ${editing?.id === quote.id ? 'active' : ''}`}
                          onClick={() => setEditing(quote)}
                        >
                          <div className="quote-preview">
                            <div className="preview-text">
                              "{safeGetLangField(quote.text, lang)}"
                            </div>
                            <div className="preview-author">
                              {safeGetLangField(quote.author, lang)}
                            </div>
                          </div>
                          <div className="quote-actions">
                            <button 
                              className="delete-btn"
                              onClick={(e) => {
                                e.stopPropagation();
                                removeQuote(quote.id);
                              }}
                              title={lang === "ru" ? "Удалить" : "Delete"}
                            >
                              🗑️
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                  
                  <div className="editor-panel">
                    {editing ? (
                      <AdminEditor item={editing} />
                    ) : (
                      <div className="editor-placeholder">
                        {lang === "ru" 
                          ? "Выберите цитату для редактирования или добавьте новую" 
                          : "Select a quote to edit or add a new one"
                        }
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}