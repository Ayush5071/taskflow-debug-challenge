import { api } from './api';

export const projectService = {
  list: () => api.get('/projects'),
  get: (projectId) => api.get(`/projects/${projectId}`),
  create: (data) => api.post('/projects', data),
  update: (projectId, data) => api.patch(`/projects/${projectId}`, data),
  remove: (projectId) => api.delete(`/projects/${projectId}`),

  members: (projectId) => api.get(`/projects/${projectId}/members`),
  addMember: (projectId, email, role) => api.post(`/projects/${projectId}/members`, { email, role }),
  updateMemberRole: (projectId, userId, role) => api.patch(`/projects/${projectId}/members/${userId}`, { role }),
  removeMember: (projectId, userId) => api.delete(`/projects/${projectId}/members/${userId}`),

  dashboard: (projectId) => api.get(`/projects/${projectId}/dashboard`),
  activity: (projectId, { page = 1, limit = 20, taskId } = {}) =>
    api.get(`/projects/${projectId}/activity`, {
      query: { page, limit, ...(taskId ? { taskId } : {}) },
    }),
};
