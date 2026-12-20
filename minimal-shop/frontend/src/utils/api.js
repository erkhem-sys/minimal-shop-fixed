import axios from 'axios'

export const AUTH_EXPIRED_EVENT = 'auth:expired'

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || '/api',
})

api.interceptors.request.use((config) => {
  const token = window.localStorage.getItem('minimal-shop-token')
  if (token) {
    config.headers.Authorization = `Bearer ${token}`
  }
  return config
})

api.interceptors.response.use(
  (response) => response,
  (error) => {
    // Токентой хүсэлт 401 авбал нэвтрэлтийн хугацаа дууссан гэсэн үг —
    // AuthContext-д мэдэгдэж, нэвтрэх хуудас руу шилжүүлнэ. (Зочны хүсэлтийн
    // 401, жишээ нь захиалгын хуудасны оролдлого, нэвтрэлтэд хамаагүй.)
    if (error.response?.status === 401 && error.config?.headers?.Authorization) {
      window.localStorage.removeItem('minimal-shop-token')
      window.localStorage.removeItem('minimal-shop-user')
      window.dispatchEvent(new Event(AUTH_EXPIRED_EVENT))
    }
    return Promise.reject(error)
  }
)

export default api
