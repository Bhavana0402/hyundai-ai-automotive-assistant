import { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Eye,
  FileText,
  Layers,
  Loader2,
  RefreshCw,
  Sparkles,
  Trash2,
  UploadCloud,
  X,
} from 'lucide-react';
import { api } from '../api';

const VEHICLE_OPTIONS = [
  'Auto-detect',
  'Hyundai CRETA Electric',
  'Hyundai CRETA N Line',
  'Hyundai CRETA',
  'Hyundai BAYON',
  'Hyundai i20',
  'Hyundai Alcazar',
  'Hyundai Aura',
  'Hyundai Verna',
  'Hyundai Venue',
  'Hyundai Exter',
  'Hyundai Tucson',
  'Hyundai Grand i10 Nios',
  'Hyundai Ioniq 5',
];

function formatBytes(bytes) {
  if (!bytes) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function formatDate(iso) {
  if (!iso) return '—';
  const normalized = iso.includes('T') ? iso : `${iso.replace(' ', 'T')}Z`;
  const d = new Date(normalized);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString(undefined, {
    dateStyle: 'medium',
    timeStyle: 'short',
  });
}

export default function DocumentsView({ documents, onRefresh }) {
  const [selectedModel, setSelectedModel] = useState('Auto-detect');
  const [uploading, setUploading] = useState(false);
  const [seeding, setSeeding] = useState(false);
  const [dragActive, setDragActive] = useState(false);
  const [feedback, setFeedback] = useState(null);
  const [pdfPreviewDoc, setPdfPreviewDoc] = useState(null);
  const [chunksModal, setChunksModal] = useState(null);
  const [loadingChunks, setLoadingChunks] = useState(false);
  const fileInputRef = useRef(null);

  // Poll automatically while any document is processing
  useEffect(() => {
    const hasPending = documents.some((d) => d.status === 'processing' || d.status === 'pending');
    if (!hasPending) return undefined;
    const timer = setInterval(() => {
      onRefresh();
    }, 1500);
    return () => clearInterval(timer);
  }, [documents, onRefresh]);

  const handleFiles = async (fileList) => {
    const files = Array.from(fileList || []).filter(
      (f) => f.type === 'application/pdf' || f.name.toLowerCase().endsWith('.pdf')
    );
    if (files.length === 0) {
      setFeedback({ type: 'error', text: 'Please select valid PDF (.pdf) files.' });
      return;
    }

    setUploading(true);
    setFeedback(null);
    try {
      const res = await api.uploadDocuments(files, selectedModel);
      setFeedback({ type: 'success', text: res.message });
      await onRefresh();
    } catch (err) {
      setFeedback({ type: 'error', text: err.message });
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleSeedSamples = async () => {
    setSeeding(true);
    setFeedback(null);
    try {
      const res = await api.seedSampleBrochures();
      setFeedback({ type: 'success', text: res.message });
      await onRefresh();
    } catch (err) {
      setFeedback({ type: 'error', text: err.message });
    } finally {
      setSeeding(false);
    }
  };

  const handleInspectChunks = async (doc) => {
    setLoadingChunks(true);
    setChunksModal({ document: doc, chunks: [] });
    try {
      const data = await api.getDocumentDetail(doc.id);
      setChunksModal(data);
    } catch (err) {
      setFeedback({ type: 'error', text: err.message });
      setChunksModal(null);
    } finally {
      setLoadingChunks(false);
    }
  };

  const handleReindex = async (docId) => {
    try {
      await api.reindexDocument(docId);
      setFeedback({ type: 'success', text: 'Brochure re-indexed successfully.' });
      await onRefresh();
    } catch (err) {
      setFeedback({ type: 'error', text: err.message });
    }
  };

  const handleDelete = async (doc) => {
    if (!window.confirm(`Delete "${doc.original_name}" and remove its indexed RAG chunks?`)) {
      return;
    }
    try {
      await api.deleteDocument(doc.id);
      setFeedback({ type: 'success', text: `Deleted ${doc.original_name}.` });
      await onRefresh();
    } catch (err) {
      setFeedback({ type: 'error', text: err.message });
    }
  };

  const statusBadge = (doc) => {
    if (doc.status === 'indexed') {
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
          <CheckCircle2 className="w-3.5 h-3.5" />
          Indexed
        </span>
      );
    }
    if (doc.status === 'processing' || doc.status === 'pending') {
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-amber-50 text-amber-700 border border-amber-200">
          <Loader2 className="w-3.5 h-3.5 animate-spin" />
          Processing
        </span>
      );
    }
    return (
      <span
        title={doc.error_message || 'Indexing failed'}
        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-rose-50 text-rose-700 border border-rose-200"
      >
        <AlertCircle className="w-3.5 h-3.5" />
        Failed
      </span>
    );
  };

  return (
    <div className="p-5 sm:p-8 max-w-6xl mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Brochure Document Management</h1>
          <p className="text-sm text-slate-600 mt-1">
            Upload Hyundai PDF brochures. Pages are automatically extracted, chunked, and indexed for RAG retrieval.
          </p>
        </div>

        <button
          type="button"
          onClick={handleSeedSamples}
          disabled={seeding}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-sky-50 hover:bg-sky-100 text-[#002C5F] border border-sky-200 text-sm font-semibold transition disabled:opacity-60 cursor-pointer shrink-0"
        >
          {seeding ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : (
            <Sparkles className="w-4 h-4 text-[#00AAD2]" />
          )}
          {seeding ? 'Loading Sample Brochures...' : 'Load Sample Hyundai Brochures'}
        </button>
      </div>

      {feedback && (
        <div
          className={`rounded-xl px-4 py-3 text-sm flex items-center justify-between border ${
            feedback.type === 'error'
              ? 'bg-rose-50 border-rose-200 text-rose-700'
              : 'bg-emerald-50 border-emerald-200 text-emerald-800'
          }`}
        >
          <span>{feedback.text}</span>
          <button type="button" onClick={() => setFeedback(null)} className="p-1 cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Upload Card */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 sm:p-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
          <h2 className="text-sm font-bold text-slate-800 uppercase tracking-wider">
            Upload PDF Brochure
          </h2>
          <div className="flex items-center gap-2">
            <label className="text-xs font-semibold text-slate-600">Vehicle Model:</label>
            <select
              value={selectedModel}
              onChange={(e) => setSelectedModel(e.target.value)}
              className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#00AAD2]"
            >
              {VEHICLE_OPTIONS.map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div
          onDragOver={(e) => {
            e.preventDefault();
            setDragActive(true);
          }}
          onDragLeave={() => setDragActive(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragActive(false);
            handleFiles(e.dataTransfer.files);
          }}
          onClick={() => fileInputRef.current?.click()}
          className={`border-2 border-dashed rounded-xl p-8 text-center cursor-pointer transition ${
            dragActive
              ? 'border-[#00AAD2] bg-sky-50'
              : 'border-slate-300 hover:border-[#002C5F] hover:bg-slate-50'
          }`}
        >
          <input
            ref={fileInputRef}
            type="file"
            accept=".pdf,application/pdf"
            multiple
            className="hidden"
            onChange={(e) => handleFiles(e.target.files)}
          />
          <div className="mx-auto w-12 h-12 rounded-full bg-[#002C5F]/10 text-[#002C5F] flex items-center justify-center mb-3">
            {uploading ? (
              <Loader2 className="w-6 h-6 animate-spin" />
            ) : (
              <UploadCloud className="w-6 h-6" />
            )}
          </div>
          <p className="text-sm font-semibold text-slate-800">
            {uploading
              ? 'Uploading and queuing brochure...'
              : 'Drag & drop Hyundai PDF brochures here, or click to browse'}
          </p>
          <p className="text-xs text-slate-500 mt-1">
            Supports multiple PDF files (up to 25 MB each) &bull; Automatically extracted and indexed
          </p>
        </div>
      </div>

      {/* Documents List */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <FileText className="w-4 h-4 text-[#002C5F]" />
            <h2 className="font-bold text-slate-900 text-sm">
              Uploaded Brochures ({documents.length})
            </h2>
          </div>
          <button
            type="button"
            onClick={onRefresh}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-[#002C5F] cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Refresh
          </button>
        </div>

        {documents.length === 0 ? (
          <div className="p-10 text-center">
            <p className="text-sm font-semibold text-slate-700">No brochures uploaded yet</p>
            <p className="text-xs text-slate-500 mt-1">
              Upload a Hyundai PDF brochure above or click &ldquo;Load Sample Hyundai Brochures&rdquo; to populate CRETA Electric, CRETA N Line, CRETA, BAYON, and i20 brochures.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600 uppercase tracking-wider">
                  <th className="py-3 px-5">Document Name</th>
                  <th className="py-3 px-4">Vehicle Model</th>
                  <th className="py-3 px-4">Upload Date</th>
                  <th className="py-3 px-4">Index Info</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {documents.map((doc) => (
                  <tr key={doc.id} className="hover:bg-slate-50/80 transition">
                    <td className="py-3.5 px-5">
                      <div className="font-semibold text-slate-900">{doc.original_name}</div>
                      <div className="text-xs text-slate-500">{formatBytes(doc.file_size)}</div>
                      {doc.status === 'failed' && doc.error_message && (
                        <div className="text-xs text-rose-600 mt-0.5">{doc.error_message}</div>
                      )}
                    </td>
                    <td className="py-3.5 px-4">
                      <span className="inline-flex items-center px-2.5 py-1 rounded-lg bg-[#002C5F]/10 text-[#002C5F] text-xs font-semibold">
                        {doc.vehicle_model}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-xs text-slate-600 whitespace-nowrap">
                      {formatDate(doc.created_at)}
                    </td>
                    <td className="py-3.5 px-4 text-xs text-slate-600 whitespace-nowrap">
                      {doc.page_count} pages &bull; {doc.chunk_count} chunks
                    </td>
                    <td className="py-3.5 px-4 whitespace-nowrap">{statusBadge(doc)}</td>
                    <td className="py-3.5 px-5 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => setPdfPreviewDoc(doc)}
                          title="View PDF Brochure"
                          className="p-2 rounded-lg text-slate-600 hover:text-[#002C5F] hover:bg-slate-100 transition cursor-pointer"
                        >
                          <Eye className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleInspectChunks(doc)}
                          title="Inspect Indexed RAG Chunks"
                          className="p-2 rounded-lg text-slate-600 hover:text-[#002C5F] hover:bg-slate-100 transition cursor-pointer"
                        >
                          <Layers className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleReindex(doc.id)}
                          title="Re-index Brochure"
                          className="p-2 rounded-lg text-slate-600 hover:text-[#002C5F] hover:bg-slate-100 transition cursor-pointer"
                        >
                          <RefreshCw className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(doc)}
                          title="Delete Brochure"
                          className="p-2 rounded-lg text-slate-600 hover:text-rose-600 hover:bg-rose-50 transition cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Inline PDF Viewer Modal */}
      {pdfPreviewDoc && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-5xl h-[85vh] flex flex-col overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
              <div>
                <h3 className="font-bold text-slate-900 text-sm">{pdfPreviewDoc.original_name}</h3>
                <p className="text-xs text-slate-500">{pdfPreviewDoc.vehicle_model}</p>
              </div>
              <button
                type="button"
                onClick={() => setPdfPreviewDoc(null)}
                className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-600 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <iframe
              title={pdfPreviewDoc.original_name}
              src={api.getDocumentFileUrl(pdfPreviewDoc.id)}
              className="flex-1 w-full bg-slate-100"
            />
          </div>
        </div>
      )}

      {/* Chunks Inspector Modal */}
      {chunksModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-3xl max-h-[85vh] flex flex-col overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
              <div>
                <h3 className="font-bold text-slate-900 text-sm">
                  Indexed RAG Chunks &mdash; {chunksModal.document?.original_name}
                </h3>
                <p className="text-xs text-slate-500">
                  {chunksModal.document?.vehicle_model} &bull; {chunksModal.chunks?.length || 0} chunks
                </p>
              </div>
              <button
                type="button"
                onClick={() => setChunksModal(null)}
                className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-600 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-5 overflow-y-auto space-y-3 bg-slate-50">
              {loadingChunks ? (
                <div className="py-12 text-center text-slate-500 text-sm flex items-center justify-center gap-2">
                  <Loader2 className="w-4 h-4 animate-spin" /> Loading indexed chunks...
                </div>
              ) : (
                chunksModal.chunks.map((c) => (
                  <div
                    key={c.id}
                    className="bg-white rounded-xl border border-slate-200 p-4 text-xs space-y-2"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 text-slate-500">
                      <span className="font-semibold text-[#002C5F]">
                        Chunk #{c.chunk_index + 1} &bull; Page {c.page_number} &bull; {c.section_title}
                      </span>
                      <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-600">
                        {c.token_count} words &bull; {c.embedding_provider}
                      </span>
                    </div>
                    <pre className="whitespace-pre-wrap font-sans text-slate-700 leading-relaxed">
                      {c.content}
                    </pre>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
