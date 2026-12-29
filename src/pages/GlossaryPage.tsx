import { Download, Pencil, Plus, Search, Trash2, Upload, X } from 'lucide-react';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { EmptyState, LanguageSelect, PageHeader } from '../components/ui/Common';
import { useApp } from '../context/AppContext';
import { apiFetch, downloadTextFile } from '../lib/api';
import { getLanguageName } from '../shared/languages';
import type { GlossaryEntry } from '../shared/types';

export function GlossaryPage() {
  const { notify } = useApp();
  const [entries, setEntries] = useState<GlossaryEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [domainFilter, setDomainFilter] = useState('All');

  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [term, setTerm] = useState('');
  const [preferredTranslation, setPreferredTranslation] = useState('');
  const [sourceLang, setSourceLang] = useState('en');
  const [targetLang, setTargetLang] = useState('ta');
  const [domain, setDomain] = useState('Computer Science');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const loadEntries = async () => {
    setLoading(true);
    try {
      const res = await apiFetch<{ items: GlossaryEntry[] }>('/api/workspace/glossary');
      setEntries(res.items);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to load glossary.', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadEntries();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const resetForm = () => {
    setEditingId(null);
    setTerm('');
    setPreferredTranslation('');
    setSourceLang('en');
    setTargetLang('ta');
    setDomain('Computer Science');
    setNotes('');
    setFormOpen(false);
  };

  const openEdit = (entry: GlossaryEntry) => {
    setEditingId(entry.id);
    setTerm(entry.term);
    setPreferredTranslation(entry.preferredTranslation);
    setSourceLang(entry.sourceLang);
    setTargetLang(entry.targetLang);
    setDomain(entry.domain);
    setNotes(entry.notes);
    setFormOpen(true);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!term.trim() || !preferredTranslation.trim()) return;
    setSaving(true);
    try {
      const payload = { term, preferredTranslation, sourceLang, targetLang, domain, notes };
      if (editingId) {
        const res = await apiFetch<{ item: GlossaryEntry }>(`/api/workspace/glossary/${editingId}`, {
          method: 'PATCH',
          body: JSON.stringify(payload),
        });
        setEntries((prev) => prev.map((x) => (x.id === editingId ? res.item : x)));
        notify('Glossary term updated.', 'success');
      } else {
        const res = await apiFetch<{ item: GlossaryEntry }>('/api/workspace/glossary', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        setEntries((prev) => [res.item, ...prev]);
        notify('Glossary term saved.', 'success');
      }
      resetForm();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Could not save glossary entry.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await apiFetch(`/api/workspace/glossary/${id}`, { method: 'DELETE' });
      setEntries((prev) => prev.filter((e) => e.id !== id));
      notify('Entry removed.', 'info');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Could not delete entry.', 'error');
    }
  };

  const handleExport = () => {
    const clean = entries.map(({ term, preferredTranslation, sourceLang, targetLang, domain, notes }) => ({
      term,
      preferredTranslation,
      sourceLang,
      targetLang,
      domain,
      notes,
    }));
    downloadTextFile(JSON.stringify(clean, null, 2), 'linguabridge-glossary.json', 'application/json');
    notify('Glossary exported as JSON.', 'success');
  };

  const handleImportFile = async (file: File | undefined) => {
    if (!file) return;
    try {
      const text = await file.text();
      let parsed: Array<Record<string, string>> = [];
      if (file.name.toLowerCase().endsWith('.json')) {
        const json = JSON.parse(text);
        parsed = Array.isArray(json) ? json : [];
      } else {
        // Basic CSV parser: term,preferredTranslation,sourceLang,targetLang,domain,notes
        const lines = text.split(/\r?\n/).filter((l) => l.trim());
        const start = lines[0]?.toLowerCase().includes('term') ? 1 : 0;
        parsed = lines.slice(start).map((line) => {
          const cols = line.split(',').map((c) => c.trim().replace(/^"|"$/g, ''));
          return {
            term: cols[0] || '',
            preferredTranslation: cols[1] || '',
            sourceLang: cols[2] || 'en',
            targetLang: cols[3] || 'ta',
            domain: cols[4] || 'General',
            notes: cols[5] || '',
          };
        });
      }
      const valid = parsed.filter((p) => p.term && p.preferredTranslation);
      if (valid.length === 0) {
        notify('No valid glossary rows found in file.', 'error');
        return;
      }
      const res = await apiFetch<{ count: number; items: GlossaryEntry[] }>('/api/workspace/glossary/import', {
        method: 'POST',
        body: JSON.stringify({ entries: valid }),
      });
      setEntries((prev) => [...res.items, ...prev]);
      notify(`Imported ${res.count} glossary entries.`, 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to import glossary file.', 'error');
    } finally {
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const domains = ['All', ...Array.from(new Set(entries.map((e) => e.domain).filter(Boolean)))];
  const filtered = entries.filter((e) => {
    const matchDomain = domainFilter === 'All' || e.domain === domainFilter;
    const q = search.trim().toLowerCase();
    const matchSearch =
      !q ||
      e.term.toLowerCase().includes(q) ||
      e.preferredTranslation.toLowerCase().includes(q) ||
      e.domain.toLowerCase().includes(q) ||
      e.notes.toLowerCase().includes(q);
    return matchDomain && matchSearch;
  });

  return (
    <div className="space-y-6">
      <PageHeader
        title="My Glossary"
        description="Maintain custom translation memory rules. Matching terms are automatically applied during text, document, and comparison workflows."
        actions={
          <>
            <input
              ref={fileInputRef}
              type="file"
              accept=".json,.csv"
              className="hidden"
              onChange={(e) => handleImportFile(e.target.files?.[0])}
            />
            <button
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-sm font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            >
              <Upload className="w-4 h-4" />
              <span>Import</span>
            </button>
            <button
              onClick={handleExport}
              disabled={entries.length === 0}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-sm font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-50 transition-colors"
            >
              <Download className="w-4 h-4" />
              <span>Export JSON</span>
            </button>
            <button
              onClick={() => {
                resetForm();
                setFormOpen(true);
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium bg-navy-900 dark:bg-teal-600 text-white rounded-lg hover:bg-navy-800 dark:hover:bg-teal-500 transition-colors"
            >
              <Plus className="w-4 h-4" />
              <span>Add term</span>
            </button>
          </>
        }
      />

      {formOpen && (
        <form
          onSubmit={handleSubmit}
          className="p-6 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-4"
        >
          <div className="flex items-center justify-between">
            <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
              {editingId ? 'Edit glossary term' : 'New glossary term'}
            </h2>
            <button type="button" onClick={resetForm} className="text-slate-400 hover:text-slate-700 dark:hover:text-slate-200">
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="grid sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-slate-600 dark:text-slate-400">Source term</label>
              <input
                required
                value={term}
                onChange={(e) => setTerm(e.target.value)}
                placeholder="e.g., Artificial Intelligence"
                className="w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-slate-600 dark:text-slate-400">Preferred translation</label>
              <input
                required
                value={preferredTranslation}
                onChange={(e) => setPreferredTranslation(e.target.value)}
                placeholder="e.g., செயற்கை நுண்ணறிவு"
                className="w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-slate-600 dark:text-slate-400">Source language</label>
              <LanguageSelect value={sourceLang} onChange={setSourceLang} className="w-full" />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-slate-600 dark:text-slate-400">Target language</label>
              <LanguageSelect value={targetLang} onChange={setTargetLang} className="w-full" />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-slate-600 dark:text-slate-400">Domain</label>
              <input
                value={domain}
                onChange={(e) => setDomain(e.target.value)}
                placeholder="e.g., Computer Science, Healthcare, Legal"
                className="w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-slate-600 dark:text-slate-400">Usage notes</label>
              <input
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Optional context or disambiguation note"
                className="w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={resetForm}
              className="px-4 py-2 text-sm font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-2 text-sm font-medium rounded-lg bg-teal-600 text-white hover:bg-teal-700 disabled:opacity-60"
            >
              {saving ? 'Saving...' : editingId ? 'Update entry' : 'Save entry'}
            </button>
          </div>
        </form>
      )}

      {/* Search and Domain Filter */}
      <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search terms, translations, or domains..."
            className="w-full h-10 pl-9 pr-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm"
          />
        </div>
        <div className="flex items-center gap-1 p-1 bg-slate-200/70 dark:bg-slate-800 rounded-lg overflow-x-auto max-w-full">
          {domains.map((d) => (
            <button
              key={d}
              onClick={() => setDomainFilter(d)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                domainFilter === d
                  ? 'bg-white dark:bg-slate-950 text-navy-900 dark:text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              {d}
            </button>
          ))}
        </div>
      </div>

      {/* Entries Table */}
      {loading ? (
        <div className="space-y-2">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-14 rounded-lg bg-slate-200/60 dark:bg-slate-800/60 animate-pulse" />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <EmptyState
          title="No glossary entries found"
          description="Add preferred domain translations to keep terminology consistent across every workflow."
          actionLabel="Add first term"
          onAction={() => {
            resetForm();
            setFormOpen(true);
          }}
        />
      ) : (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50 dark:bg-slate-950/50 border-b border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400">
              <tr>
                <th className="py-3 px-4 font-medium">Term</th>
                <th className="py-3 px-4 font-medium">Preferred translation</th>
                <th className="py-3 px-4 font-medium">Pair</th>
                <th className="py-3 px-4 font-medium">Domain</th>
                <th className="py-3 px-4 font-medium text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
              {filtered.map((entry) => (
                <tr key={entry.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors">
                  <td className="py-3.5 px-4">
                    <div className="font-medium text-slate-900 dark:text-white">{entry.term}</div>
                    {entry.notes && (
                      <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 max-w-xs truncate">
                        {entry.notes}
                      </div>
                    )}
                  </td>
                  <td className="py-3.5 px-4 font-medium text-teal-700 dark:text-teal-400">
                    {entry.preferredTranslation}
                  </td>
                  <td className="py-3.5 px-4 text-xs text-slate-500 dark:text-slate-400 whitespace-nowrap">
                    {getLanguageName(entry.sourceLang)} → {getLanguageName(entry.targetLang)}
                  </td>
                  <td className="py-3.5 px-4 text-xs text-slate-600 dark:text-slate-300 whitespace-nowrap">
                    {entry.domain}
                  </td>
                  <td className="py-3.5 px-4 text-right whitespace-nowrap">
                    <button
                      onClick={() => openEdit(entry)}
                      aria-label={`Edit ${entry.term}`}
                      className="p-1.5 rounded-lg text-slate-500 hover:text-navy-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 mr-1"
                    >
                      <Pencil className="w-4 h-4" />
                    </button>
                    <button
                      onClick={() => handleDelete(entry.id)}
                      aria-label={`Delete ${entry.term}`}
                      className="p-1.5 rounded-lg text-slate-500 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
