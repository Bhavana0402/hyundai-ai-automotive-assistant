import { useCallback, useEffect, useState } from 'react';
import {
  Car,
  FileText,
  LogOut,
  Menu,
  MessageSquare,
  Plus,
  Settings,
  Trash2,
  X,
} from 'lucide-react';
import { api, getStoredToken, setStoredToken } from './api';
import AuthPage from './components/AuthPage';
import ChatView from './components/ChatView';
import DocumentsView from './components/DocumentsView';
import SettingsView from './components/SettingsView';

export default function App() {
  const [user, setUser] = useState(null);
  const [authChecking, setAuthChecking] = useState(true);
  const [activeTab, setActiveTab] = useState('chat');
  const [documents, setDocuments] = useState([]);
  const [conversations, setConversations] = useState([]);
  const [activeConversationId, setActiveConversationId] = useState(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const loadWorkspaceData = useCallback(async () => {
    try {
      const [docsRes, convsRes] = await Promise.all([
        api.getDocuments(),
        api.getConversations(),
      ]);
      setDocuments(docsRes.documents || []);
      setConversations(convsRes.conversations || []);
    } catch (err) {
      if (err.status === 401) {
        setStoredToken('');
        setUser(null);
      }
    }
  }, []);

  useEffect(() => {
    const token = getStoredToken();
    if (!token) {
      setAuthChecking(false);
      return;
    }

    api
      .me()
      .then((res) => {
        setUser(res.user);
      })
      .catch(() => {
        setStoredToken('');
        setUser(null);
      })
      .finally(() => {
        setAuthChecking(false);
      });
  }, []);

  useEffect(() => {
    if (user) {
      loadWorkspaceData();
    }
  }, [user, loadWorkspaceData]);

  const handleSignOut = () => {
    setStoredToken('');
    setUser(null);
    setDocuments([]);
    setConversations([]);
    setActiveConversationId(null);
  };

  const handleNewConversation = () => {
    setActiveConversationId(null);
    setActiveTab('chat');
    setMobileMenuOpen(false);
  };

  const handleDeleteConversation = async (e, convId) => {
    e.stopPropagation();
    try {
      await api.deleteConversation(convId);
      if (activeConversationId === convId) {
        setActiveConversationId(null);
      }
      await loadWorkspaceData();
    } catch {
      // Ignore transient errors
    }
  };

  if (authChecking) {
    return (
      <div className="min-h-screen bg-slate-950 flex items-center justify-center text-white text-sm">
        Verifying session...
      </div>
    );
  }

  if (!user) {
    return <AuthPage onAuthenticated={(authenticatedUser) => setUser(authenticatedUser)} />;
  }

  const indexedCount = documents.filter((d) => d.status === 'indexed').length;

  const sidebarContent = (
    <div className="flex flex-col h-full bg-[#001D3D] text-white w-72">
      {/* Brand Header */}
      <div className="px-5 py-4 border-b border-white/10 flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-[#00AAD2] text-[#001D3D] flex items-center justify-center font-bold">
            <Car className="w-5 h-5" />
          </div>
          <div>
            <p className="font-bold text-sm tracking-tight">Hyundai Consultant</p>
            <p className="text-[11px] text-sky-300">RAG Brochure Assistant</p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setMobileMenuOpen(false)}
          className="lg:hidden p-1.5 rounded-lg hover:bg-white/10"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Primary Navigation */}
      <div className="p-3 space-y-1">
        <button
          type="button"
          onClick={() => {
            setActiveTab('chat');
            setMobileMenuOpen(false);
          }}
          className={`w-full flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl text-sm font-medium transition cursor-pointer ${
            activeTab === 'chat'
              ? 'bg-[#002C5F] text-white shadow-sm border border-white/15'
              : 'text-slate-300 hover:bg-white/5 hover:text-white'
          }`}
        >
          <MessageSquare className="w-4 h-4 text-[#00AAD2]" />
          AI Consultant Chat
        </button>

        <button
          type="button"
          onClick={() => {
            setActiveTab('documents');
            setMobileMenuOpen(false);
          }}
          className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl text-sm font-medium transition cursor-pointer ${
            activeTab === 'documents'
              ? 'bg-[#002C5F] text-white shadow-sm border border-white/15'
              : 'text-slate-300 hover:bg-white/5 hover:text-white'
          }`}
        >
          <span className="flex items-center gap-2.5">
            <FileText className="w-4 h-4 text-[#00AAD2]" />
            Document Management
          </span>
          <span className="px-2 py-0.5 rounded-full bg-white/10 text-xs font-semibold text-sky-200">
            {indexedCount}
          </span>
        </button>

        <button
          type="button"
          onClick={() => {
            setActiveTab('settings');
            setMobileMenuOpen(false);
          }}
          className={`w-full flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl text-sm font-medium transition cursor-pointer ${
            activeTab === 'settings'
              ? 'bg-[#002C5F] text-white shadow-sm border border-white/15'
              : 'text-slate-300 hover:bg-white/5 hover:text-white'
          }`}
        >
          <Settings className="w-4 h-4 text-[#00AAD2]" />
          AI &amp; RAG Settings
        </button>
      </div>

      {/* Conversations List */}
      <div className="px-3 pt-2 pb-2 flex items-center justify-between border-t border-white/10">
        <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 px-1">
          Consultations
        </span>
        <button
          type="button"
          onClick={handleNewConversation}
          className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-[#00AAD2]/20 hover:bg-[#00AAD2]/30 text-sky-200 text-xs font-semibold transition cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" />
          New
        </button>
      </div>

      <div className="flex-1 overflow-y-auto px-3 space-y-1 pb-3">
        {conversations.length === 0 ? (
          <p className="text-xs text-slate-400 px-2 py-3">
            No saved consultations yet. Ask a question to start one.
          </p>
        ) : (
          conversations.map((c) => {
            const isActive = activeTab === 'chat' && activeConversationId === c.id;
            return (
              <div
                key={c.id}
                onClick={() => {
                  setActiveConversationId(c.id);
                  setActiveTab('chat');
                  setMobileMenuOpen(false);
                }}
                className={`group flex items-center justify-between gap-2 px-3 py-2 rounded-xl text-xs cursor-pointer transition ${
                  isActive
                    ? 'bg-white/15 text-white font-semibold'
                    : 'text-slate-300 hover:bg-white/5 hover:text-white'
                }`}
              >
                <span className="truncate">{c.title}</span>
                <button
                  type="button"
                  onClick={(e) => handleDeleteConversation(e, c.id)}
                  title="Delete conversation"
                  className="opacity-0 group-hover:opacity-100 p-1 rounded hover:bg-white/10 text-slate-300 hover:text-rose-300 transition cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            );
          })
        )}
      </div>

      {/* User Footer */}
      <div className="p-3.5 border-t border-white/10 bg-black/20 flex items-center justify-between gap-2">
        <div className="min-w-0">
          <p className="text-xs font-semibold text-white truncate">{user.name}</p>
          <p className="text-[11px] text-slate-400 truncate">{user.email}</p>
        </div>
        <button
          type="button"
          onClick={handleSignOut}
          title="Sign Out"
          className="p-2 rounded-lg text-slate-300 hover:text-white hover:bg-white/10 transition cursor-pointer"
        >
          <LogOut className="w-4 h-4" />
        </button>
      </div>
    </div>
  );

  return (
    <div className="h-screen flex bg-slate-50 overflow-hidden">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block shrink-0">{sidebarContent}</aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="relative z-10">{sidebarContent}</div>
          <div
            className="flex-1 bg-slate-950/55"
            onClick={() => setMobileMenuOpen(false)}
          />
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0 h-full overflow-hidden">
        {/* Mobile Top Bar */}
        <header className="lg:hidden bg-[#001D3D] text-white px-4 py-3 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="p-1.5 rounded-lg hover:bg-white/10"
            >
              <Menu className="w-5 h-5" />
            </button>
            <span className="font-bold text-sm">Hyundai AI Consultant</span>
          </div>
          <span className="text-xs text-sky-200">{indexedCount} brochures</span>
        </header>

        <main className="flex-1 overflow-y-auto">
          {activeTab === 'chat' && (
            <ChatView
              documents={documents}
              activeConversationId={activeConversationId}
              onConversationChange={setActiveConversationId}
              onRefreshConversations={loadWorkspaceData}
              onOpenDocuments={() => setActiveTab('documents')}
            />
          )}

          {activeTab === 'documents' && (
            <DocumentsView documents={documents} onRefresh={loadWorkspaceData} />
          )}

          {activeTab === 'settings' && <SettingsView />}
        </main>
      </div>
    </div>
  );
}
