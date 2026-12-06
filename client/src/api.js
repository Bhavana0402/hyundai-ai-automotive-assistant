const TOKEN_KEY = 'hyundai_rag_token';

export function getStoredToken() {
  return localStorage.getItem(TOKEN_KEY) || '';
}

export function setStoredToken(token) {
  if (token) {
    localStorage.setItem(TOKEN_KEY, token);
  } else {
    localStorage.removeItem(TOKEN_KEY);
  }
}

async function request(path, options = {}) {
  const token = getStoredToken();
  const headers = { ...(options.headers || {}) };

  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  if (!(options.body instanceof FormData) && !headers['Content-Type']) {
    headers['Content-Type'] = 'application/json';
  }

  const res = await fetch(path, {
    ...options,
    headers,
  });

  const isJson = (res.headers.get('content-type') || '').includes('application/json');
  const data = isJson ? await res.json() : null;

  if (!res.ok) {
    const error = new Error(data?.error || `Request failed (${res.status})`);
    error.status = res.status;
    throw error;
  }

  return data;
}

export const api = {
  login: (email, password) =>
    request('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    }),
  register: (name, email, password) =>
    request('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify({ name, email, password }),
    }),
  me: () => request('/api/auth/me'),

  getDocuments: () => request('/api/documents'),
  uploadDocuments: (files, vehicleModel) => {
    const formData = new FormData();
    formData.append('vehicleModel', vehicleModel);
    for (const file of files) {
      formData.append('files', file);
    }
    return request('/api/documents/upload', {
      method: 'POST',
      body: formData,
    });
  },
  seedSampleBrochures: () =>
    request('/api/documents/seed-samples', { method: 'POST' }),
  getDocumentDetail: (id) => request(`/api/documents/${id}`),
  getDocumentFileUrl: (id) => `/api/documents/${id}/file?token=${encodeURIComponent(getStoredToken())}`,
  reindexDocument: (id) =>
    request(`/api/documents/${id}/reindex`, { method: 'POST' }),
  deleteDocument: (id) =>
    request(`/api/documents/${id}`, { method: 'DELETE' }),

  getConversations: () => request('/api/chat/conversations'),
  createConversation: (title) =>
    request('/api/chat/conversations', {
      method: 'POST',
      body: JSON.stringify({ title }),
    }),
  getMessages: (conversationId) =>
    request(`/api/chat/conversations/${conversationId}/messages`),
  deleteConversation: (conversationId) =>
    request(`/api/chat/conversations/${conversationId}`, { method: 'DELETE' }),
  askConsultant: (payload) =>
    request('/api/chat/ask', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  getSettings: () => request('/api/settings'),
  updateSettings: (payload) =>
    request('/api/settings', {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),
};
