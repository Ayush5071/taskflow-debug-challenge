import { api } from './api';
import { buildTaskQuery } from './taskQuery';

export const taskService = {
  list: (projectId, filters) => api.get(`/projects/${projectId}/tasks`, { query: buildTaskQuery(filters) }),
  get: (projectId, taskId) => api.get(`/projects/${projectId}/tasks/${taskId}`),
  create: (projectId, data) => api.post(`/projects/${projectId}/tasks`, data),
  /** `version` must be the version the user last saw (optimistic concurrency). */
  update: (projectId, taskId, data, version) =>
    api.patch(`/projects/${projectId}/tasks/${taskId}`, { ...data, version }),
  remove: (projectId, taskId) => api.delete(`/projects/${projectId}/tasks/${taskId}`),
};
