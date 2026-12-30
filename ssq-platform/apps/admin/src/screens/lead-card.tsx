import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiFetch, type Lead, type LeadEvent, type LeadStatus } from '../api/client';

const nextStatuses: Record<LeadStatus, LeadStatus[]> = {
  new: ['contacted', 'rejected'],
  contacted: ['qualified', 'rejected'],
  qualified: ['rejected'],
  converted: [],
  rejected: ['new'],
};

export function LeadCard() {
  const { id } = useParams<{ id: string }>();
  const queryClient = useQueryClient();
  const [comment, setComment] = useState('');
  const [mode, setMode] = useState<'new' | 'existing'>('new');
  const [displayName, setDisplayName] = useState('');
  const [phoneQuery, setPhoneQuery] = useState('');
  const [foundClient, setFoundClient] = useState<{ id: string; display_name: string } | null>(null);
  const [projectTitle, setProjectTitle] = useState('');
  const [error, setError] = useState<string | null>(null);

  const lead = useQuery({
    queryKey: ['lead', id],
    queryFn: () => apiFetch<Lead>(`/v1/leads/${id}`),
  });
  const events = useQuery({
    queryKey: ['lead-events', id],
    queryFn: () => apiFetch<{ items: LeadEvent[] }>(`/v1/leads/${id}/events`),
  });

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ['lead', id] });
    queryClient.invalidateQueries({ queryKey: ['lead-events', id] });
    queryClient.invalidateQueries({ queryKey: ['leads'] });
  };

  const changeStatus = useMutation({
    mutationFn: (status: LeadStatus) =>
      apiFetch(`/v1/leads/${id}/status`, {
        method: 'POST',
        body: JSON.stringify({ status, comment: comment || undefined }),
      }),
    onSuccess: () => {
      setComment('');
      setError(null);
      invalidate();
    },
    onError: (e: Error) => setError(e.message),
  });

  const convert = useMutation({
    mutationFn: () =>
      apiFetch(`/v1/leads/${id}/convert`, {
        method: 'POST',
        body: JSON.stringify({
          choice:
            mode === 'existing'
              ? { mode: 'existing', clientId: foundClient?.id }
              : { mode: 'new', client: { kind: 'person', displayName } },
          project: { title: projectTitle },
        }),
      }),
    onSuccess: () => {
      setError(null);
      invalidate();
    },
    onError: (e: Error) => setError(e.message),
  });

  if (lead.isLoading) return <div className="muted">Загрузка…</div>;
  if (lead.isError) return <div className="error">{lead.error.message}</div>;
  const data = lead.data!;

  return (
    <div>
      <div className="row" style={{ justifyContent: 'space-between', marginBottom: 16 }}>
        <h1>{data.name}</h1>
        <Link to="/leads" className="muted">
          ← к списку
        </Link>
      </div>

      <div className="grid">
        <div className="card">
          <div className="row" style={{ justifyContent: 'space-between' }}>
            <span className={`badge ${data.status}`}>{data.status}</span>
            <span className="muted">{new Date(data.created_at).toLocaleString('ru-RU')}</span>
          </div>
          <h2>Данные</h2>
          <table>
            <tbody>
              <tr>
                <th>Телефон</th>
                <td>{data.phone_raw}</td>
              </tr>
              <tr>
                <th>Email</th>
                <td>{data.email ?? '—'}</td>
              </tr>
              <tr>
                <th>Источник</th>
                <td>{data.source}</td>
              </tr>
              <tr>
                <th>Сообщение</th>
                <td>{data.message || '—'}</td>
              </tr>
            </tbody>
          </table>

          <h2>История</h2>
          <div className="timeline">
            {(events.data?.items ?? []).map((event) => (
              <div className="item" key={event.id}>
                <div>
                  {event.kind}
                  {event.to_status ? ` → ${event.to_status}` : ''}
                </div>
                <div className="muted">{new Date(event.created_at).toLocaleString('ru-RU')}</div>
                {event.comment && <div>{event.comment}</div>}
              </div>
            ))}
          </div>
        </div>

        <div className="card">
          <h2 style={{ marginTop: 0 }}>Действия</h2>
          {data.status !== 'converted' && (
            <>
              <textarea
                placeholder="Комментарий к смене статуса"
                value={comment}
                onChange={(e) => setComment(e.target.value)}
                rows={3}
              />
              <div className="row" style={{ flexWrap: 'wrap' }}>
                {nextStatuses[data.status].map((status) => (
                  <button key={status} onClick={() => changeStatus.mutate(status)} disabled={changeStatus.isPending}>
                    {status}
                  </button>
                ))}
              </div>

              {(data.status === 'contacted' || data.status === 'qualified') && (
                <>
                  <h2>Конвертировать</h2>
                  <div className="row">
                    <label>
                      <input type="radio" checked={mode === 'new'} onChange={() => setMode('new')} /> новый клиент
                    </label>
                    <label>
                      <input type="radio" checked={mode === 'existing'} onChange={() => setMode('existing')} /> существующий
                    </label>
                  </div>
                  {mode === 'new' ? (
                    <input
                      placeholder="Имя клиента"
                      value={displayName}
                      onChange={(e) => setDisplayName(e.target.value)}
                    />
                  ) : (
                    <div className="row">
                      <input
                        placeholder="Телефон для поиска"
                        value={phoneQuery}
                        onChange={(e) => setPhoneQuery(e.target.value)}
                      />
                      <button
                        onClick={async () => {
                          const res = await apiFetch<{ client: { id: string; display_name: string } | null }>(
                            `/v1/clients/find?phone=${encodeURIComponent(phoneQuery)}`,
                          );
                          setFoundClient(res.client);
                        }}
                      >
                        Найти
                      </button>
                      {foundClient && <span className="muted">{foundClient.display_name}</span>}
                    </div>
                  )}
                  <input
                    placeholder="Название проекта"
                    value={projectTitle}
                    onChange={(e) => setProjectTitle(e.target.value)}
                  />
                  <button
                    className="primary"
                    onClick={() => convert.mutate()}
                    disabled={
                      convert.isPending ||
                      !projectTitle ||
                      (mode === 'new' ? !displayName : !foundClient)
                    }
                  >
                    Создать клиента и проект
                  </button>
                </>
              )}
            </>
          )}

          {data.status === 'converted' && (
            <div className="muted">
              Клиент: {data.converted_client_id}
              <br />
              Проект: {data.converted_project_id}
            </div>
          )}

          {error && <div className="error">{error}</div>}
        </div>
      </div>
    </div>
  );
}
