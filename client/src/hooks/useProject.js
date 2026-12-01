import { projectService } from '../services/projectService';
import { useAsync } from './useAsync';

export function useProject(projectId) {
  const { data, error, loading, reload, setData } = useAsync(() => projectService.get(projectId), [projectId]);
  const project = data?.project || null;
  return {
    project,
    isAdmin: project?.myRole === 'admin',
    error,
    loading,
    reload,
    setProject: (p) => setData({ project: p }),
  };
}
