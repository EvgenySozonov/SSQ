import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiFetch, type UserRow } from '../api/client';
import { useAuth } from '../auth/AuthProvider';

const allRoles = ['owner', 'manager', 'foreman', 'accountant'] as const;

export function UsersScreen() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [email, setEmail] = useState('');
  const [name, setName] = useState('');
  const [password, setPassword] = useState('');
  const [roles, setRoles] = useState<string[]>(['manager']);
  const [error, setError] = useState<string | null>(null);

  const users = useQuery({
    queryKey: ['users'],
    queryFn: () => apiFetch<{ items: UserRow[] }>('/v1/users'),
  });

  const create = useMutation({
    mutationFn: () =>
      apiFetch<UserRow>('/v1/users', {
        method: 'POST',
        body: JSON.stringify({ email, name, password, roles }),
      }),
    onSuccess: () => {
      setEmail('');
      setName('');
      setPassword('');
      setError(null);
      queryClient.invalidateQueries({ queryKey: ['users'] });
    },
    onError: (e: Error) => setError(e.message),
  });

  const canManage = user?.permissions.includes('users.manage');

  return (
    <div>
      <h1>Пользователи</h1>
      {users.isLoading && <div className="muted">Загрузка…</div>}
      {users.isError && <div className="error">{users.error.message}</div>}
      {users.data && (
        <table>
          <thead>
            <tr>
              <th>Имя</th>
              <th>Email</th>
              <th>Роли</th>
            </tr>
          </thead>
          <tbody>
            {users.data.items.map((row) => (
              <tr key={row.id}>
                <td>{row.name}</td>
                <td>{row.email}</td>
                <td>{row.roles.join(', ')}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}

      {canManage && (
        <>
          <h2>Новый пользователь</h2>
          <form
            onSubmit={(event) => {
              event.preventDefault();
              create.mutate();
            }}
          >
            <input placeholder="Имя" value={name} onChange={(e) => setName(e.target.value)} />
            <input placeholder="Email" value={email} onChange={(e) => setEmail(e.target.value)} />
            <input
              type="password"
              placeholder="Пароль (не короче 8 символов)"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
            <div className="row" style={{ flexWrap: 'wrap' }}>
              {allRoles.map((role) => (
                <label key={role}>
                  <input
                    type="checkbox"
                    checked={roles.includes(role)}
                    onChange={(e) =>
                      setRoles((prev) => (e.target.checked ? [...prev, role] : prev.filter((r) => r !== role)))
                    }
                  />{' '}
                  {role}
                </label>
              ))}
            </div>
            {error && <div className="error">{error}</div>}
            <button className="primary" disabled={create.isPending}>
              Создать
            </button>
          </form>
        </>
      )}
    </div>
  );
}
