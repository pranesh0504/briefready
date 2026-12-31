import axios from 'axios'

const baseURL = import.meta.env.VITE_API_BASE_URL || ''

const apiClient = axios.create({
  baseURL,
  headers: {
    'Content-Type': 'application/json',
  },
  timeout: 180000, // Multi-agent LangGraph pipeline can take 15-90s
})

apiClient.interceptors.request.use((config) => {
  const token = localStorage.getItem('briefready_token')
  if (token) {
    config.headers.Authorization = `Bearer ${token}`
  }
  return config
})

apiClient.interceptors.response.use(
  (response) => response,
  (error) => {
    const status = error.response?.status
    if (status === 401 && !error.config?.url?.includes('/api/auth/login')) {
      localStorage.removeItem('briefready_token')
      window.dispatchEvent(new CustomEvent('briefready:unauthorized'))
    }
    return Promise.reject(error)
  }
)

export function extractErrorMessage(error, fallback = 'Something went wrong. Please try again.') {
  if (!error) return fallback
  const detail = error.response?.data?.detail
  if (typeof detail === 'string') return detail
  if (detail && typeof detail.message === 'string') return detail.message
  if (error.code === 'ECONNABORTED') return 'The request timed out. Please retry.'
  if (!error.response) return 'Unable to reach the server. Check that the backend is running.'
  return error.message || fallback
}

export default apiClient
