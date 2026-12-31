import apiClient from './client'

export async function fetchDashboard() {
  const { data } = await apiClient.get('/api/dashboard')
  return data
}
