import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { apiFetch, setAuthToken } from '../lib/api';
import type { AppPage, UserPreferences, UserProfile } from '../shared/types';

export interface ToastItem {
  id: string;
  type: 'success' | 'error' | 'info';
  message: string;
}

const PROTECTED_PAGES = new Set<AppPage>([
  'dashboard',
  'translate',
  'glossary',
  'voice',
  'documents',
  'image-ocr',
  'writing',
  'email',
  'chat',
  'dictionary',
  'learning',
  'subtitles',
  'compare',
  'workspace',
  'offline',
  'settings',
]);

interface AppContextValue {
  user: UserProfile | null;
  authReady: boolean;
  page: AppPage;
  theme: 'light' | 'dark' | 'system';
  resolvedTheme: 'light' | 'dark';
  toasts: ToastItem[];
  navigate: (target: AppPage) => void;
  setTheme: (next: 'light' | 'dark' | 'system') => void;
  notify: (message: string, type?: ToastItem['type']) => void;
  dismissToast: (id: string) => void;
  setSession: (user: UserProfile, token?: string | null) => void;
  refreshUser: () => Promise<void>;
  updatePreferences: (patch: Partial<UserPreferences>, name?: string) => Promise<void>;
  logout: () => Promise<void>;
}

const AppContext = createContext<AppContextValue | null>(null);

const THEME_STORAGE_KEY = 'lb_theme_pref';

function readInitialTheme(): 'light' | 'dark' | 'system' {
  try {
    const saved = localStorage.getItem(THEME_STORAGE_KEY);
    if (saved === 'light' || saved === 'dark' || saved === 'system') return saved;
  } catch {
    // ignore storage errors
  }
  return 'light';
}

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [page, setPage] = useState<AppPage>('landing');
  const [pendingPage, setPendingPage] = useState<AppPage | null>(null);
  const [theme, setThemeState] = useState<'light' | 'dark' | 'system'>(readInitialTheme);
  const [resolvedTheme, setResolvedTheme] = useState<'light' | 'dark'>('light');
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const notify = useCallback((message: string, type: ToastItem['type'] = 'info') => {
    const id = `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    setToasts((prev) => [...prev.slice(-3), { id, type, message }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4500);
  }, []);

  // Sync Tailwind v4 .dark class on <html>
  useEffect(() => {
    const apply = () => {
      const prefersDark = window.matchMedia?.('(prefers-color-scheme: dark)').matches ?? false;
      const effective: 'light' | 'dark' = theme === 'system' ? (prefersDark ? 'dark' : 'light') : theme;
      setResolvedTheme(effective);
      document.documentElement.classList.toggle('dark', effective === 'dark');
    };
    apply();
    try {
      localStorage.setItem(THEME_STORAGE_KEY, theme);
    } catch {
      // ignore
    }
    if (theme === 'system' && window.matchMedia) {
      const mq = window.matchMedia('(prefers-color-scheme: dark)');
      mq.addEventListener('change', apply);
      return () => mq.removeEventListener('change', apply);
    }
    return undefined;
  }, [theme]);

  const setTheme = useCallback(
    (next: 'light' | 'dark' | 'system') => {
      setThemeState(next);
      if (user) {
        apiFetch<{ user: UserProfile }>('/api/auth/profile', {
          method: 'PATCH',
          body: JSON.stringify({ preferences: { theme: next } }),
        })
          .then((res) => setUser(res.user))
          .catch(() => undefined);
      }
    },
    [user]
  );

  // Restore existing cookie session on mount
  const refreshUser = useCallback(async () => {
    try {
      const res = await apiFetch<{ user: UserProfile }>('/api/auth/me');
      setUser(res.user);
      if (res.user.preferences?.theme) {
        setThemeState(res.user.preferences.theme);
      }
    } catch {
      setUser(null);
    } finally {
      setAuthReady(true);
    }
  }, []);

  useEffect(() => {
    refreshUser();
  }, [refreshUser]);

  const navigate = useCallback(
    (target: AppPage) => {
      if (PROTECTED_PAGES.has(target) && !user && target !== 'offline') {
        setPendingPage(target);
        setPage('login');
        window.scrollTo({ top: 0, behavior: 'smooth' });
        return;
      }
      setPage(target);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    },
    [user]
  );

  const setSession = useCallback(
    (nextUser: UserProfile, token?: string | null) => {
      if (token !== undefined) setAuthToken(token);
      setUser(nextUser);
      if (nextUser.preferences?.theme) {
        setThemeState(nextUser.preferences.theme);
      }
      if (pendingPage) {
        setPage(pendingPage);
        setPendingPage(null);
      } else {
        setPage('dashboard');
      }
      window.scrollTo({ top: 0 });
    },
    [pendingPage]
  );

  const updatePreferences = useCallback(
    async (patch: Partial<UserPreferences>, name?: string) => {
      const res = await apiFetch<{ user: UserProfile }>('/api/auth/profile', {
        method: 'PATCH',
        body: JSON.stringify({ ...(name ? { name } : {}), preferences: patch }),
      });
      setUser(res.user);
      if (patch.theme) setThemeState(patch.theme);
    },
    []
  );

  const logout = useCallback(async () => {
    try {
      await apiFetch('/api/auth/logout', { method: 'POST' });
    } catch {
      // ignore logout error
    }
    setAuthToken(null);
    setUser(null);
    setPendingPage(null);
    setPage('landing');
    notify('You have signed out.', 'info');
  }, [notify]);

  return (
    <AppContext.Provider
      value={{
        user,
        authReady,
        page,
        theme,
        resolvedTheme,
        toasts,
        navigate,
        setTheme,
        notify,
        dismissToast,
        setSession,
        refreshUser,
        updatePreferences,
        logout,
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider.');
  return ctx;
}
