import { render, screen, fireEvent } from '@testing-library/react';
import Pagination from '../../../client/src/components/Pagination';
import TaskFilters from '../../../client/src/components/TaskFilters';
import { describeActivity } from '../../../client/src/components/ActivityFeed';
import { buildTaskQuery, countActiveFilters, DEFAULT_TASK_FILTERS } from '../../../client/src/services/taskQuery';

describe('[CORE] Client regression', () => {
  test('pagination shows the range and moves between pages', () => {
    const onPageChange = jest.fn();
    render(<Pagination pagination={{ page: 2, limit: 10, total: 35, totalPages: 4 }} onPageChange={onPageChange} />);
    expect(screen.getByText('11')).toBeInTheDocument();
    expect(screen.getByText('20')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Next' }));
    expect(onPageChange).toHaveBeenCalledWith(3);
  });

  test('pagination is hidden when there is a single page', () => {
    const { container } = render(<Pagination pagination={{ page: 1, limit: 10, total: 4, totalPages: 1 }} onPageChange={() => {}} />);
    expect(container).toBeEmptyDOMElement();
  });

  test('task filters report changes', () => {
    const onChange = jest.fn();
    render(<TaskFilters filters={DEFAULT_TASK_FILTERS} members={[]} onChange={onChange} onReset={() => {}} />);
    fireEvent.change(screen.getByLabelText('Priority'), { target: { value: 'urgent' } });
    expect(onChange).toHaveBeenCalledWith({ priority: 'urgent' });
  });

  test('a single filter is encoded in the query string', () => {
    const qs = new URLSearchParams(buildTaskQuery({ status: 'done', page: 3 }));
    expect(qs.get('status')).toBe('done');
    expect(qs.get('page')).toBe('3');
    expect(qs.get('limit')).toBe('10');
    expect(countActiveFilters({ status: 'done', q: '  ' })).toBe(1);
  });

  test('activity entries are described with the actor name', () => {
    expect(describeActivity({ action: 'task.created', taskTitle: 'Ship it', actor: { name: 'Lee' } })).toBe('Lee created “Ship it”');
  });
});
