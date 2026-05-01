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
  logout: () => { Cookies.remove('access_token'); Cookies.remove('refresh_token') }
}

// Admin
export const adminAPI = {
  getDashboard: () => api.get('/admin/dashboard'),
  getMerchants: (params?: any) => api.get('/admin/merchants', { params }),
  getMerchant: (id: string) => api.get(`/admin/merchants/${id}`),
  updateMerchantStatus: (id: string, status: string) => api.patch(`/admin/merchants/${id}/status`, { status }),
  deleteMerchant: (id: string) => api.delete(`/admin/merchants/${id}`),
  getPlans: () => api.get('/admin/plans'),
  updateSubscription: (merchantId: string, plan: string) => api.patch(`/admin/subscriptions/${merchantId}`, null, { params: { plan } }),
  getAccounting: () => api.get('/admin/accounting/overview'),
  getMonthlyAccounting: (year?: number) => api.get('/admin/accounting/monthly', { params: { year } }),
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
  updateOrderStatus: (id: string, status: string) => api.patch(`/merchant/orders/${id}/status`, null, { params: { status } }),
  // Clients
  getCustomers: (params?: any) => api.get('/merchant/customers', { params }),
  // Conversations
  getConversations: (params?: any) => api.get('/merchant/conversations', { params }),
  getMessages: (convId: string) => api.get(`/merchant/conversations/${convId}/messages`),
  // Analytics
  getAnalytics: (period?: string) => api.get('/merchant/analytics', { params: { period } }),
  // Paramètres
  getSettings: () => api.get('/merchant/settings'),
  updateSettings: (data: any) => api.patch('/merchant/settings', data),
}
