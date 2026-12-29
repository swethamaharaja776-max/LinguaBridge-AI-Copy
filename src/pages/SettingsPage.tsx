import { Download, Loader2, Trash2 } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { LanguageSelect, PageHeader } from '../components/ui/Common';
import { useApp } from '../context/AppContext';
import { apiDownload, apiFetch } from '../lib/api';
import { TTS_VOICES } from '../shared/languages';

export function SettingsPage() {
  const { user, theme, setTheme, updatePreferences, notify, logout } = useApp();
  const [name, setName] = useState(user?.name || '');
  const [preferredLang, setPreferredLang] = useState(user?.preferences.preferredLang || 'en');
  const [defaultSourceLang, setDefaultSourceLang] = useState(user?.preferences.defaultSourceLang || 'auto');
  const [defaultTargetLang, setDefaultTargetLang] = useState(user?.preferences.defaultTargetLang || 'ta');
  const [voiceId, setVoiceId] = useState(user?.preferences.voiceId || 'Kore');
  const [speechRate, setSpeechRate] = useState(user?.preferences.speechRate ?? 1);
  const [autoPlayTranslation, setAutoPlayTranslation] = useState(user?.preferences.autoPlayTranslation ?? false);
  const [saveHistory, setSaveHistory] = useState(user?.preferences.saveHistory ?? true);
  const [emailNotifications, setEmailNotifications] = useState(user?.preferences.emailNotifications ?? true);
  const [learningReminders, setLearningReminders] = useState(user?.preferences.learningReminders ?? true);
  const [glossaryAutoApply, setGlossaryAutoApply] = useState(user?.preferences.glossaryAutoApply ?? true);
  const [saving, setSaving] = useState(false);

  const [deletePassword, setDeletePassword] = useState('');
  const [deleting, setDeleting] = useState(false);

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await updatePreferences(
        {
          theme,
          preferredLang,
          defaultSourceLang,
          defaultTargetLang,
          voiceId,
          speechRate,
          autoPlayTranslation,
          saveHistory,
          emailNotifications,
          learningReminders,
          glossaryAutoApply,
        },
        name.trim() || undefined
      );
      notify('Settings saved.', 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Could not save settings.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteAccount = async (e: FormEvent) => {
    e.preventDefault();
    if (!deletePassword) return;
    setDeleting(true);
    try {
      await apiFetch('/api/auth/account', {
        method: 'DELETE',
        body: JSON.stringify({ password: deletePassword }),
      });
      notify('Your account and saved data have been deleted.', 'info');
      await logout();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Account deletion failed.', 'error');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-8 max-w-3xl">
      <PageHeader
        title="Settings & Profile"
        description="Manage your language defaults, appearance, audio voice, notifications, privacy, and account data."
      />

      <form onSubmit={handleSave} className="space-y-6">
        <section className="p-6 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-4">
          <h2 className="font-display text-base font-semibold text-navy-900 dark:text-white">Profile &amp; appearance</h2>
          <div className="grid sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-slate-600 dark:text-slate-400">Display name</label>
              <input
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full h-10 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm"
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-slate-600 dark:text-slate-400">Email</label>
              <input
                value={user?.email || ''}
                disabled
                className="w-full h-10 px-3 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-950/60 text-sm text-slate-500"
              />
            </div>
          </div>

          <div className="space-y-1.5 pt-2">
            <label className="text-xs font-medium text-slate-600 dark:text-slate-400 block">Theme</label>
            <div className="inline-flex gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg">
              {(['light', 'dark', 'system'] as const).map((t) => (
                <button
                  type="button"
                  key={t}
                  onClick={() => setTheme(t)}
                  className={`px-3.5 py-1.5 text-xs font-medium rounded-md capitalize ${
                    theme === t
                      ? 'bg-white dark:bg-slate-950 text-navy-900 dark:text-white shadow-sm'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  {t}
                </button>
              ))}
            </div>
          </div>
        </section>

        <section className="p-6 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-4">
          <h2 className="font-display text-base font-semibold text-navy-900 dark:text-white">Language &amp; audio defaults</h2>
          <div className="grid sm:grid-cols-3 gap-4">
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-slate-600 dark:text-slate-400">Preferred language</label>
              <LanguageSelect value={preferredLang} onChange={setPreferredLang} className="w-full" />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-slate-600 dark:text-slate-400">Default source</label>
              <LanguageSelect value={defaultSourceLang} onChange={setDefaultSourceLang} includeAuto className="w-full" />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-slate-600 dark:text-slate-400">Default target</label>
              <LanguageSelect value={defaultTargetLang} onChange={setDefaultTargetLang} className="w-full" />
            </div>
          </div>
          <div className="grid sm:grid-cols-2 gap-4 pt-2">
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-slate-600 dark:text-slate-400">Default TTS voice</label>
              <select
                value={voiceId}
                onChange={(e) => setVoiceId(e.target.value)}
                className="w-full h-10 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm"
              >
                {TTS_VOICES.map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.label}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1.5">
              <div className="flex justify-between text-xs text-slate-600 dark:text-slate-400 tabular-nums">
                <span>Playback speed</span>
                <span>{speechRate.toFixed(2)}×</span>
              </div>
              <input
                type="range"
                min={0.7}
                max={1.5}
                step={0.05}
                value={speechRate}
                onChange={(e) => setSpeechRate(Number(e.target.value))}
                className="w-full mt-2 accent-teal-600"
              />
            </div>
          </div>
        </section>

        <section className="p-6 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-3">
          <h2 className="font-display text-base font-semibold text-navy-900 dark:text-white">
            Notifications &amp; privacy
          </h2>
          {[
            { checked: glossaryAutoApply, set: setGlossaryAutoApply, label: 'Automatically apply My Glossary terms during translation' },
            { checked: saveHistory, set: setSaveHistory, label: 'Save translation history to my workspace' },
            { checked: autoPlayTranslation, set: setAutoPlayTranslation, label: 'Enable quick audio playback defaults for voice mode' },
            { checked: emailNotifications, set: setEmailNotifications, label: 'Workspace action & export notifications' },
            { checked: learningReminders, set: setLearningReminders, label: 'Daily vocabulary learning reminders' },
          ].map((item) => (
            <label key={item.label} className="flex items-center gap-3 text-sm text-slate-700 dark:text-slate-300 cursor-pointer py-1">
              <input
                type="checkbox"
                checked={item.checked}
                onChange={(e) => item.set(e.target.checked)}
                className="w-4 h-4 accent-teal-600 rounded"
              />
              <span>{item.label}</span>
            </label>
          ))}
        </section>

        <div className="flex items-center justify-between gap-4">
          <button
            type="button"
            onClick={() =>
              apiDownload('/api/workspace/export', undefined, 'linguabridge-workspace-export.json').catch(() =>
                notify('Could not export workspace.', 'error')
              )
            }
            className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <Download className="w-4 h-4" />
            <span>Export my data</span>
          </button>
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium bg-navy-900 dark:bg-teal-600 text-white rounded-lg hover:opacity-95 disabled:opacity-50"
          >
            {saving && <Loader2 className="w-4 h-4 animate-spin" />}
            <span>Save preferences</span>
          </button>
        </div>
      </form>

      {/* Account Deletion */}
      <form
        onSubmit={handleDeleteAccount}
        className="p-6 rounded-xl border border-red-200 dark:border-red-900/60 bg-red-50/40 dark:bg-red-950/20 space-y-4"
      >
        <div className="space-y-1">
          <h2 className="font-display text-base font-semibold text-red-900 dark:text-red-300">Delete account</h2>
          <p className="text-xs text-red-800/80 dark:text-red-300/80">
            Permanently remove your profile, translations, glossary, documents, saved words, and learning history.
          </p>
        </div>
        <div className="flex flex-col sm:flex-row gap-3">
          <input
            type="password"
            required
            value={deletePassword}
            onChange={(e) => setDeletePassword(e.target.value)}
            placeholder="Confirm password to delete account"
            className="flex-1 h-10 px-3 rounded-lg border border-red-200 dark:border-red-900 bg-white dark:bg-slate-950 text-sm"
          />
          <button
            type="submit"
            disabled={deleting || !deletePassword}
            className="inline-flex items-center justify-center gap-1.5 px-4 h-10 text-sm font-medium bg-red-600 text-white rounded-lg hover:bg-red-700 disabled:opacity-50 whitespace-nowrap"
          >
            <Trash2 className="w-4 h-4" />
            <span>Delete account</span>
          </button>
        </div>
      </form>
    </div>
  );
}
