import { useEffect, useState } from 'react';
import { CheckCircle2, Cpu, KeyRound, Shield } from 'lucide-react';
import { api } from '../api';

export default function SettingsView() {
  const [settings, setSettings] = useState(null);
  const [geminiApiKey, setGeminiApiKey] = useState('');
  const [openaiApiKey, setOpenaiApiKey] = useState('');
  const [saving, setSaving] = useState(false);
  const [savedMsg, setSavedMsg] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    api.getSettings().then(setSettings).catch((err) => setError(err.message));
  }, []);

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    setSavedMsg('');
    setError('');
    try {
      const payload = {};
      if (geminiApiKey.trim()) payload.geminiApiKey = geminiApiKey.trim();
      if (openaiApiKey.trim()) payload.openaiApiKey = openaiApiKey.trim();
      const updated = await api.updateSettings(payload);
      setSettings(updated);
      setGeminiApiKey('');
      setOpenaiApiKey('');
      setSavedMsg('RAG provider configuration updated.');
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleResetToLocal = async () => {
    setSaving(true);
    setSavedMsg('');
    try {
      const updated = await api.updateSettings({ geminiApiKey: '', openaiApiKey: '' });
      setSettings(updated);
      setSavedMsg('Switched to built-in Local Grounded RAG Consultant.');
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="p-5 sm:p-8 max-w-3xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">AI &amp; RAG Engine Settings</h1>
        <p className="text-sm text-slate-600 mt-1">
          The assistant works out-of-the-box with its built-in Hybrid Vector + BM25 Grounded Consultant, or you can optionally connect a Gemini or OpenAI API key.
        </p>
      </div>

      {settings && (
        <div className="bg-white rounded-2xl border border-slate-200 p-5 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#002C5F]/10 text-[#002C5F] flex items-center justify-center">
              <Cpu className="w-5 h-5" />
            </div>
            <div>
              <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
                Active RAG Synthesis Mode
              </p>
              <p className="text-sm font-bold text-slate-900 mt-0.5">
                {settings.activeProvider === 'local'
                  ? 'Built-in Local Grounded Consultant (384-d Semantic Vectors + BM25)'
                  : `${settings.activeProvider.toUpperCase()} (${settings.chatModel})`}
              </p>
            </div>
          </div>
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-xs font-semibold">
            <CheckCircle2 className="w-3.5 h-3.5" />
            Active
          </span>
        </div>
      )}

      <form
        onSubmit={handleSave}
        className="bg-white rounded-2xl border border-slate-200 p-6 space-y-5 shadow-xs"
      >
        <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
          <KeyRound className="w-4 h-4 text-[#002C5F]" />
          Optional External LLM Provider Keys
        </div>

        {savedMsg && (
          <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-3.5 py-2.5 text-sm text-emerald-800">
            {savedMsg}
          </div>
        )}
        {error && (
          <div className="rounded-xl bg-rose-50 border border-rose-200 px-3.5 py-2.5 text-sm text-rose-700">
            {error}
          </div>
        )}

        <div>
          <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
            Gemini API Key {settings?.hasGeminiKey ? '(Configured)' : '(Optional)'}
          </label>
          <input
            type="password"
            value={geminiApiKey}
            onChange={(e) => setGeminiApiKey(e.target.value)}
            placeholder={settings?.hasGeminiKey ? '•••••••••••••••••••• (leave blank to keep)' : 'AIza...'}
            className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#00AAD2]"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
            OpenAI API Key {settings?.hasOpenaiKey ? '(Configured)' : '(Optional)'}
          </label>
          <input
            type="password"
            value={openaiApiKey}
            onChange={(e) => setOpenaiApiKey(e.target.value)}
            placeholder={settings?.hasOpenaiKey ? '•••••••••••••••••••• (leave blank to keep)' : 'sk-...'}
            className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#00AAD2]"
          />
        </div>

        <div className="flex flex-wrap items-center gap-3 pt-2">
          <button
            type="submit"
            disabled={saving}
            className="px-4 py-2.5 rounded-xl bg-[#002C5F] hover:bg-[#001F44] text-white text-sm font-semibold transition cursor-pointer disabled:opacity-60"
          >
            {saving ? 'Saving...' : 'Save API Keys'}
          </button>
          <button
            type="button"
            onClick={handleResetToLocal}
            disabled={saving}
            className="px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-sm font-semibold transition cursor-pointer"
          >
            Use Built-in Local Mode
          </button>
        </div>

        <p className="text-xs text-slate-500 flex items-center gap-1.5 pt-2 border-t border-slate-100">
          <Shield className="w-3.5 h-3.5 text-slate-400" />
          Note: If you switch embedding providers, re-index existing brochures in Document Management so chunks use the new embedding space.
        </p>
      </form>
    </div>
  );
}
