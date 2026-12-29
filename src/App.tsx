import { Loader2 } from 'lucide-react';
import { AppShell } from './components/AppShell';
import { ErrorBoundary, ToastStack } from './components/ui/Common';
import { AppProvider, useApp } from './context/AppContext';
import { AuthPages } from './pages/AuthPages';
import { ChatPage } from './pages/ChatPage';
import { CompareLabPage } from './pages/CompareLabPage';
import { DashboardPage } from './pages/DashboardPage';
import { DictionaryPage } from './pages/DictionaryPage';
import { DocumentsPage } from './pages/DocumentsPage';
import { EmailWriterPage } from './pages/EmailWriterPage';
import { GlossaryPage } from './pages/GlossaryPage';
import { ImageOcrPage } from './pages/ImageOcrPage';
import { LandingPage } from './pages/LandingPage';
import { LearningCenterPage } from './pages/LearningCenterPage';
import { OfflinePage } from './pages/OfflinePage';
import { SettingsPage } from './pages/SettingsPage';
import { SubtitlePage } from './pages/SubtitlePage';
import { TranslatePage } from './pages/TranslatePage';
import { VoicePage } from './pages/VoicePage';
import { WorkspacePage } from './pages/WorkspacePage';
import { WritingStudioPage } from './pages/WritingStudioPage';

function AppRouter() {
  const { page, authReady } = useApp();

  if (!authReady && page !== 'landing') {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-slate-950">
        <Loader2 className="w-6 h-6 animate-spin text-teal-600" />
      </div>
    );
  }

  if (page === 'landing') return <LandingPage />;
  if (page === 'login' || page === 'register' || page === 'reset-password') {
    return <AuthPages mode={page} />;
  }

  const renderWorkspacePage = () => {
    switch (page) {
      case 'dashboard':
        return <DashboardPage />;
      case 'translate':
        return <TranslatePage />;
      case 'glossary':
        return <GlossaryPage />;
      case 'voice':
        return <VoicePage />;
      case 'documents':
        return <DocumentsPage />;
      case 'image-ocr':
        return <ImageOcrPage />;
      case 'writing':
        return <WritingStudioPage />;
      case 'email':
        return <EmailWriterPage />;
      case 'chat':
        return <ChatPage />;
      case 'dictionary':
        return <DictionaryPage />;
      case 'learning':
        return <LearningCenterPage />;
      case 'subtitles':
        return <SubtitlePage />;
      case 'compare':
        return <CompareLabPage />;
      case 'workspace':
        return <WorkspacePage />;
      case 'offline':
        return <OfflinePage />;
      case 'settings':
        return <SettingsPage />;
      default:
        return <DashboardPage />;
    }
  };

  return <AppShell>{renderWorkspacePage()}</AppShell>;
}

export default function App() {
  return (
    <ErrorBoundary>
      <AppProvider>
        <AppRouter />
        <ToastStack />
      </AppProvider>
    </ErrorBoundary>
  );
}
