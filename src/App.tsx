// App.tsx
import React, { useState, useEffect } from 'react';
import './App.css';

interface Quote {
  id: string;
  content: string;
  author: string;
  originalContent?: string;
}

// Ключи для localStorage
const STORAGE_KEYS = {
  FAVORITES: 'inspiration-favorites',
  THEME: 'inspiration-theme', 
  LANGUAGE: 'inspiration-language'
};

const App: React.FC = () => {
  const [theme, setTheme] = useState<'light' | 'dark'>('light');
  const [currentQuote, setCurrentQuote] = useState<Quote | null>(null);
  const [favorites, setFavorites] = useState<Quote[]>([]);
  const [authorImage, setAuthorImage] = useState<string>('');
  const [loading, setLoading] = useState<boolean>(true);
  const [language, setLanguage] = useState<'en' | 'ru'>('en');

  // Инициализация из localStorage
  useEffect(() => {
    console.log('🔍 Initializing from localStorage...');
    
    try {
      // Загружаем избранное
      const savedFavorites = localStorage.getItem(STORAGE_KEYS.FAVORITES);
      console.log('📦 Saved favorites from storage:', savedFavorites);
      
      if (savedFavorites) {
        const parsedFavorites = JSON.parse(savedFavorites);
        if (Array.isArray(parsedFavorites)) {
          setFavorites(parsedFavorites);
          console.log('✅ Favorites loaded:', parsedFavorites.length, 'items');
        }
      }

      // Загружаем тему
      const savedTheme = localStorage.getItem(STORAGE_KEYS.THEME);
      if (savedTheme === 'light' || savedTheme === 'dark') {
        setTheme(savedTheme);
        console.log('🎨 Theme loaded:', savedTheme);
      }

      // Загружаем язык
      const savedLanguage = localStorage.getItem(STORAGE_KEYS.LANGUAGE);
      if (savedLanguage === 'en' || savedLanguage === 'ru') {
        setLanguage(savedLanguage);
        console.log('🌐 Language loaded:', savedLanguage);
      }
    } catch (error) {
      console.error('❌ Error loading from localStorage:', error);
    }
  }, []);

  // Сохранение избранного
  const saveFavoritesToStorage = (newFavorites: Quote[]) => {
    try {
      console.log('💾 Saving favorites to storage:', newFavorites);
      localStorage.setItem(STORAGE_KEYS.FAVORITES, JSON.stringify(newFavorites));
      console.log('✅ Favorites saved successfully');
    } catch (error) {
      console.error('❌ Error saving favorites:', error);
    }
  };

  // Добавление в избранное
  const addToFavorites = (quote: Quote) => {
    if (!favorites.some(fav => fav.id === quote.id)) {
      const newFavorites = [...favorites, quote];
      setFavorites(newFavorites);
      saveFavoritesToStorage(newFavorites);
    }
  };

  // Удаление из избранного
  const removeFromFavorites = (quoteId: string) => {
    const newFavorites = favorites.filter(fav => fav.id !== quoteId);
    setFavorites(newFavorites);
    saveFavoritesToStorage(newFavorites);
  };

  // Очистка избранного
  const clearFavorites = () => {
    setFavorites([]);
    localStorage.removeItem(STORAGE_KEYS.FAVORITES);
    console.log('🗑️ Favorites cleared');
  };

  // Получение случайной цитаты
  const fetchRandomQuote = async (): Promise<Quote | null> => {
    try {
      const response = await fetch('https://api.quotable.io/quotes/random');
      
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      
      const data = await response.json();
      
      if (Array.isArray(data) && data.length > 0) {
        const quoteData = data[0];
        let content = quoteData.content;
        let originalContent = quoteData.content;
        
        // Если язык русский, переводим цитату
        if (language === 'ru') {
          content = await translateText(quoteData.content);
        }
        
        return {
          id: quoteData._id,
          content,
          author: quoteData.author,
          originalContent
        };
      }
      return null;
    } catch (error) {
      console.error('Error fetching quote:', error);
      return null;
    }
  };

  // Перевод через Google Translate API
  const translateText = async (text: string): Promise<string> => {
    if (language === 'en') return text;
    
    try {
      const response = await fetch(
        `https://translate.googleapis.com/translate_a/single?client=gtx&sl=en&tl=ru&dt=t&q=${encodeURIComponent(text)}`
      );
      
      if (!response.ok) {
        console.error('Translation API error:', response.status);
        return text;
      }
      
      const data = await response.json();
      return data[0].map((item: any[]) => item[0]).join('');
    } catch (error) {
      console.error('Translation error:', error);
      return text;
    }
  };

  // Получение изображения автора
  const fetchAuthorImage = async (authorName: string): Promise<string> => {
    try {
      const response = await fetch(
        `https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(authorName)}`
      );
      
      if (response.ok) {
        const data = await response.json();
        if (data.thumbnail?.source) {
          return data.thumbnail.source.replace(/\/\d+px-/, '/400px-');
        }
      }
    } catch (error) {
      console.error('Error fetching author image:', error);
    }
    
    // Fallback с инициалами
    const initials = authorName.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2);
    const colors = ['6366f1', '8b5cf6', 'ec4899', '10b981', 'f59e0b'];
    const color = colors[Math.floor(Math.random() * colors.length)];
    
    return `https://ui-avatars.com/api/?name=${initials}&background=${color}&color=fff&size=400&bold=true&font-size=0.8`;
  };

  // Обновление контента
  const refreshContent = async () => {
    setLoading(true);
    
    const quote = await fetchRandomQuote();
    if (quote) {
      setCurrentQuote(quote);
      const image = await fetchAuthorImage(quote.author);
      setAuthorImage(image);
    }
    
    setLoading(false);
  };

  // Переключение языка
  const toggleLanguage = async () => {
    if (!currentQuote) return;
    
    setLoading(true);
    const newLang = language === 'en' ? 'ru' : 'en';
    
    if (newLang === 'ru') {
      // Переводим на русский
      const translatedContent = await translateText(currentQuote.originalContent || currentQuote.content);
      setCurrentQuote({
        ...currentQuote,
        content: translatedContent
      });
    } else {
      // Возвращаем оригинал (английский)
      setCurrentQuote({
        ...currentQuote,
        content: currentQuote.originalContent || currentQuote.content
      });
    }
    
    setLanguage(newLang);
    localStorage.setItem(STORAGE_KEYS.LANGUAGE, newLang);
    setLoading(false);
  };

  // Переключение темы
  const toggleTheme = () => {
    const newTheme = theme === 'light' ? 'dark' : 'light';
    setTheme(newTheme);
    localStorage.setItem(STORAGE_KEYS.THEME, newTheme);
  };

  // Загрузка начальных данных
  useEffect(() => {
    refreshContent();
  }, []);

  const isCurrentQuoteInFavorites = currentQuote ? 
    favorites.some(fav => fav.id === currentQuote.id) : false;

  return (
    <div className={`app ${theme}`}>
      <header className="header">
        <h1 className="app-title">{language === 'ru' ? 'Генератор вдохновения' : 'Inspiration Generator'}</h1>
        <div className="header-controls">
          <button 
            className="theme-toggle" 
            onClick={toggleTheme}
            aria-label="Toggle theme"
          >
            {theme === 'light' ? '🌙' : '☀️'}
          </button>
          <button 
            className="language-toggle" 
            onClick={toggleLanguage}
            disabled={loading}
            aria-label="Toggle language"
          >
            {language === 'en' ? '🇷🇺 RU' : '🇺🇸 EN'}
          </button>
        </div>
      </header>

      <main className="main-content">
        <div className="card">
          {loading && (
            <div className="loading">
              <div className="spinner"></div>
              {language === 'ru' ? 'Загрузка вдохновения...' : 'Loading inspiration...'}
            </div>
          )}
          
          {!loading && currentQuote && (
            <>
              <div className="image-container">
                <img 
                  src={authorImage} 
                  alt={currentQuote.author}
                  className="author-portrait"
                  onError={(e) => {
                    const target = e.target as HTMLImageElement;
                    const initials = currentQuote.author.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2);
                    target.src = `https://ui-avatars.com/api/?name=${initials}&background=6366f1&color=fff&size=400&bold=true`;
                  }}
                />
                <div className="image-overlay">
                  <span className="author-name">{currentQuote.author}</span>
                </div>
              </div>
              
              <div className="quote-container">
                <blockquote className="quote">"{currentQuote.content}"</blockquote>
                <cite className="author">— {currentQuote.author}</cite>
              </div>

              <div className="controls">
                <button 
                  className={`btn favorite ${isCurrentQuoteInFavorites ? 'in-favorites' : ''}`}
                  onClick={() => addToFavorites(currentQuote)}
                  disabled={isCurrentQuoteInFavorites}
                >
                  <span className="btn-icon">
                    {isCurrentQuoteInFavorites ? '✅' : '💖'}
                  </span>
                  <span className="btn-text">
                    {language === 'ru' ? 
                      (isCurrentQuoteInFavorites ? 'В избранном' : 'Сохранить в избранное') : 
                      (isCurrentQuoteInFavorites ? 'In favorites' : 'Add to favorites')
                    }
                  </span>
                </button>
                <button className="btn refresh" onClick={refreshContent}>
                  <span className="btn-icon">🔄</span>
                  <span className="btn-text">
                    {language === 'ru' ? 'Новое вдохновение' : 'New inspiration'}
                  </span>
                </button>
              </div>
            </>
          )}

          {!loading && !currentQuote && (
            <div className="error-state">
              <div className="error-icon">😔</div>
              <h3>{language === 'ru' ? 'Не удалось загрузить цитату' : 'Failed to load quote'}</h3>
              <button className="btn retry" onClick={refreshContent}>
                {language === 'ru' ? 'Попробовать снова' : 'Try again'}
              </button>
            </div>
          )}
        </div>

        {favorites.length > 0 && (
          <div className="favorites-section">
            <h2 className="favorites-title">
              {language === 'ru' ? 'Избранные цитаты' : 'Favorite quotes'} 
              <span className="favorites-count"> ({favorites.length})</span>
            </h2>
            <div className="favorites-list">
              {favorites.map(quote => (
                <div key={quote.id} className="favorite-item">
                  <p className="favorite-quote">"{quote.content}"</p>
                  <span className="favorite-author">— {quote.author}</span>
                  <button 
                    className="remove-favorite" 
                    onClick={() => removeFromFavorites(quote.id)}
                    aria-label={language === 'ru' ? 'Удалить из избранного' : 'Remove from favorites'}
                  >
                    🗑️
                  </button>
                </div>
              ))}
            </div>
            <div className="favorites-controls">
              <button 
                className="btn clear-favorites" 
                onClick={() => {
                  if (window.confirm(
                    language === 'ru' ? 
                    'Очистить все избранные цитаты?' : 
                    'Clear all favorite quotes?'
                  )) {
                    clearFavorites();
                  }
                }}
              >
                <span className="btn-icon">🗑️</span>
                <span className="btn-text">
                  {language === 'ru' ? 'Очистить избранное' : 'Clear favorites'}
                </span>
              </button>
            </div>
          </div>
        )}
      </main>
    </div>
  );
};

export default App;