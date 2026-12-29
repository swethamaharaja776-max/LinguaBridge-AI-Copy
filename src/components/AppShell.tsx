import {
  BookMarked,
  BookOpen,
  FileText,
  FolderKanban,
  GitCompare,
  GraduationCap,
  Image as ImageIcon,
  Languages,
  LayoutDashboard,
  LogOut,
  Mail,
  Menu,
  MessageSquare,
  Mic,
  Moon,
  PenTool,
  Settings,
  Subtitles,
  Sun,
  WifiOff,
  X,
} from 'lucide-react';
import React, { useState } from 'react';
import { useApp } from '../context/AppContext';
import type { AppPage } from '../shared/types';

interface NavGroup {
  label: string;
  items: Array<{ id: AppPage; label: string; icon: React.ComponentType<{ className?: string }> }>;
}

const NAV_GROUPS: NavGroup[] = [
  {
    label: 'Workspace',
    items: [
      { id: 'dashboard', label: 'Overview', icon: LayoutDashboard },
      { id: 'workspace', label: 'Saved Workspace', icon: FolderKanban },
    ],
  },
  {
    label: 'Translation',
    items: [
      { id: 'translate', label: 'Translator', icon: Languages },
      { id: 'glossary', label: 'My Glossary', icon: BookMarked },
      { id: 'compare', label: 'Comparison Lab', icon: GitCompare },
      { id: 'voice', label: 'Voice Translator', icon: Mic },
      { id: 'documents', label: 'Documents', icon: FileText },
      { id: 'image-ocr', label: 'Image OCR', icon: ImageIcon },
      { id: 'subtitles', label: 'Subtitles (SRT)', icon: Subtitles },
    ],
  },
  {
    label: 'AI Studio',
    items: [
      { id: 'chat', label: 'AI Assistant', icon: MessageSquare },
      { id: 'writing', label: 'Writing Studio', icon: PenTool },
      { id: 'email', label: 'Email Writer', icon: Mail },
    ],
  },
  {
    label: 'Learning & System',
    items: [
      { id: 'dictionary', label: 'Dictionary', icon: BookOpen },
      { id: 'learning', label: 'Learning Center', icon: GraduationCap },
      { id: 'offline', label: 'Offline Packs', icon: WifiOff },
      { id: 'settings', label: 'Settings', icon: Settings },
    ],
  },
];

const PAGE_TITLES: Partial<Record<AppPage, string>> = {
  dashboard: 'Overview',
  translate: 'AI Translator',
  glossary: 'My Glossary',
  voice: 'Voice Translator',
  documents: 'Document Translator',
  'image-ocr': 'Image OCR Translator',
  writing: 'AI Writing Studio',
  email: 'Email & Message Writer',
  chat: 'Multilingual AI Assistant',
  dictionary: 'Smart Dictionary',
  learning: 'Language Learning Center',
  subtitles: 'Subtitle Translator',
  compare: 'Translation Comparison Lab',
  workspace: 'Personal Workspace',
  offline: 'Offline Translation Packs',
  settings: 'Settings & Profile',
};

export function AppShell({ children }: { children: React.ReactNode }) {
  const { user, page, navigate, logout, resolvedTheme, setTheme } = useApp();
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleNav = (id: AppPage) => {
    navigate(id);
    setMobileOpen(false);
  };

  const sidebarContent = (
    <div className="flex flex-col h-full bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800">
      <div className="h-16 px-5 flex items-center justify-between border-b border-slate-200 dark:border-slate-800 shrink-0">
        <button
          onClick={() => handleNav('landing')}
          className="font-display text-base font-bold tracking-tight text-navy-900 dark:text-white whitespace-nowrap"
        >
          LinguaBridge AI
        </button>
        <button
          onClick={() => setMobileOpen(false)}
          aria-label="Close navigation menu"
          className="lg:hidden p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-5" aria-label="Workspace navigation">
        {NAV_GROUPS.map((group) => (
          <div key={group.label} className="space-y-1">
            <p className="px-3 pb-1 text-xs font-medium text-slate-400 dark:text-slate-500">
              {group.label}
            </p>
            {group.items.map((item) => {
              const active = page === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => handleNav(item.id)}
                  className={`w-full flex items-center gap-2.5 px-3 py-2 text-sm rounded-lg transition-colors whitespace-nowrap ${
                    active
                      ? 'bg-navy-900 text-white dark:bg-teal-600/20 dark:text-teal-300 font-medium'
                      : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  <item.icon className="w-4 h-4 shrink-0" />
                  <span className="truncate">{item.label}</span>
                </button>
              );
            })}
          </div>
        ))}
      </nav>

      <div className="p-3 border-t border-slate-200 dark:border-slate-800 space-y-2 shrink-0">
        {user ? (
          <div className="px-2 py-1.5 flex items-center justify-between gap-2">
            <div className="min-w-0">
              <p className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">{user.name}</p>
              <p className="text-xs text-slate-500 dark:text-slate-400 truncate">{user.email}</p>
            </div>
            <button
              onClick={logout}
              title="Sign out"
              aria-label="Sign out"
              className="p-2 rounded-lg text-slate-500 hover:text-red-600 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors shrink-0"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        ) : (
          <button
            onClick={() => handleNav('login')}
            className="w-full py-2 px-3 rounded-lg bg-navy-900 dark:bg-teal-600 text-white text-sm font-medium hover:bg-navy-800 dark:hover:bg-teal-500 transition-colors"
          >
            Sign in
          </button>
        )}
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-60 shrink-0 sticky top-0 h-screen">{sidebarContent}</aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="fixed inset-0 bg-slate-950/50" onClick={() => setMobileOpen(false)} />
          <div className="relative w-72 max-w-[85vw] h-full">{sidebarContent}</div>
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-30 h-16 px-4 sm:px-8 border-b border-slate-200 dark:border-slate-800 bg-white/95 dark:bg-slate-950/95 backdrop-blur-sm flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation menu"
              className="lg:hidden p-2 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 shrink-0"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 text-sm min-w-0">
              <button
                onClick={() => navigate('dashboard')}
                className="hidden sm:inline text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white whitespace-nowrap"
              >
                Workspace
              </button>
              <span className="hidden sm:inline text-slate-300 dark:text-slate-700">/</span>
              <span className="font-medium text-slate-900 dark:text-white truncate">
                {PAGE_TITLES[page] || 'Overview'}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              onClick={() => setTheme(resolvedTheme === 'dark' ? 'light' : 'dark')}
              aria-label="Toggle color theme"
              className="p-2 rounded-lg border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            >
              {resolvedTheme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
            {user && (
              <button
                onClick={() => navigate('settings')}
                className="px-3 py-1.5 text-sm font-medium rounded-lg border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
              >
                {user.name.split(' ')[0]}
              </button>
            )}
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-6xl w-full mx-auto">{children}</main>
      </div>
    </div>
  );
}
