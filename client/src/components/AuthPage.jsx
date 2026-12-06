import { useState } from 'react';
import { Car, CheckCircle2, FileSearch, Lock, Mail, ShieldCheck, Sparkles, User } from 'lucide-react';
import { api, setStoredToken } from '../api';

export default function AuthPage({ onAuthenticated }) {
  const [mode, setMode] = useState('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const data =
        mode === 'login'
          ? await api.login(email, password)
          : await api.register(name, email, password);
      setStoredToken(data.token);
      onAuthenticated(data.user);
    } catch (err) {
      setError(err.message || 'Authentication failed.');
    } finally {
      setLoading(false);
    }
  };

  const fillDemoCredentials = () => {
    setMode('login');
    setEmail('consultant@hyundai.demo');
    setPassword('Hyundai@2026');
    setError('');
  };

  return (
    <div className="min-h-screen bg-slate-950 flex flex-col lg:flex-row">
      {/* Left Showroom Branding Panel */}
      <div className="lg:w-1/2 bg-gradient-to-br from-[#002C5F] via-[#001E42] to-slate-950 text-white p-8 lg:p-14 flex flex-col justify-between">
        <div>
          <div className="inline-flex items-center gap-2.5 px-3.5 py-1.5 rounded-full bg-white/10 border border-white/15 text-sky-200 text-xs font-medium tracking-wide uppercase">
            <Car className="w-4 h-4 text-[#00AAD2]" />
            Hyundai AI Automotive Consultant
          </div>

          <h1 className="mt-8 text-3xl lg:text-4xl font-extrabold tracking-tight leading-tight">
            Intelligent Brochure RAG for Sales &amp; Product Specialists
          </h1>
          <p className="mt-4 text-slate-300 text-base leading-relaxed max-w-xl">
            Upload official Hyundai PDF brochures, automatically index vehicle specifications,
            and consult an AI assistant grounded strictly in your brochure library.
          </p>

          <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
            {[
              {
                icon: FileSearch,
                title: 'Real PDF RAG Indexing',
                desc: 'Page-level extraction, semantic chunking, and hybrid vector retrieval.',
              },
              {
                icon: Sparkles,
                title: 'Variant & Model Comparisons',
                desc: 'Compare Alcazar vs Creta, Alcazar trims, or i20 vs Aura side-by-side.',
              },
              {
                icon: ShieldCheck,
                title: 'Zero-Hallucination Grounding',
                desc: 'Every specification is cited with exact brochure page numbers.',
              },
              {
                icon: CheckCircle2,
                title: 'Tailored Recommendations',
                desc: 'Match customer seating, engine, safety, and tech needs accurately.',
              },
            ].map((item) => (
              <div
                key={item.title}
                className="rounded-xl bg-white/5 border border-white/10 p-4 backdrop-blur-sm"
              >
                <item.icon className="w-5 h-5 text-[#00AAD2] mb-2" />
                <h3 className="font-semibold text-sm text-white">{item.title}</h3>
                <p className="text-xs text-slate-300 mt-1 leading-relaxed">{item.desc}</p>
              </div>
            ))}
          </div>
        </div>

        <p className="mt-10 text-xs text-slate-400">
          Protected Workspace &bull; Authenticated Access Required
        </p>
      </div>

      {/* Right Auth Form Panel */}
      <div className="lg:w-1/2 bg-slate-50 flex items-center justify-center p-6 sm:p-10">
        <div className="w-full max-w-md bg-white rounded-2xl shadow-xl shadow-slate-200/70 border border-slate-200 p-7 sm:p-8">
          <div className="flex rounded-xl bg-slate-100 p-1 mb-6">
            <button
              type="button"
              onClick={() => {
                setMode('login');
                setError('');
              }}
              className={`flex-1 py-2 text-sm font-semibold rounded-lg transition ${
                mode === 'login'
                  ? 'bg-white text-[#002C5F] shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('register');
                setError('');
              }}
              className={`flex-1 py-2 text-sm font-semibold rounded-lg transition ${
                mode === 'register'
                  ? 'bg-white text-[#002C5F] shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Create Account
            </button>
          </div>

          <h2 className="text-xl font-bold text-slate-900">
            {mode === 'login' ? 'Welcome back' : 'Create consultant account'}
          </h2>
          <p className="text-sm text-slate-500 mt-1">
            {mode === 'login'
              ? 'Sign in to access Hyundai brochures and the AI consultant.'
              : 'Register with your email and password to start.'}
          </p>

          {error && (
            <div className="mt-4 rounded-xl bg-rose-50 border border-rose-200 px-3.5 py-2.5 text-sm text-rose-700">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-5 space-y-4">
            {mode === 'register' && (
              <div>
                <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
                  Full Name
                </label>
                <div className="relative">
                  <User className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Alex Morgan"
                    className="w-full pl-10 pr-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#00AAD2] focus:border-transparent"
                  />
                </div>
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
                Email Address
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="consultant@hyundai.demo"
                  className="w-full pl-10 pr-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#00AAD2] focus:border-transparent"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
                Password
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="password"
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full pl-10 pr-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#00AAD2] focus:border-transparent"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-2.5 px-4 rounded-xl bg-[#002C5F] hover:bg-[#001F44] text-white font-semibold text-sm transition disabled:opacity-60 cursor-pointer"
            >
              {loading
                ? 'Authenticating...'
                : mode === 'login'
                  ? 'Sign In to Workspace'
                  : 'Create Account'}
            </button>
          </form>

          <div className="mt-6 pt-5 border-t border-slate-200">
            <div className="flex items-center justify-between gap-2 bg-sky-50 border border-sky-200 rounded-xl p-3">
              <div className="text-xs text-slate-700">
                <p className="font-semibold text-[#002C5F]">Demo Consultant Account</p>
                <p className="text-slate-600 mt-0.5">
                  consultant@hyundai.demo / Hyundai@2026
                </p>
              </div>
              <button
                type="button"
                onClick={fillDemoCredentials}
                className="shrink-0 px-3 py-1.5 rounded-lg bg-white border border-sky-300 text-xs font-semibold text-[#002C5F] hover:bg-sky-100 transition cursor-pointer"
              >
                Use Demo
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
