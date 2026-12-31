import apiClient from './client'

export async function fetchProjects(search = '') {
  const { data } = await apiClient.get('/api/projects', {
    params: search ? { search } : {},
  })
  return data.projects
}

export async function createProject(payload) {
  const { data } = await apiClient.post('/api/projects', payload)
  return data.project
}

export async function fetchProject(projectId) {
  const { data } = await apiClient.get(`/api/projects/${projectId}`)
  return data.project
}

export async function updateProject(projectId, payload) {
  const { data } = await apiClient.patch(`/api/projects/${projectId}`, payload)
  return data.project
}

export async function deleteProject(projectId) {
  const { data } = await apiClient.delete(`/api/projects/${projectId}`)
  return data
}

export async function analyseProject(projectId) {
  const { data } = await apiClient.post(`/api/projects/${projectId}/analyse`)
  return data.project
}

export async function updateProjectBrief(projectId, payload) {
  const { data } = await apiClient.put(`/api/projects/${projectId}/brief`, payload)
  return data.project
}

export async function addDeliverable(projectId, payload) {
  const { data } = await apiClient.post(`/api/projects/${projectId}/deliverables`, payload)
  return data.project
}

export async function updateDeliverable(projectId, deliverableId, payload) {
  const { data } = await apiClient.patch(
    `/api/projects/${projectId}/deliverables/${deliverableId}`,
    payload
  )
  return data.project
}

export async function deleteDeliverable(projectId, deliverableId) {
  const { data } = await apiClient.delete(
    `/api/projects/${projectId}/deliverables/${deliverableId}`
  )
  return data.project
}

export async function addQuestion(projectId, payload) {
  const { data } = await apiClient.post(`/api/projects/${projectId}/questions`, payload)
  return data.question
}

export async function updateQuestion(projectId, questionId, payload) {
  const { data } = await apiClient.patch(
    `/api/projects/${projectId}/questions/${questionId}`,
    payload
  )
  return data.question
}

export async function deleteQuestion(projectId, questionId) {
  const { data } = await apiClient.delete(
    `/api/projects/${projectId}/questions/${questionId}`
  )
  return data
}
