import { useEffect, useRef, useState } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import {
  BookOpen,
  Bot,
  FileText,
  Filter,
  Loader2,
  Send,
  ShieldCheck,
  Sparkles,
  User,
  X,
} from 'lucide-react';
import { api } from '../api';

const QUICK_PROMPTS = [
  {
    label: 'CRETA Electric Specs & Range',
    prompt: 'Provide a structured feature list for the Hyundai CRETA Electric covering battery packs, range, charging, ADAS, V2L, comfort, and technology.',
  },
  {
    label: 'CRETA vs CRETA Electric',
    prompt: 'Compare the Hyundai CRETA and Hyundai CRETA Electric across powertrain/battery, safety, comfort, technology, and variants.',
  },
  {
    label: 'CRETA vs CRETA N Line',
    prompt: 'Compare the Hyundai CRETA and Hyundai CRETA N Line across engine specifications, performance, safety, interior styling, and trims.',
  },
  {
    label: 'BAYON Variants (HX 2 – HX 10)',
    prompt: 'Compare across the Hyundai BAYON variants (HX 2, HX 3, HX 5, HX 6, HX 8, and HX 10) including ADAS Level 2 Pro and ccNC tech.',
  },
  {
    label: 'BAYON vs i20 Recommendation',
    prompt: 'Should I choose the Hyundai BAYON or Hyundai i20 for city commuting and weekend highway travel? Compare engine, safety, comfort, technology, and boot space.',
  },
];

export default function ChatView({
  documents,
  activeConversationId,
  onConversationChange,
  onRefreshConversations,
  onOpenDocuments,
}) {
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [loadingMessages, setLoadingMessages] = useState(false);
  const [selectedDocIds, setSelectedDocIds] = useState([]);
  const [showFilter, setShowFilter] = useState(false);
  const [inspectedSource, setInspectedSource] = useState(null);
  const [error, setError] = useState('');
  const bottomRef = useRef(null);

  const indexedDocs = documents.filter((d) => d.status === 'indexed');

  useEffect(() => {
    if (!activeConversationId) {
      setMessages([]);
      return;
    }

    let cancelled = false;
    setLoadingMessages(true);
    api
      .getMessages(activeConversationId)
      .then((data) => {
        if (!cancelled) {
          setMessages(data.messages || []);
        }
      })
      .catch((err) => {
        if (!cancelled) setError(err.message);
      })
      .finally(() => {
        if (!cancelled) setLoadingMessages(false);
      });

    return () => {
      cancelled = true;
    };
  }, [activeConversationId]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, sending]);

  const toggleDocFilter = (docId) => {
    setSelectedDocIds((prev) =>
      prev.includes(docId) ? prev.filter((id) => id !== docId) : [...prev, docId]
    );
  };

  const handleSend = async (overrideText = null) => {
    const text = (overrideText ?? input).trim();
    if (!text || sending) return;

    setError('');
    if (!overrideText) setInput('');
    setSending(true);

    const optimisticUser = {
      id: `temp-${Date.now()}`,
      role: 'user',
      content: text,
      sources: [],
    };
    setMessages((prev) => [...prev, optimisticUser]);

    try {
      const res = await api.askConsultant({
        conversationId: activeConversationId,
        message: text,
        documentIds: selectedDocIds.length > 0 ? selectedDocIds : null,
      });

      if (!activeConversationId && res.conversation?.id) {
        onConversationChange(res.conversation.id);
      }
      await onRefreshConversations();

      setMessages((prev) => [
        ...prev.filter((m) => m.id !== optimisticUser.id),
        res.userMessage,
        res.assistantMessage,
      ]);
    } catch (err) {
      setMessages((prev) => prev.filter((m) => m.id !== optimisticUser.id));
      setError(err.message || 'Failed to get response.');
    } finally {
      setSending(false);
    }
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  return (
    <div className="flex flex-col h-full bg-slate-50 relative">
      {/* Chat Header */}
      <div className="bg-white border-b border-slate-200 px-5 py-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-xl bg-[#002C5F] text-white flex items-center justify-center">
            <Bot className="w-4 h-4" />
          </div>
          <div>
            <h2 className="text-sm font-bold text-slate-900">Hyundai Automotive Consultant</h2>
            <p className="text-xs text-slate-500 flex items-center gap-1">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
              Grounded in {indexedDocs.length} indexed PDF brochure(s)
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setShowFilter((s) => !s)}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border transition cursor-pointer ${
              selectedDocIds.length > 0 || showFilter
                ? 'bg-sky-50 border-sky-300 text-[#002C5F]'
                : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
            }`}
          >
            <Filter className="w-3.5 h-3.5" />
            {selectedDocIds.length > 0
              ? `${selectedDocIds.length} Brochure(s) Selected`
              : 'All Brochures'}
          </button>
        </div>
      </div>

      {/* Brochure Scope Filter Bar */}
      {showFilter && (
        <div className="bg-sky-50/70 border-b border-sky-200 px-5 py-2.5 flex flex-wrap items-center gap-2">
          <span className="text-xs font-semibold text-[#002C5F] mr-1">Filter retrieval scope:</span>
          {indexedDocs.length === 0 ? (
            <span className="text-xs text-slate-500">No indexed brochures available.</span>
          ) : (
            indexedDocs.map((doc) => {
              const active = selectedDocIds.includes(doc.id);
              return (
                <button
                  key={doc.id}
                  type="button"
                  onClick={() => toggleDocFilter(doc.id)}
                  className={`px-2.5 py-1 rounded-full text-xs font-medium border transition cursor-pointer ${
                    active
                      ? 'bg-[#002C5F] text-white border-[#002C5F]'
                      : 'bg-white text-slate-700 border-slate-300 hover:border-[#002C5F]'
                  }`}
                >
                  {doc.vehicle_model} ({doc.original_name})
                </button>
              );
            })
          )}
          {selectedDocIds.length > 0 && (
            <button
              type="button"
              onClick={() => setSelectedDocIds([])}
              className="text-xs font-semibold text-sky-700 underline ml-1 cursor-pointer"
            >
              Reset
            </button>
          )}
        </div>
      )}

      {/* Messages Area */}
      <div className="flex-1 overflow-y-auto px-4 sm:px-6 py-6">
        <div className="max-w-4xl mx-auto space-y-6">
          {indexedDocs.length === 0 && (
            <div className="rounded-2xl bg-amber-50 border border-amber-200 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="text-sm text-amber-900">
                <p className="font-semibold">No Hyundai brochures are indexed yet.</p>
                <p className="text-xs text-amber-800 mt-0.5">
                  Upload PDF brochures or load the sample CRETA Electric, CRETA N Line, CRETA, BAYON, and i20 brochures first.
                </p>
              </div>
              <button
                type="button"
                onClick={onOpenDocuments}
                className="px-3.5 py-2 rounded-xl bg-amber-900 text-white text-xs font-semibold hover:bg-amber-800 transition shrink-0 cursor-pointer"
              >
                Go to Document Management
              </button>
            </div>
          )}

          {loadingMessages ? (
            <div className="py-16 flex items-center justify-center gap-2 text-sm text-slate-500">
              <Loader2 className="w-4 h-4 animate-spin" /> Loading conversation...
            </div>
          ) : messages.length === 0 ? (
            <div className="py-6 sm:py-10 space-y-6">
              <div className="text-center max-w-2xl mx-auto">
                <div className="mx-auto w-12 h-12 rounded-2xl bg-[#002C5F] text-white flex items-center justify-center mb-3 shadow-md">
                  <Sparkles className="w-6 h-6 text-[#00AAD2]" />
                </div>
                <h3 className="text-xl font-bold text-slate-900">
                  How can I help your Hyundai consultation today?
                </h3>
                <p className="text-sm text-slate-600 mt-1.5">
                  Ask about specifications, trim variants, side-by-side comparisons, or customer recommendations.
                  Every claim is retrieved directly from your indexed brochures.
                </p>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                {QUICK_PROMPTS.map((qp) => (
                  <button
                    key={qp.label}
                    type="button"
                    onClick={() => handleSend(qp.prompt)}
                    className="text-left p-4 rounded-2xl bg-white border border-slate-200 hover:border-[#00AAD2] hover:shadow-md transition group cursor-pointer"
                  >
                    <p className="text-xs font-bold text-[#002C5F] uppercase tracking-wider group-hover:text-[#00AAD2]">
                      {qp.label}
                    </p>
                    <p className="text-sm text-slate-700 mt-1 line-clamp-2">{qp.prompt}</p>
                  </button>
                ))}
              </div>
            </div>
          ) : (
            messages.map((msg) => (
              <div
                key={msg.id}
                className={`flex gap-3 ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
              >
                {msg.role === 'assistant' && (
                  <div className="w-8 h-8 rounded-xl bg-[#002C5F] text-white flex items-center justify-center shrink-0 mt-1">
                    <Bot className="w-4 h-4" />
                  </div>
                )}

                <div
                  className={`max-w-[88%] sm:max-w-[82%] rounded-2xl px-4 py-3.5 shadow-xs ${
                    msg.role === 'user'
                      ? 'bg-[#002C5F] text-white rounded-tr-sm'
                      : 'bg-white border border-slate-200 text-slate-800 rounded-tl-sm'
                  }`}
                >
                  {msg.role === 'user' ? (
                    <p className="text-sm whitespace-pre-wrap leading-relaxed">{msg.content}</p>
                  ) : (
                    <div>
                      <div className="markdown-body text-sm">
                        <ReactMarkdown remarkPlugins={[remarkGfm]}>{msg.content}</ReactMarkdown>
                      </div>

                      {Array.isArray(msg.sources) && msg.sources.length > 0 && (
                        <div className="mt-4 pt-3 border-t border-slate-100">
                          <p className="text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-2 flex items-center gap-1">
                            <BookOpen className="w-3.5 h-3.5 text-[#00AAD2]" />
                            Retrieved Brochure Sources ({msg.sources.length})
                          </p>
                          <div className="flex flex-wrap gap-1.5">
                            {msg.sources.slice(0, 8).map((src, idx) => (
                              <button
                                key={`${src.chunkId}-${idx}`}
                                type="button"
                                onClick={() => setInspectedSource(src)}
                                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-sky-50 border border-slate-200 hover:border-sky-300 text-xs text-slate-700 transition cursor-pointer"
                              >
                                <FileText className="w-3 h-3 text-[#002C5F]" />
                                <span className="font-medium">{src.vehicleModel}</span>
                                <span className="text-slate-500">p.{src.pageNumber}</span>
                              </button>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </div>

                {msg.role === 'user' && (
                  <div className="w-8 h-8 rounded-xl bg-slate-200 text-slate-700 flex items-center justify-center shrink-0 mt-1">
                    <User className="w-4 h-4" />
                  </div>
                )}
              </div>
            ))
          )}

          {sending && (
            <div className="flex gap-3 justify-start">
              <div className="w-8 h-8 rounded-xl bg-[#002C5F] text-white flex items-center justify-center shrink-0">
                <Bot className="w-4 h-4" />
              </div>
              <div className="bg-white border border-slate-200 rounded-2xl rounded-tl-sm px-4 py-3 text-sm text-slate-600 flex items-center gap-2">
                <Loader2 className="w-4 h-4 animate-spin text-[#00AAD2]" />
                Searching Hyundai brochures &amp; synthesizing grounded response...
              </div>
            </div>
          )}

          {error && (
            <div className="rounded-xl bg-rose-50 border border-rose-200 px-4 py-2.5 text-sm text-rose-700">
              {error}
            </div>
          )}

          <div ref={bottomRef} />
        </div>
      </div>

      {/* Input Composer */}
      <div className="bg-white border-t border-slate-200 px-4 sm:px-6 py-3.5">
        <div className="max-w-4xl mx-auto">
          <div className="flex items-end gap-2 bg-slate-50 border border-slate-300 rounded-2xl p-2 focus-within:ring-2 focus-within:ring-[#00AAD2] focus-within:border-transparent">
            <textarea
              rows={1}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="Ask about CRETA Electric range, CRETA vs CRETA N Line, BAYON HX variants, BAYON vs i20, or customer recommendations..."
              className="flex-1 bg-transparent px-2.5 py-1.5 text-sm text-slate-900 placeholder:text-slate-400 resize-none focus:outline-none max-h-36"
            />
            <button
              type="button"
              onClick={() => handleSend()}
              disabled={!input.trim() || sending}
              className="p-2.5 rounded-xl bg-[#002C5F] hover:bg-[#001F44] text-white disabled:opacity-40 transition cursor-pointer shrink-0"
            >
              <Send className="w-4 h-4" />
            </button>
          </div>
          <p className="text-[11px] text-slate-400 mt-1.5 text-center">
            Press Enter to send, Shift+Enter for a new line &bull; Responses never invent specifications outside indexed PDFs.
          </p>
        </div>
      </div>

      {/* Source Excerpt Modal */}
      {inspectedSource && (
        <div className="fixed inset-0 z-50 bg-slate-950/55 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-xl overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between bg-[#002C5F] text-white">
              <div>
                <h3 className="font-bold text-sm">{inspectedSource.documentName}</h3>
                <p className="text-xs text-sky-200">
                  {inspectedSource.vehicleModel} &bull; Page {inspectedSource.pageNumber} &bull;{' '}
                  {inspectedSource.sectionTitle}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setInspectedSource(null)}
                className="p-1 rounded-lg hover:bg-white/10 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-5 space-y-3">
              <div className="text-xs text-slate-500 flex items-center justify-between">
                <span>Retrieved Brochure Passage</span>
                <span className="px-2 py-0.5 rounded bg-sky-50 text-[#002C5F] font-semibold">
                  Relevance Score: {(inspectedSource.score * 100).toFixed(0)}%
                </span>
              </div>
              <pre className="whitespace-pre-wrap font-sans text-sm text-slate-800 bg-slate-50 border border-slate-200 rounded-xl p-4 leading-relaxed max-h-80 overflow-y-auto">
                {inspectedSource.excerpt}
              </pre>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
