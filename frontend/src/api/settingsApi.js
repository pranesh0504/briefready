import apiClient from './client'

export async function fetchSettings() {
  const { data } = await apiClient.get('/api/settings')
  return data
}

export async function updateProfile(payload) {
  const { data } = await apiClient.patch('/api/settings/profile', payload)
  return data.user
}

export async function changePassword(payload) {
  const { data } = await apiClient.post('/api/settings/password', payload)
  return data
}
