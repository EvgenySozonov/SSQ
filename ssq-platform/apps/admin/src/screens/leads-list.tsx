import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useInfiniteQuery } from '@tanstack/react-query';
import { apiFetch, type Lead, type LeadStatus } from '../api/client';

const statuses: LeadStatus[] = ['new', 'contacted', 'qualified', 'converted', 'rejected'];

export function LeadsList() {
  const [status, setStatus] = useState<LeadStatus | ''>('');
  const query = useInfiniteQuery({
    queryKey: ['leads', status],
    initialPageParam: '',
    queryFn: ({ pageParam }) => {
      const params = new URLSearchParams({ limit: '20' });
      if (status) params.set('status', status);
      if (pageParam) params.set('cursor', pageParam);
      return apiFetch<{ items: Lead[]; nextCursor: string | null }>(`/v1/leads?${params}`);
    },
    getNextPageParam: (last) => last.nextCursor ?? undefined,
  });

  const items = query.data?.pages.flatMap((p) => p.items) ?? [];

  return (
    <div>
      <div className="row" style={{ justifyContent: 'space-between', marginBottom: 16 }}>
        <h1>Заявки</h1>
        <select value={status} onChange={(e) => setStatus(e.target.value as LeadStatus | '')} style={{ width: 180 }}>
          <option value="">Все статусы</option>
          {statuses.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>
      </div>

      {query.isLoading && <div className="muted">Загрузка…</div>}
      {query.isError && <div className="error">{query.error.message}</div>}
      {!query.isLoading && items.length === 0 && <div className="muted">Заявок нет</div>}

      {items.length > 0 && (
        <table>
          <thead>
            <tr>
              <th>Имя</th>
              <th>Телефон</th>
              <th>Источник</th>
              <th>Статус</th>
              <th>Создана</th>
            </tr>
          </thead>
          <tbody>
            {items.map((lead) => (
              <tr key={lead.id}>
                <td>
                  <Link to={`/leads/${lead.id}`}>{lead.name}</Link>
                </td>
                <td>{lead.phone_raw}</td>
                <td>{lead.source}</td>
                <td>
                  <span className={`badge ${lead.status}`}>{lead.status}</span>
                </td>
                <td>{new Date(lead.created_at).toLocaleDateString('ru-RU')}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}

      {query.hasNextPage && (
        <div style={{ marginTop: 16 }}>
          <button onClick={() => query.fetchNextPage()} disabled={query.isFetchingNextPage}>
            {query.isFetchingNextPage ? 'Загружаем…' : 'Показать ещё'}
          </button>
        </div>
      )}
    </div>
  );
}
