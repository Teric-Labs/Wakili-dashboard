import axios from 'axios';

const API_URL = process.env.REACT_APP_BACKEND_URL || 'https://wakilibot-main-tum2.onrender.com';

const api = axios.create({
  baseURL: API_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

const AUTH_STORAGE_KEY = 'ctdru_staff_auth';

export const getStoredAuth = () => {
  try {
    const raw = localStorage.getItem(AUTH_STORAGE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
};

export const storeAuth = (authData) => {
  try {
    localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(authData));
  } catch {
    // Storage unavailable (e.g. private mode) - session just won't persist
    // across a reload, same as if nothing were stored at all.
  }
};

export const clearStoredAuth = () => {
  try {
    localStorage.removeItem(AUTH_STORAGE_KEY);
  } catch {
    // no-op, see storeAuth
  }
};

// Every dashboard endpoint is staff-only on the backend - attach the staff
// Bearer token to every request rather than per-call, and clear the stored
// session on a 401/403 so a stale/rejected token doesn't loop forever.
api.interceptors.request.use((config) => {
  const auth = getStoredAuth();
  if (auth?.access_token) {
    config.headers.Authorization = `Bearer ${auth.access_token}`;
  }
  return config;
});

// --- Dashboard Telemetry & Analytics ---
export const getDashboardOverview = async () => {
  const response = await api.get('/dashboard/overview');
  return response.data;
};

export const getCaseTypeAnalytics = async () => {
  const response = await api.get('/complaints/analytics/case-types');
  return response.data;
};

export const getFintechBreakdown = async () => {
  const response = await api.get('/complaints/analytics/fintech-breakdown');
  return response.data;
};

// --- Intake Channels Endpoints ---
export const getChannelsOverview = async () => {
  const response = await api.get('/channels/overview');
  return response.data;
};

export const getUssdLogs = async () => {
  const response = await api.get('/channels/ussd/logs');
  return response.data;
};

export const getSmsLogs = async () => {
  const response = await api.get('/channels/sms/logs');
  return response.data;
};

export const getIvrLogs = async () => {
  const response = await api.get('/channels/ivr/logs');
  return response.data;
};

export const getWebLogs = async () => {
  const response = await api.get('/channels/web/logs');
  return response.data;
};

export const getAppLogs = async () => {
  const response = await api.get('/channels/app/logs');
  return response.data;
};

// --- Wakilibot AI Insights Endpoints ---
export const getAiAgentOverview = async () => {
  const response = await api.get('/ai-agent/overview');
  return response.data;
};

export const getAiAgentIntentPrecision = async () => {
  const response = await api.get('/ai-agent/intent-precision');
  return response.data;
};

export const getAiAgentLanguages = async () => {
  const response = await api.get('/ai-agent/languages');
  return response.data;
};

export const getAiAgentSessions = async () => {
  const response = await api.get('/ai-agent/sessions');
  return response.data;
};

// --- Audit & Security Logs Endpoints ---
export const getAuditLogs = async () => {
  const response = await api.get('/audit/logs');
  return response.data;
};

export const getAuditOfficers = async () => {
  const response = await api.get('/audit/officers');
  return response.data;
};

export const getAuditStats = async () => {
  const response = await api.get('/audit/stats');
  return response.data;
};

// --- Observability / System Health Endpoints ---
// The backend aggregates its own request metrics with the agent's, so the
// dashboard only talks to one service. Traces are keyed by the X-Request-ID
// returned in every response header.
export const getObservabilitySummary = async (windowSeconds = 3600) => {
  const response = await api.get(`/observability/summary?window_seconds=${windowSeconds}`);
  return response.data;
};

export const getObservabilityLogs = async (params = {}) => {
  const { service, level, q, limit = 100 } = params;
  const query = new URLSearchParams();
  if (service && service !== 'all') query.set('service', service);
  if (level && level !== 'all') query.set('level', level);
  if (q) query.set('q', q);
  query.set('limit', String(limit));
  const response = await api.get(`/observability/logs?${query.toString()}`);
  return response.data;
};

export const getObservabilityTrace = async (requestId) => {
  const response = await api.get(`/observability/traces/${encodeURIComponent(requestId)}`);
  return response.data;
};

// --- Synthetic monitors (active per-channel probes + alerting) ---
export const getMonitors = async () => {
  const response = await api.get('/monitors');
  return response.data;
};

export const getMonitorIncidents = async (limit = 50) => {
  const response = await api.get(`/monitors/incidents?limit=${limit}`);
  return response.data;
};

export const runMonitorNow = async (monitorId) => {
  const response = await api.post(`/monitors/${encodeURIComponent(monitorId)}/run`);
  return response.data;
};

export const sendMonitorTestAlert = async () => {
  const response = await api.post('/monitors/test-alert');
  return response.data;
};

// --- Complaints Endpoints ---
export const getComplaints = async (params = {}) => {
  const { status, company_name, page = 1, page_size = 50 } = params;
  let url = `/complaints?page=${page}&page_size=${page_size}`;
  if (status) url += `&status=${status}`;
  if (company_name) url += `&company_name=${encodeURIComponent(company_name)}`;
  const response = await api.get(url);
  return response.data;
};

export const createComplaint = async (data) => {
  const response = await api.post('/complaints', data);
  return response.data;
};

export const getComplaintStatus = async (complaintId) => {
  const response = await api.get(`/complaints/${complaintId}/status`);
  return response.data;
};

export const updateComplaint = async (complaintId, data) => {
  const response = await api.put(`/complaints/${complaintId}`, data);
  return response.data;
};

export const getComplaintEvidence = async (complaintId) => {
  const response = await api.get(`/complaints/${complaintId}/evidence`);
  return response.data;
};

export const refreshComplaintEvidenceLink = async (complaintId) => {
  const response = await api.post(`/complaints/${complaintId}/evidence-link`);
  return response.data;
};

// --- Incidents Endpoints ---
export const getIncidents = async (params = {}) => {
  const { status, product_service, page = 1, page_size = 50 } = params;
  let url = `/incidents?page=${page}&page_size=${page_size}`;
  if (status) url += `&status=${status}`;
  if (product_service) url += `&product_service=${encodeURIComponent(product_service)}`;
  const response = await api.get(url);
  return response.data;
};

export const createIncident = async (data) => {
  const response = await api.post('/incidents', data);
  return response.data;
};

export const getIncidentStatus = async (incidentId) => {
  const response = await api.get(`/incidents/${incidentId}/status`);
  return response.data;
};

export const updateIncident = async (incidentId, data) => {
  const response = await api.put(`/incidents/${incidentId}`, data);
  return response.data;
};

// --- Escalations Endpoints ---
// A conversation the Wakilibot-agent's guardrail layer couldn't handle
// (low confidence, unmapped intent, refusal, ...) lands here for a CTDR-U
// officer to review. Creation is done by the agent itself, not this UI.
export const getEscalations = async (params = {}) => {
  const { status, page = 1, page_size = 50 } = params;
  let url = `/escalations?page=${page}&page_size=${page_size}`;
  if (status) url += `&status=${status}`;
  const response = await api.get(url);
  return response.data;
};

export const getEscalation = async (escalationId) => {
  const response = await api.get(`/escalations/${escalationId}`);
  return response.data;
};

export const updateEscalation = async (escalationId, data) => {
  const response = await api.put(`/escalations/${escalationId}`, data);
  return response.data;
};

// --- Compliance Endpoints ---
export const getPiiComplianceStats = async () => {
  const response = await api.get('/dashboard/pii-compliance');
  return response.data;
};

// --- Documents Management Endpoints ---
export const getDocuments = async (params = {}) => {
  const { page = 1, page_size = 20, category, search, sort_by = 'upload_date', sort_order = 'desc' } = params;
  let url = `/documents?page=${page}&page_size=${page_size}&sort_by=${sort_by}&sort_order=${sort_order}`;
  if (category && category !== 'all') url += `&category=${category}`;
  if (search) url += `&search=${encodeURIComponent(search)}`;
  const response = await api.get(url);
  return response.data;
};

export const getDocumentById = async (documentId) => {
  const response = await api.get(`/documents/${documentId}`);
  return response.data;
};

export const uploadDocument = async (formData) => {
  const response = await api.post('/documents/upload', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });
  return response.data;
};

export const updateDocument = async (documentId, data) => {
  const response = await api.put(`/documents/${documentId}`, data);
  return response.data;
};

export const deleteDocument = async (documentId) => {
  const auth = getStoredAuth();
  const userId = auth?.user?.user_id || auth?.user_id || '';
  const body = new URLSearchParams();
  if (userId) body.append('user_id', userId);
  const response = await api.delete(`/documents/${documentId}`, {
    data: body,
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
  });
  return response.data;
};

export const resyncDocumentKnowledge = async (documentId) => {
  const response = await api.post(`/documents/${documentId}/resync-kb`);
  return response.data;
};

export const getDocumentStats = async () => {
  const response = await api.get('/documents/stats/overview');
  return response.data;
};

/** Prefer durable public R2 URL from Firestore; fall back to API download. */
export const downloadDocument = (documentId, fileUrl) => {
  if (fileUrl && /^https?:\/\//i.test(fileUrl)) {
    return fileUrl;
  }
  return `${API_URL}/documents/download/${documentId}`;
};

// --- Authentication & User Endpoints ---
export const registerUser = async (data) => {
  const response = await api.post('/auth/register', data);
  return response.data;
};

export const loginUser = async (data) => {
  const response = await api.post('/auth/login', data);
  return response.data;
};

export const getUserProfile = async (userId) => {
  const response = await api.get(`/auth/user/${userId}`);
  return response.data;
};

export const resetPassword = async (data) => {
  const response = await api.post('/auth/reset-password', data);
  return response.data;
};

// Error Interceptor
api.interceptors.response.use(
  (response) => response,
  (error) => {
    console.error('API Error:', error.response || error.message);
    if (error.response?.status === 401) {
      clearStoredAuth();
    }
    return Promise.reject(error);
  }
);

export default api;