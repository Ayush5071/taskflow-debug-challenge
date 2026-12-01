import { buildTaskQuery } from '../../../client/src/services/taskQuery';

describe('[ISSUE-03] Combined task filtering', () => {
  test('the task list request carries every selected filter', () => {
    const qs = new URLSearchParams(buildTaskQuery({ status: 'in_progress', priority: 'high' }));
    expect(qs.get('status')).toBe('in_progress');
    expect(qs.get('priority')).toBe('high');
  });
});
