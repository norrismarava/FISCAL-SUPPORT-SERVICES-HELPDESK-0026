import axios from 'axios';

const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://127.0.0.1:8000/api';

const api = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('accessToken');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

const isAuthEndpoint = (url = '') => {
  const value = url.toString();
  return value.includes('/auth/token/');
};

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config;
    if (error.response?.status === 401 && !originalRequest._retry && !isAuthEndpoint(originalRequest?.url)) {
      originalRequest._retry = true;
      try {
        const refreshToken = localStorage.getItem('refreshToken');
        if (!refreshToken) throw new Error('No refresh token');
        const response = await axios.post(`${API_BASE_URL}/auth/token/refresh/`, {
          refresh: refreshToken,
        });
        const { access } = response.data;
        localStorage.setItem('accessToken', access);
        originalRequest.headers.Authorization = `Bearer ${access}`;
        return api(originalRequest);
      } catch (refreshError) {
        localStorage.removeItem('accessToken');
        localStorage.removeItem('refreshToken');
        localStorage.removeItem('user');
        const path = window.location.pathname || '';
        const publicPaths = ['/portal', '/login', '/register', '/admin', '/admin/register', '/pending-approval', '/'];
        const protectedPrefixes = ['/portal/client'];
        const isProtected = protectedPrefixes.some((p) => path === p || path.startsWith(p + '/'));
        const isPublic = !isProtected && publicPaths.some((p) => path === p || path.startsWith(p + '/'));
        if (!isPublic) {
          window.location.href = '/login';
        }
        return Promise.reject(refreshError);
      }
    }
    return Promise.reject(error);
  }
);

// ─── Auth ────────────────────────────────────────────────────────────────────
export const authService = {
  login: async (credentials) => {
    const response = await api.post('/auth/token/', credentials);
    return response.data;
  },
  register: async (userData) => {
    const response = await api.post('/auth/users/register/', userData);
    return response.data;
  },
  logout: async () => {
    try {
      const refreshToken = localStorage.getItem('refreshToken');
      if (refreshToken) {
        await api.post('/auth/token/blacklist/', { refresh: refreshToken });
      }
    } catch (error) {
      console.error('Logout error:', error);
    } finally {
      localStorage.removeItem('accessToken');
      localStorage.removeItem('refreshToken');
      localStorage.removeItem('user');
    }
  },
  getCurrentUser: async () => {
    const response = await api.get('/auth/users/me/');
    return response.data;
  },
  updateProfile: async (userData) => {
    const isFormData = userData instanceof FormData;
    const response = await api.patch('/auth/users/me/', userData, {
      headers: isFormData ? { 'Content-Type': 'multipart/form-data' } : undefined,
    });
    return response.data;
  },
  changePassword: async (passwords) => {
    const response = await api.post('/auth/change-password/', passwords);
    return response.data;
  },
  requestPasswordReset: async (emailOrPayload, recaptchaToken) => {
      const payload = typeof emailOrPayload === 'string'
        ? { email: emailOrPayload }
        : (emailOrPayload || {});
      if (recaptchaToken !== undefined) {
        payload.recaptcha_token = recaptchaToken;
      }
      const response = await api.post('/auth/password-reset/', payload);
      return response.data;
    },
  confirmPasswordReset: async (payload) => {
    const response = await api.post('/auth/password-reset/confirm/', payload);
    return response.data;
  },
};

// ─── Tickets ─────────────────────────────────────────────────────────────────
export const ticketService = {
  getAll: async (params = {}) => {
    const response = await api.get('/tickets/', { params });
    return response.data;
  },
  getById: async (id) => {
    const response = await api.get(`/tickets/${id}/`);
    return response.data;
  },
  create: async (ticketData) => {
    const response = await api.post('/tickets/', ticketData);
    return response.data;
  },
  update: async (id, ticketData) => {
    const response = await api.patch(`/tickets/${id}/`, ticketData);
    return response.data;
  },
  delete: async (id) => {
    await api.delete(`/tickets/${id}/`);
  },
  assign: async (id, data) => {
    const response = await api.post(`/tickets/${id}/assign/`, data);
    return response.data;
  },
  getByStatus: async (params = {}) => {
    const response = await api.get('/tickets/by_status/', { params });
    return response.data;
  },
  getMyTickets: async (params = {}) => {
    const response = await api.get('/tickets/my_tickets/', { params });
    return response.data;
  },
  getClientHistory: async () => {
    const response = await api.get('/tickets/client_history/');
    return response.data;
  },
  getServiceTypes: async () => {
    const response = await api.get('/tickets/service-types/');
    return response.data;
  },
  addComment: async (ticketId, commentData) => {
    const response = await api.post(`/tickets/${ticketId}/comments/`, commentData);
    return response.data;
  },
  getComments: async (ticketId) => {
    const response = await api.get(`/tickets/${ticketId}/comments/`);
    return response.data;
  },
  uploadAttachment: async (ticketId, formData) => {
    const response = await api.post(`/tickets/${ticketId}/attachments/`, formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    return response.data;
  },
  getAttachments: async (ticketId) => {
    const response = await api.get(`/tickets/${ticketId}/attachments/`);
    return response.data;
  },
  getAuditLog: async (ticketId) => {
    const response = await api.get(`/tickets/${ticketId}/audit-log/`);
    return response.data;
  },
  getCannedResponses: async (params = {}) => {
    const response = await api.get('/tickets/canned-responses/', { params });
    return response.data;
  },
  bulkAction: async (action, ticketIds, value = null) => {
    const response = await api.post('/tickets/bulk_action/', { action, ticket_ids: ticketIds, value });
    return response.data;
  },
  getKanban: async () => {
    const statuses = ['pending', 'open', 'reopened', 'solved'];
    const results = await Promise.all(
      statuses.map((s) => api.get('/tickets/', { params: { status: s, page_size: 50 } }).then((r) => r.data))
    );
    return Object.fromEntries(statuses.map((s, i) => [s, results[i]?.results || results[i] || []]));
  },
  submitPublicTicket: async (ticketData) => {
    const response = await api.post('/tickets/submit/', ticketData);
    return response.data;
  },
  checkPublicStatus: async (params) => {
    const response = await api.get('/tickets/status/', { params });
    return response.data;
  },
  merge: async (id, targetTicketId) => {
    const response = await api.post(`/tickets/${id}/merge/`, { target_ticket_id: targetTicketId });
    return response.data;
  },
  markSolved: async (id, data = {}) => {
    const response = await api.post(`/tickets/${id}/mark_solved/`, data);
    return response.data;
  },
  reopen: async (id, data = {}) => {
    const response = await api.post(`/tickets/${id}/reopen/`, data);
    return response.data;
  },
  submitCsat: async (ticketRef, email, score, feedback = '') => {
    const response = await api.post('/tickets/public/status/', {
      ticket_ref: ticketRef,
      email,
      score,
      feedback,
    });
    return response.data;
  },
};

// ─── Jobs / Call Logs ────────────────────────────────────────────────────────
export const callLogService = {
  getAll: async (params = {}) => {
    const response = await api.get('/call-logs/', { params });
    return response.data;
  },
  getById: async (id) => {
    const response = await api.get(`/call-logs/${id}/`);
    return response.data;
  },
  create: async (callLogData) => {
    const response = await api.post('/call-logs/', callLogData);
    return response.data;
  },
  update: async (id, callLogData) => {
    const response = await api.patch(`/call-logs/${id}/`, callLogData);
    return response.data;
  },
  delete: async (id) => {
    await api.delete(`/call-logs/${id}/`);
  },
  updateStatus: async (id, statusData) => {
    const response = await api.post(`/call-logs/${id}/update_status/`, statusData);
    return response.data;
  },
  assign: async (id, data) => {
    const response = await api.post(`/call-logs/${id}/assign/`, data);
    return response.data;
  },
  notifyCustomer: async (id) => {
    const response = await api.post(`/call-logs/${id}/notify_customer/`);
    return response.data;
  },
  getMyJobs: async (params = {}) => {
    const response = await api.get('/call-logs/my_jobs/', { params });
    return response.data;
  },
  getCustomerJobs: async () => {
    const response = await api.get('/call-logs/customer_jobs/');
    return response.data;
  },
  getByStatus: async (params = {}) => {
    const response = await api.get('/call-logs/by_status/', { params });
    return response.data;
  },
  addComment: async (callLogId, commentData) => {
    const response = await api.post(`/call-logs/${callLogId}/comments/`, commentData);
    return response.data;
  },
  getComments: async (callLogId) => {
    const response = await api.get(`/call-logs/${callLogId}/comments/`);
    return response.data;
  },
  complete: async (id, data) => {
    const response = await api.patch(`/call-logs/${id}/`, data);
    return response.data;
  },
  exportCompleted: async (params) => {
    const response = await api.get('/call-logs/export_completed/', {
      params,
      responseType: 'blob',
    });
    return response;
  },
};

// ─── Client Portal ───────────────────────────────────────────────────────────
export const portalService = {
  getSummary: async () => {
    const response = await api.get('/auth/portal/summary/');
    return response.data;
  },
};

// ─── Dashboard & Analytics ───────────────────────────────────────────────────
export const dashboardService = {
  getStats: async (params = {}) => {
    const response = await api.get('/dashboard/stats/', { params });
    return response.data;
  },
  search: async (query) => {
    const response = await api.get('/dashboard/search/', { params: { q: query } });
    return response.data;
  },
  generateReport: async (reportData) => {
    const response = await api.post('/dashboard/reports/generate/', reportData);
    return response.data;
  },
  exportReport: async (params) => {
    try {
      const response = await api.get('/dashboard/reports/export/', {
        params,
        responseType: 'blob',
      });
      return response;
    } catch (err) {
      if (err?.response?.status === 404) {
        const firstFallback = await api.get('/dashboard/export/', {
          params,
          responseType: 'blob',
        }).catch(() => null);
        if (firstFallback) return firstFallback;
        const secondFallback = await api.get('/reports/export/', {
          params,
          responseType: 'blob',
        });
        return secondFallback;
      }
      throw err;
    }
  },
  createSecureLink: async (data) => {
    const response = await api.post('/dashboard/reports/secure-link/', data);
    return response.data;
  },
  getReportSchedules: async () => {
    const response = await api.get('/dashboard/report-schedules/');
    return response.data;
  },
  createReportSchedule: async (data) => {
    const response = await api.post('/dashboard/report-schedules/', data);
    return response.data;
  },
  updateReportSchedule: async (id, data) => {
    const response = await api.patch(`/dashboard/report-schedules/${id}/`, data);
    return response.data;
  },
  deleteReportSchedule: async (id) => {
    await api.delete(`/dashboard/report-schedules/${id}/`);
  },
  sendReportNow: async (id) => {
    const response = await api.post(`/dashboard/report-schedules/${id}/send_now/`);
    return response.data;
  },
};

// ─── Users & Departments ─────────────────────────────────────────────────────
export const userService = {
  getAll: async (params = {}) => {
    const response = await api.get('/auth/users/', { params });
    return response.data;
  },
  getById: async (id) => {
    const response = await api.get(`/auth/users/${id}/`);
    return response.data;
  },
  create: async (userData) => {
    const response = await api.post('/auth/users/register/', userData);
    return response.data;
  },
  update: async (id, userData) => {
    const response = await api.patch(`/auth/users/${id}/`, userData);
    return response.data;
  },
  activate: async (id) => {
    const response = await api.post(`/auth/users/${id}/activate/`);
    return response.data;
  },
  deactivate: async (id) => {
    const response = await api.post(`/auth/users/${id}/deactivate/`);
    return response.data;
  },
  getTechnicians: async () => {
    try {
      const response = await api.get('/auth/users/technicians/');
      return response.data;
    } catch (err) {
      // Fallback for older endpoints
      const response = await api.get('/auth/users/', { params: { role: 'technician' } });
      return response.data;
    }
  },
  getLeaveRequests: async (params = {}) => {
    const response = await api.get('/auth/leave-requests/', { params });
    return response.data;
  },
  createLeaveRequest: async (data) => {
    const response = await api.post('/auth/leave-requests/', data);
    return response.data;
  },
  updateLeaveRequest: async (id, data) => {
    const response = await api.patch(`/auth/leave-requests/${id}/`, data);
    return response.data;
  },
  toggleDuty: async (isOnDuty) => {
    const response = await api.post('/auth/users/toggle_duty/', { is_on_duty: isOnDuty });
    return response.data;
  },
  updateSkills: async (id, skills, maxTickets, maxJobs) => {
    const response = await api.patch(`/auth/users/${id}/update_skills/`, {
      skills,
      max_tickets: maxTickets ?? null,
      max_jobs: maxJobs ?? null,
    });
    return response.data;
  },
  getClientProfiles: async () => {
    const response = await api.get('/auth/users/clients/');
    return response.data;
  },
};

export const departmentService = {
  getAll: async () => {
    const response = await api.get('/auth/departments/');
    return response.data;
  },
  create: async (data) => {
    const response = await api.post('/auth/departments/', data);
    return response.data;
  },
  update: async (id, data) => {
    const response = await api.patch(`/auth/departments/${id}/`, data);
    return response.data;
  },
  delete: async (id) => {
    await api.delete(`/auth/departments/${id}/`);
  },
};

// ─── Notifications ───────────────────────────────────────────────────────────
export const notificationService = {
  getAll: async (params = {}) => {
    const response = await api.get('/auth/notifications/', { params });
    return response.data;
  },
  getUnread: async () => {
    const response = await api.get('/auth/notifications/', {
      params: { is_read: false, page_size: 50 },
    });
    return response.data;
  },
  markAsRead: async (id) => {
    const response = await api.patch(`/auth/notifications/${id}/`, { is_read: true });
    return response.data;
  },
  markAllAsRead: async () => {
    const response = await api.post('/auth/notifications/mark_all_read/');
    return response.data;
  },
  delete: async (id) => {
    await api.delete(`/auth/notifications/${id}/`);
  },
};

// ─── Quotations ──────────────────────────────────────────────────────────────
export const quotationService = {
  getAll: async (params = {}) => {
    const response = await api.get('/quotations/', { params });
    return response.data;
  },
  getById: async (id) => {
    const response = await api.get(`/quotations/${id}/`);
    return response.data;
  },
  create: async (data) => {
    const response = await api.post('/quotations/', data);
    return response.data;
  },
  update: async (id, data) => {
    const response = await api.patch(`/quotations/${id}/`, data);
    return response.data;
  },
  delete: async (id) => {
    await api.delete(`/quotations/${id}/`);
  },
  send: async (id, data) => {
    const response = await api.post(`/quotations/${id}/send/`, data);
    return response.data;
  },
  exportPdf: async (id) => {
    const response = await api.get(`/quotations/${id}/pdf/`, { responseType: 'blob' });
    return response;
  },
  getTemplates: async () => {
    const response = await api.get('/quotations/templates/');
    return response.data;
  },
};

// ─── Routing Rules ───────────────────────────────────────────────────────────
export const routingRuleService = {
  getAll: async () => {
    const response = await api.get('/dashboard/routing-rules/');
    return response.data;
  },
  create: async (data) => {
    const response = await api.post('/dashboard/routing-rules/', data);
    return response.data;
  },
  update: async (id, data) => {
    const response = await api.patch(`/dashboard/routing-rules/${id}/`, data);
    return response.data;
  },
  delete: async (id) => {
    await api.delete(`/dashboard/routing-rules/${id}/`);
  },
  test: async (data) => {
    const response = await api.post('/dashboard/routing-rules/test/', data);
    return response.data;
  },
};

// ─── Two-Factor Auth ──────────────────────────────────────────────────────────
export const twoFactorService = {
  getStatus: async () => {
    const response = await api.get('/auth/2fa/status/');
    return response.data;
  },
  getSetup: async () => {
    const response = await api.get('/auth/2fa/setup/');
    return response.data;
  },
  verifySetup: async (code) => {
    const response = await api.post('/auth/2fa/setup/verify/', { code });
    return response.data;
  },
  disable: async (password, code) => {
    const response = await api.post('/auth/2fa/disable/', { password, code });
    return response.data;
  },
  loginWithCode: async (partial_token, code) => {
    const response = await api.post('/auth/2fa/login/', { partial_token, code });
    return response.data;
  },
};

// ─── Automation ───────────────────────────────────────────────────────────────
export const automationService = {
  getRules: async (params = {}) => {
    const response = await api.get('/automation/rules/', { params });
    return response.data;
  },
  getRule: async (id) => {
    const response = await api.get(`/automation/rules/${id}/`);
    return response.data;
  },
  createRule: async (data) => {
    const response = await api.post('/automation/rules/', data);
    return response.data;
  },
  updateRule: async (id, data) => {
    const response = await api.patch(`/automation/rules/${id}/`, data);
    return response.data;
  },
  deleteRule: async (id) => {
    await api.delete(`/automation/rules/${id}/`);
  },
  toggleRule: async (id) => {
    const response = await api.post(`/automation/rules/${id}/toggle/`);
    return response.data;
  },
  getMeta: async () => {
    const response = await api.get('/automation/rules/meta/');
    return response.data;
  },
  getExecutions: async (params = {}) => {
    const response = await api.get('/automation/executions/', { params });
    return response.data;
  },
};

// ─── Tags ─────────────────────────────────────────────────────────────────────
export const tagService = {
  getAll: async (params = {}) => {
    const response = await api.get('/tickets/tags/', { params });
    return response.data;
  },
  create: async (data) => {
    const response = await api.post('/tickets/tags/', data);
    return response.data;
  },
  update: async (id, data) => {
    const response = await api.patch(`/tickets/tags/${id}/`, data);
    return response.data;
  },
  delete: async (id) => {
    await api.delete(`/tickets/tags/${id}/`);
  },
  setTicketTags: async (ticketId, tagIds) => {
    const response = await api.post(`/tickets/${ticketId}/set_tags/`, { tag_ids: tagIds });
    return response.data;
  },
};

// ─── Audit Trail ─────────────────────────────────────────────────────────────
export const auditService = {
  getLogs: async (params = {}) => {
    const response = await api.get('/audit/', { params });
    return response.data;
  },
  getForObject: async (objectType, objectId) => {
    const response = await api.get('/audit/', { params: { object_type: objectType, object_id: objectId } });
    return response.data;
  },
};

// ─── Contacts (Customer Clients) ─────────────────────────────────────────────
export const contactService = {
  getAll: async (params = {}) => {
    const response = await api.get('/auth/clients/', { params });
    return response.data;
  },
  getById: async (id) => {
    const response = await api.get(`/auth/clients/${id}/`);
    return response.data;
  },
  create: async (data) => {
    const response = await api.post('/auth/clients/', data);
    return response.data;
  },
  update: async (id, data) => {
    const response = await api.patch(`/auth/clients/${id}/`, data);
    return response.data;
  },
  delete: async (id) => {
    await api.delete(`/auth/clients/${id}/`);
  },
};

// ─── Content Management ───────────────────────────────────────────────────────
export const contentService = {
  getFaqs: async (params = {}) => {
    const response = await api.get('/content/faq/', { params });
    return response.data;
  },
  createFaq: async (data) => {
    const response = await api.post('/content/faq/', data);
    return response.data;
  },
  updateFaq: async (id, data) => {
    const response = await api.patch(`/content/faq/${id}/`, data);
    return response.data;
  },
  deleteFaq: async (id) => {
    await api.delete(`/content/faq/${id}/`);
  },
  getFaqCategories: async () => {
    const response = await api.get('/content/faq/categories/');
    return response.data;
  },
  getBlogPosts: async (params = {}) => {
    const response = await api.get('/content/blog/posts/', { params });
    return response.data;
  },
  createBlogPost: async (data) => {
    const response = await api.post('/content/blog/posts/', data);
    return response.data;
  },
  updateBlogPost: async (id, data) => {
    const response = await api.patch(`/content/blog/posts/${id}/`, data);
    return response.data;
  },
  deleteBlogPost: async (id) => {
    await api.delete(`/content/blog/posts/${id}/`);
  },
  getServices: async (params = {}) => {
    const response = await api.get('/content/services/', { params });
    return response.data;
  },
  createService: async (data) => {
    const response = await api.post('/content/services/', data);
    return response.data;
  },
  updateService: async (id, data) => {
    const response = await api.patch(`/content/services/${id}/`, data);
    return response.data;
  },
  deleteService: async (id) => {
    await api.delete(`/content/services/${id}/`);
  },
  kbSearch: async (q, limit = 5) => {
    const response = await api.get('/content/faq/kb_search/', { params: { q, limit } });
    return response.data;
  },
  getAnnouncements: async (params = {}) => {
    const response = await api.get('/content/announcements/', { params });
    return response.data;
  },
  createAnnouncement: async (data) => {
    const response = await api.post('/content/announcements/', data);
    return response.data;
  },
  updateAnnouncement: async (id, data) => {
    const response = await api.patch(`/content/announcements/${id}/`, data);
    return response.data;
  },
  deleteAnnouncement: async (id) => {
    await api.delete(`/content/announcements/${id}/`);
  },
  publishAnnouncement: async (id) => {
    const response = await api.post(`/content/announcements/${id}/publish/`);
    return response.data;
  },
};

// ─── Newsletter ───────────────────────────────────────────────────────────────
export const newsletterService = {
  getCampaigns: async (params = {}) => {
    const response = await api.get('/newsletter/campaigns/', { params });
    return response.data;
  },
  createCampaign: async (data) => {
    const response = await api.post('/newsletter/campaigns/', data);
    return response.data;
  },
  updateCampaign: async (id, data) => {
    const response = await api.patch(`/newsletter/campaigns/${id}/`, data);
    return response.data;
  },
  deleteCampaign: async (id) => {
    await api.delete(`/newsletter/campaigns/${id}/`);
  },
  sendCampaign: async (id) => {
    const response = await api.post(`/newsletter/campaigns/${id}/send_campaign/`);
    return response.data;
  },
  getSubscribers: async (params = {}) => {
    const response = await api.get('/newsletter/subscribers/', { params });
    return response.data;
  },
  createSubscriber: async (data) => {
    const response = await api.post('/newsletter/subscribers/', data);
    return response.data;
  },
  updateSubscriber: async (id, data) => {
    const response = await api.patch(`/newsletter/subscribers/${id}/`, data);
    return response.data;
  },
  deleteSubscriber: async (id) => {
    await api.delete(`/newsletter/subscribers/${id}/`);
  },
  unsubscribe: async (email) => {
    const response = await api.post('/newsletter/unsubscribe/', { email });
    return response.data;
  },
};

export default api;
