const BASE = (import.meta.env.VITE_API_URL || 'http://localhost:3000').replace(/\/$/, '');
const KEY = 'eseason_staff';

export const session = {
  get() { try { return JSON.parse(sessionStorage.getItem(KEY)); } catch { return null; } },
  set(v) { sessionStorage.setItem(KEY, JSON.stringify(v)); },
  clear() { sessionStorage.removeItem(KEY); },
};

export class ApiError extends Error {
  constructor(status, code, message, details) { super(message); this.status = status; this.code = code; this.details = details; }
}

async function toError(res) {
  let body = null;
  try { body = await res.json(); } catch { /* not JSON */ }
  const e = body && body.error;
  const detail = e && e.details && e.details[0] ? `${e.details[0].message}` : null;
  return new ApiError(res.status, e?.code || 'error', detail || e?.message || `Request failed (${res.status})`, e?.details);
}

async function raw(path, opts = {}) {
  const s = session.get();
  const isForm = typeof FormData !== 'undefined' && opts.body instanceof FormData; // the browser sets the multipart header itself
  const headers = { ...(opts.body && !isForm ? { 'Content-Type': 'application/json' } : {}), ...(s ? { Authorization: `Bearer ${s.token}` } : {}) };
  let res;
  try {
    res = await fetch(`${BASE}/api${path}`, { ...opts, headers });
  } catch {
    throw new ApiError(0, 'network', 'Cannot reach the server. Is the backend running?');
  }
  if (res.status === 401 && s) { session.clear(); window.dispatchEvent(new Event('eseason:logout')); }
  if (!res.ok) throw await toError(res);
  return res;
}

const json = async (path, opts) => (await raw(path, opts)).json();
const post = (path, body) => json(path, { method: 'POST', body: JSON.stringify(body || {}) });
const put = (path, body) => json(path, { method: 'PUT', body: JSON.stringify(body || {}) });
const del = (path) => json(path, { method: 'DELETE' });
const patch = (path, body) => json(path, { method: 'PATCH', body: JSON.stringify(body || {}) });

export const api = {
  login: (email, password) => post('/auth/staff/login', { email, password }),
  pendingUsers: () => json('/staff/users/pending'),
  userDetail: (id) => json(`/staff/users/${id}`),
  docBlobUrl: async (id, type) => URL.createObjectURL(await (await raw(`/staff/users/${id}/docs/${type}`)).blob()),
  institutionDecision: (id, decision, reason) => post(`/staff/users/${id}/institution-decision`, { decision, reason }),
  verificationDecision: (id, decision, reason) => post(`/staff/users/${id}/verification-decision`, { decision, reason }),
  publicInstitutions: () => json('/institutions'),
  officerEmailCode: (email) => post('/auth/staff/register-officer/email-code', { email }),
  officerVerifyEmail: (email, code) => post('/auth/staff/register-officer/email-verify', { email, code }),
  registerOfficer: (form) => json('/auth/staff/register-officer', { method: 'POST', body: form }),
  idCardUrl: async (staffId) => URL.createObjectURL(await (await raw(`/admin/staff/${staffId}/id-card`)).blob()),
  forgotPassword: (email) => post('/auth/staff/password/forgot', { email }),
  resetPassword: (email, code, newPassword) => post('/auth/staff/password/reset', { email, code, newPassword }),
  setStaffPassword: (id, newPassword) => post(`/admin/staff/${id}/password`, { newPassword }),
  me: () => json('/staff/me'),
  updateMe: (d) => patch('/staff/me', d),
  employees: (status = 'active') => json(`/staff/employees?status=${status}`),
  removeEmployee: (id, reason) => post(`/staff/employees/${id}/remove`, { reason }),
  employmentChanges: () => json('/staff/employment-changes'),
  employmentDecision: (id, decision, reason) => post(`/staff/employment-changes/${id}/decision`, { decision, reason }),
  officerDecision: (id, decision, reason) => post(`/admin/staff/${id}/decision`, { decision, reason }),
  overview: () => json('/admin/overview'),
  passengers: (q, status) => json(`/admin/passengers?q=${encodeURIComponent(q || '')}&status=${status || ''}`),
  setStaffActive: (id, isActive) => post(`/admin/staff/${id}/active`, { isActive }),
  applications: (status) => json(`/admin/applications${status ? `?status=${status}` : ''}`),
  rejectApplication: (id, reason) => post(`/admin/applications/${id}/reject`, { reason }),
  passenger: (id) => json(`/admin/passengers/${id}`),
  setPassengerDisabled: (id, isDisabled, reason) => post(`/admin/passengers/${id}/active`, { isDisabled, reason: reason || undefined }),
  updatePassengerContact: (id, body) => patch(`/admin/passengers/${id}`, body),
  setPassengerPassword: (id, newPassword) => post(`/admin/passengers/${id}/password`, { newPassword }),
  failedPayments: () => json('/admin/payments?status=failed'),
  tickets: (q, status) => json(`/admin/tickets?q=${encodeURIComponent(q || '')}&status=${status || ''}`),
  scans: (q, result) => json(`/admin/scans?q=${encodeURIComponent(q || '')}&result=${result || ''}`),
  cancelTicket: (id, reason) => post(`/admin/tickets/${id}/cancel`, { reason }),
  setInstitutionActive: (id, isActive) => post(`/admin/institutions/${id}/active`, { isActive }),
  institutions: () => json('/admin/institutions'),
  createInstitution: (name, officialRef) => post('/admin/institutions', { name, officialRef: officialRef || undefined }),
  updateInstitution: (id, officialRef) => patch(`/admin/institutions/${id}`, { officialRef }),
  staff: () => json('/admin/staff'),
  createStaff: (d) => post('/admin/staff', d),
  stations: () => json('/stations'),
  createStation: (d) => post('/admin/stations', d),
  fares: (f = {}) => {
    const qs = new URLSearchParams(Object.entries(f).filter(([, v]) => v !== '' && v != null)).toString();
    return json(`/admin/fares${qs ? `?${qs}` : ''}`);
  },
  importInstitutions: (csv) => post('/admin/institutions/import', { csv }),
  photoChanges: () => json('/admin/photo-changes'),
  photoChangeBlobUrl: async (id) => URL.createObjectURL(await (await raw(`/admin/photo-changes/${id}/image`)).blob()),
  photoChangeDecision: (id, decision, reason) => post(`/admin/photo-changes/${id}/decision`, { decision, reason }),
  announcements: () => json('/admin/announcements'),
  createAnnouncement: (b) => post('/admin/announcements', b),
  updateAnnouncement: (id, b) => put(`/admin/announcements/${id}`, b),
  deleteAnnouncement: (id) => del(`/admin/announcements/${id}`),
  timetableSummary: () => json('/admin/timetable'),
  importTimetable: (csv) => post('/admin/timetable/import', { csv }),
  importFares: (csv) => post('/admin/fares/import', { csv }),
  updateFare: (id, amountLkr) => patch(`/admin/fares/${id}`, { amountLkr }),
  deleteFare: (id) => json(`/admin/fares/${id}`, { method: 'DELETE' }),
  createFare: (d) => post('/admin/fares', d),
  windows: () => json('/admin/application-windows'),
  createWindow: (d) => post('/admin/application-windows', d),
  audit: (f = {}) => json(`/admin/audit?limit=100&action=${encodeURIComponent(f.action || '')}&entity=${encodeURIComponent(f.entity || '')}&from=${f.from || ''}&to=${f.to || ''}`),
  updateStation: (id, d) => patch(`/admin/stations/${id}`, d),
  reportSummary: (from, to) => json(`/admin/reports/summary?from=${from || ''}&to=${to || ''}`),
  salesCsvUrl: async (from, to) => URL.createObjectURL(await (await raw(`/admin/reports/export.csv?from=${from || ''}&to=${to || ''}`)).blob()),
};
