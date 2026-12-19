import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { AuthUser, SearchIntent, SupportedLang, getSpeechLocale } from '../types';

const LANG_KEY = 'jeevancare_lang';
const TOKEN_KEY = 'jeevancare_token';

interface AppContextValue {
  language: SupportedLang | null;
  setLanguage: (lang: SupportedLang) => void;
  resetLanguageGate: () => void;
  blindMode: boolean;
  toggleBlindMode: () => void;
  hearingMode: boolean;
  toggleHearingMode: () => void;
  announce: (text: string) => void;
  liveCaption: string;
  user: AuthUser | null;
  token: string | null;
  setSession: (token: string, user: AuthUser) => void;
  logout: () => void;
  userCoords: { lat: number; lng: number } | null;
  setUserCoords: (coords: { lat: number; lng: number } | null) => void;
  pendingSearch: SearchIntent | null;
  setPendingSearch: (intent: SearchIntent | null) => void;
}

const AppContext = createContext<AppContextValue | null>(null);

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [language, setLanguageState] = useState<SupportedLang | null>(() => {
    try {
      const saved = localStorage.getItem(LANG_KEY);
      return saved ? (saved as SupportedLang) : null;
    } catch {
      return null;
    }
  });
  const [blindMode, setBlindMode] = useState(false);
  const [hearingMode, setHearingMode] = useState(false);
  const [liveCaption, setLiveCaption] = useState('');
  const [token, setToken] = useState<string | null>(() => {
    try {
      return localStorage.getItem(TOKEN_KEY);
    } catch {
      return null;
    }
  });
  const [user, setUser] = useState<AuthUser | null>(null);
  const [userCoords, setUserCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [pendingSearch, setPendingSearch] = useState<SearchIntent | null>(null);

  useEffect(() => {
    if (!token) {
      setUser(null);
      return;
    }
    let cancelled = false;
    fetch('/api/auth/me', {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!cancelled) {
          if (data?.user) {
            setUser(data.user);
          } else {
            setToken(null);
            localStorage.removeItem(TOKEN_KEY);
          }
        }
      })
      .catch(() => {
        if (!cancelled) setUser(null);
      });
    return () => {
      cancelled = true;
    };
  }, [token]);

  const setLanguage = useCallback((lang: SupportedLang) => {
    setLanguageState(lang);
    try {
      localStorage.setItem(LANG_KEY, lang);
    } catch {
      // ignore storage errors
    }
  }, []);

  const resetLanguageGate = useCallback(() => {
    setLanguageState(null);
  }, []);

  const announce = useCallback(
    (text: string) => {
      setLiveCaption(text);
      if (blindMode && typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
        const utterance = new SpeechSynthesisUtterance(text);
        utterance.lang = getSpeechLocale(language);
        window.speechSynthesis.speak(utterance);
      }
    },
    [blindMode, language]
  );

  const setSession = useCallback((nextToken: string, nextUser: AuthUser) => {
    setToken(nextToken);
    setUser(nextUser);
    try {
      localStorage.setItem(TOKEN_KEY, nextToken);
    } catch {
      // ignore
    }
  }, []);

  const logout = useCallback(() => {
    setToken(null);
    setUser(null);
    try {
      localStorage.removeItem(TOKEN_KEY);
    } catch {
      // ignore
    }
  }, []);

  return (
    <AppContext.Provider
      value={{
        language,
        setLanguage,
        resetLanguageGate,
        blindMode,
        toggleBlindMode: () => setBlindMode((v) => !v),
        hearingMode,
        toggleHearingMode: () => setHearingMode((v) => !v),
        announce,
        liveCaption,
        user,
        token,
        setSession,
        logout,
        userCoords,
        setUserCoords,
        pendingSearch,
        setPendingSearch,
      }}
    >
      <div className={blindMode ? 'a11y-high-contrast min-h-screen' : 'min-h-screen bg-slate-50 text-slate-900'}>
        {children}
        <div aria-live="polite" aria-atomic="true" className="sr-only">
          {liveCaption}
        </div>
      </div>
    </AppContext.Provider>
  );
};

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
