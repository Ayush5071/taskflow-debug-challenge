import { useCallback, useState } from 'react';
import { taskService } from '../services/taskService';
import { DEFAULT_TASK_FILTERS } from '../services/taskQuery';
import { useAsync } from './useAsync';
import { useDebounce } from './useDebounce';

/** Task list state for a project: filters, pagination and the fetched page. */
export function useTasks(projectId) {
  const [filters, setFilters] = useState(DEFAULT_TASK_FILTERS);
  const debouncedQ = useDebounce(filters.q, 300);
  const effective = { ...filters, q: debouncedQ };

  const { data, error, loading, reload } = useAsync(
    () => taskService.list(projectId, effective),
    [projectId, effective.status, effective.priority, effective.assignee, effective.q, effective.sort, effective.page, effective.limit]
  );

  /** Change one or more filters. Any change other than page resets to page 1. */
  const updateFilters = useCallback((patch) => {
    setFilters((prev) => {
      const next = { ...prev, ...patch };
      if (!('page' in patch)) next.page = 1;
      return next;
    });
  }, []);

  const resetFilters = useCallback(() => setFilters(DEFAULT_TASK_FILTERS), []);

  return {
    tasks: data?.data || [],
    pagination: data?.pagination || null,
    filters,
    updateFilters,
    resetFilters,
    error,
    loading,
    reload,
  };
}
