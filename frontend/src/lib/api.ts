import axios from 'axios'
import Cookies from 'js-cookie'

const api = axios.create({ baseURL: '/api/v1' })

api.interceptors.request.use(config => {
  const token = Cookies.get('access_token')
  if (token) config.headers.Authorization = `Bearer ${token}`
  return config
})

api.interceptors.response.use(
  r => r,
  async error => {
    if (error.response?.status === 401) {
      const refresh = Cookies.get('refresh_token')
      if (refresh) {
        try {
          const { data } = await axios.post('/api/v1/auth/refresh', { refresh_token: refresh })
          Cookies.set('access_token', data.access_token, { expires: 1 })
          error.config.headers.Authorization = `Bearer ${data.access_token}`
          return axios(error.config)
        } catch {
          Cookies.remove('access_token')
          Cookies.remove('refresh_token')
          window.location.href = '/auth/login'
        }
      }
    }
    return Promise.reject(error)
  }
)

export default api

// Auth
export const authAPI = {
  login: (email: string, password: string) => api.post('/auth/login', { email, password }),
  register: (data: any) => api.post('/auth/register', data),
  refresh: (refresh_token: string) => api.post('/auth/refresh', { refresh_token }),
  me: () => api.get('/auth/me'),
  forgotPassword: (email: string) => api.post('/auth/forgot-password', { email }),
  resetPassword: (token: string, new_password: string) =>
    api.post('/auth/reset-password', { token, new_password }),
  changePassword: (current_password: string, new_password: string) =>
    api.post('/auth/change-password', { current_password, new_password }),
  logout: () => {
    Cookies.remove('access_token')
    Cookies.remove('refresh_token')
    Cookies.remove('user_role')
    Cookies.remove('user_name')
  },
}

// Admin
export const adminAPI = {
  getDashboard: () => api.get('/admin/dashboard'),
  // Commerçants
  getMerchants: (params?: any) => api.get('/admin/merchants', { params }),
  getMerchant: (id: string) => api.get(`/admin/merchants/${id}`),
  createMerchant: (data: any) => api.post('/admin/merchants', data),
  updateMerchant: (id: string, data: any) => api.patch(`/admin/merchants/${id}`, data),
  updateMerchantStatus: (id: string, status: string, reason?: string) =>
    api.patch(`/admin/merchants/${id}/status`, { status, reason }),
  deleteMerchant: (id: string) => api.delete(`/admin/merchants/${id}`),
  exportMerchantsCSV: () => api.get('/admin/exports/merchants.csv', { responseType: 'blob' }),
  // Utilisateurs
  getUsers: (params?: any) => api.get('/admin/users', { params }),
  updateUserRole: (id: string, role: string) => api.patch(`/admin/users/${id}/role`, { role }),
  toggleUserActive: (id: string, active: boolean) =>
    api.patch(`/admin/users/${id}/active`, null, { params: { active } }),
  deleteUser: (id: string) => api.delete(`/admin/users/${id}`),
  createAdminUser: (data: any) => api.post('/admin/users', data),
  // Produits cross-merchant
  getAllProducts: (params?: any) => api.get('/admin/products', { params }),
  toggleProductActive: (id: string, active: boolean) =>
    api.patch(`/admin/products/${id}/active`, null, { params: { active } }),
  deleteProductAdmin: (id: string) => api.delete(`/admin/products/${id}`),
  // Conversations admin (status + delete)
  updateConversationStatus: (id: string, status: string) =>
    api.patch(`/admin/conversations/${id}/status`, { status }),
  deleteConversation: (id: string) => api.delete(`/admin/conversations/${id}`),
  // Logs (delete + clear)
  deleteLog: (id: string) => api.delete(`/admin/logs/${id}`),
  clearLogs: (older_than_days = 30) =>
    api.post('/admin/logs/clear', null, { params: { older_than_days } }),
  // Users d'une boutique
  getMerchantUsers: (merchantId: string) => api.get(`/admin/merchants/${merchantId}/users`),
  addMerchantUser: (merchantId: string, data: any) =>
    api.post(`/admin/merchants/${merchantId}/users`, data),
  updateMerchantUser: (merchantId: string, userId: string, data: any) =>
    api.patch(`/admin/merchants/${merchantId}/users/${userId}`, data),
  // CRUD plans tarifaires
  createPlan: (data: any) => api.post('/admin/plans', data),
  updatePlan: (planKey: string, data: any) => api.patch(`/admin/plans/${planKey}`, data),
  deletePlan: (planKey: string) => api.delete(`/admin/plans/${planKey}`),
  // RBAC permissions
  getPermissions: () => api.get('/admin/permissions'),
  updatePermissions: (by_role: Record<string, string[]>) =>
    api.patch('/admin/permissions', { by_role }),
  // Produits admin (création + édition complète)
  createProductForMerchant: (merchantId: string, data: any) =>
    api.post(`/admin/merchants/${merchantId}/products`, data),
  updateProductAdmin: (id: string, data: any) => api.patch(`/admin/products/${id}`, data),
  // Abonnements
  getPlans: () => api.get('/admin/plans'),
  getAllSubscriptions: (params?: any) => api.get('/admin/subscriptions', { params }),
  getSubscriptionPayments: (subId: string) => api.get(`/admin/subscriptions/${subId}/payments`),
  updateSubscription: (merchantId: string, plan: string) =>
    api.patch(`/admin/subscriptions/${merchantId}`, null, { params: { plan } }),
  // Settings système
  getAdminSettings: () => api.get('/admin/settings'),
  updateAdminSettings: (data: any) => api.patch('/admin/settings', data),
  // Comptabilité
  getAccounting: () => api.get('/admin/accounting/overview'),
  getMonthlyAccounting: (year?: number) =>
    api.get('/admin/accounting/monthly', { params: { year } }),
  exportAccountingCSV: (year?: number) =>
    api.get('/admin/exports/accounting.csv', { params: { year }, responseType: 'blob' }),
  // Conversations & logs
  getConversations: (params?: any) => api.get('/admin/conversations', { params }),
  getLogs: (params?: any) => api.get('/admin/logs', { params }),
}

// Merchant
export const merchantAPI = {
  getDashboard: () => api.get('/merchant/dashboard'),
  // Catalogue
  getProducts: (params?: any) => api.get('/merchant/catalog', { params }),
  createProduct: (data: any) => api.post('/merchant/catalog', data),
  updateProduct: (id: string, data: any) => api.patch(`/merchant/catalog/${id}`, data),
  deleteProduct: (id: string) => api.delete(`/merchant/catalog/${id}`),
  // Commandes
  getOrders: (params?: any) => api.get('/merchant/orders', { params }),
  getOrder: (id: string) => api.get(`/merchant/orders/${id}`),
  createOrder: (data: any) => api.post('/merchant/orders', data),
  updateOrderStatus: (id: string, status: string) =>
    api.patch(`/merchant/orders/${id}/status`, null, { params: { status } }),
  updateOrder: (id: string, data: any) => api.patch(`/merchant/orders/${id}`, data),
  cancelOrder: (id: string) => api.delete(`/merchant/orders/${id}`),
  // Clients
  getCustomers: (params?: any) => api.get('/merchant/customers', { params }),
  getCustomer: (id: string) => api.get(`/merchant/customers/${id}`),
  createCustomer: (data: any) => api.post('/merchant/customers', data),
  updateCustomer: (id: string, data: any) => api.patch(`/merchant/customers/${id}`, data),
  deleteCustomer: (id: string) => api.delete(`/merchant/customers/${id}`),
  // Conversations
  getConversations: (params?: any) => api.get('/merchant/conversations', { params }),
  getMessages: (convId: string) => api.get(`/merchant/conversations/${convId}/messages`),
  updateConversationStatusMerchant: (id: string, status: string) =>
    api.patch(`/merchant/conversations/${id}/status`, { status }),
  sendMessage: (convId: string, role: 'user' | 'assistant' | 'merchant', content: string) =>
    api.post(`/merchant/conversations/${convId}/messages`, { role, content }),
  deleteConversationMerchant: (id: string) => api.delete(`/merchant/conversations/${id}`),
  // Analytics
  getAnalytics: (period?: string) => api.get('/merchant/analytics', { params: { period } }),
  getTimeseries: (days = 30) =>
    api.get('/merchant/analytics/timeseries', { params: { days } }),
  // Paramètres
  getSettings: () => api.get('/merchant/settings'),
  updateSettings: (data: any) => api.patch('/merchant/settings', data),
  // Uploads
  uploadImage: (file: File, folder: 'products' | 'logos' = 'products') => {
    const fd = new FormData()
    fd.append('file', file)
    return api.post('/merchant/uploads/image', fd, {
      params: { folder },
      headers: { 'Content-Type': 'multipart/form-data' },
    })
  },
  // Paiements
  initiatePayment: (orderId: string, callbackUrl?: string) =>
    api.post('/merchant/payments/initiate', { order_id: orderId, callback_url: callbackUrl }),
  verifyPayment: (orderId: string) => api.post(`/merchant/payments/${orderId}/verify`),
}

// Utilitaire de téléchargement de fichier (utilisé pour les exports CSV)
export function downloadBlob(data: Blob, filename: string) {
  const url = URL.createObjectURL(data)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  a.remove()
  URL.revokeObjectURL(url)
}
