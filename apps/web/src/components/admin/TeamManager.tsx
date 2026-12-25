'use client';

import { useState } from 'react';
import { adminKeys, adminQueryClient, useAdminQuery } from '@/lib/admin-query';
import { ApiError } from '@/lib/api';
import { adminApi, type TeamMember } from '@/lib/admin-api';
import { formatDateTime } from '@/lib/admin-orders';
import { AdminForm } from './AdminForm';
import { Collapse } from './Collapse';
import { FormFooter, Message } from './Message';
import feedback from './Feedback.module.css';
import styles from './admin.module.css';
import { TableSkeleton } from './TableSkeleton';

const MIN_PASSWORD = 12;
const errorText = (e: unknown, fallback: string) =>
  e instanceof ApiError
    ? e.status === 409
      ? 'Someone with this email is already on the team.'
      : e.status === 403
        ? 'Only admins can manage the team.'
        : e.message
    : fallback;

/** Admins add people, change roles, switch accounts off and set new passwords. */
export function TeamManager({ currentId }: { currentId?: string }) {
  const { data: team, error: loadFailure } = useAdminQuery(adminKeys.team, adminApi.listTeam);
  const loadError = loadFailure ? errorText(loadFailure, 'Could not load the team.') : undefined;
  const setTeam = (next: (t: TeamMember[] | undefined) => TeamMember[] | undefined) =>
    adminQueryClient().setQueryData<TeamMember[]>(adminKeys.team, next);
  const [error, setError] = useState<string>();
  const [status, setStatus] = useState<string>();
  const [busy, setBusy] = useState<string>();
  const [resetFor, setResetFor] = useState<TeamMember>();
  const [newPassword, setNewPassword] = useState('');
  const [add, setAdd] = useState({
    name: '',
    email: '',
    role: 'STAFF' as TeamMember['role'],
    password: '',
  });
  const [addError, setAddError] = useState<string>();

  if (loadError) {
    return (
      <p role="alert" className={styles.error}>
        {loadError}
      </p>
    );
  }
  if (!team) return <TableSkeleton columns={4} rows={3} />;

  const replace = (m: TeamMember) => setTeam((t) => t?.map((x) => (x.id === m.id ? m : x)));

  async function update(m: TeamMember, body: Parameters<typeof adminApi.updateTeamMember>[1]) {
    setError(undefined);
    setStatus(undefined);
    setBusy(m.id);
    try {
      replace(await adminApi.updateTeamMember(m.id, body));
    } catch (e) {
      setError(errorText(e, 'Could not save.'));
    } finally {
      setBusy(undefined);
    }
  }

  async function submitAdd(e: React.FormEvent) {
    e.preventDefault();
    setAddError(undefined);
    if (!add.name.trim() || !add.email.trim()) return setAddError('Name and email are required.');
    if (add.password.length < MIN_PASSWORD)
      return setAddError(`Use at least ${MIN_PASSWORD} characters.`);
    setBusy('add');
    try {
      const m = await adminApi.addTeamMember({
        ...add,
        name: add.name.trim(),
        email: add.email.trim(),
      });
      setTeam((t) => [...(t ?? []), m]);
      setAdd({ name: '', email: '', role: 'STAFF', password: '' });
      setStatus(`${m.name} can now sign in. Share the temporary password in person.`);
    } catch (err) {
      setAddError(errorText(err, 'Could not add.'));
    } finally {
      setBusy(undefined);
    }
  }

  async function submitPassword(e: React.FormEvent) {
    e.preventDefault();
    if (!resetFor) return;
    setError(undefined);
    if (newPassword.length < MIN_PASSWORD)
      return setError(`Use at least ${MIN_PASSWORD} characters.`);
    setBusy(resetFor.id);
    try {
      await adminApi.setTeamPassword(resetFor.id, newPassword);
      replace({ ...resetFor, locked: false });
      setStatus(`Password changed. ${resetFor.name} was signed out everywhere.`);
      setResetFor(undefined);
      setNewPassword('');
    } catch (err) {
      setError(errorText(err, 'Could not change the password.'));
    } finally {
      setBusy(undefined);
    }
  }

  return (
    <div className={styles.appear}>
      <section className={styles.card}>
        <h2>Team</h2>
        <div className={styles.tableWrap}>
          <table className={`${styles.table} ${styles.stackTable}`}>
            <thead>
              <tr>
                <th>Name</th>
                <th>Email</th>
                <th>Role</th>
                <th>Status</th>
                <th>Last sign-in</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {team.map((m) => {
                const self = m.id === currentId;
                return (
                  <tr key={m.id} aria-label={`${m.name} ${m.email}`}>
                    <td data-label="Name">
                      <span>
                        {m.name} {self && <span className={styles.muted}>(you)</span>}
                      </span>
                    </td>
                    <td data-label="Email">{m.email}</td>
                    <td data-label="Role">
                      <select
                        aria-label={`Role for ${m.name}`}
                        className={styles.input}
                        value={m.role}
                        disabled={self || busy === m.id}
                        onChange={(e) => update(m, { role: e.target.value as TeamMember['role'] })}
                      >
                        <option value="STAFF">Staff</option>
                        <option value="ADMIN">Admin</option>
                      </select>
                    </td>
                    <td data-label="Status">
                      <span>
                        <span
                          className={`${styles.badge} ${m.active ? styles.badgeDELIVERED : styles.badgeOut}`}
                        >
                          {m.active ? 'Active' : 'Switched off'}
                        </span>
                        {m.locked && <span className={styles.muted}> · locked</span>}
                      </span>
                    </td>
                    <td data-label="Last sign-in">
                      {m.lastLoginAt ? formatDateTime(m.lastLoginAt) : 'Never'}
                    </td>
                    <td data-label="Actions">
                      <div className={styles.actions} style={{ marginTop: 0 }}>
                        {!self && (
                          <button
                            type="button"
                            className={m.active ? styles.danger : styles.secondary}
                            disabled={busy === m.id}
                            aria-label={`${m.active ? 'Switch off' : 'Switch on'} ${m.name}`}
                            onClick={() => update(m, { active: !m.active })}
                          >
                            {m.active ? 'Switch off' : 'Switch on'}
                          </button>
                        )}
                        {!self && (
                          <button
                            type="button"
                            className={styles.secondary}
                            onClick={() => {
                              setResetFor(m);
                              setNewPassword('');
                              setError(undefined);
                            }}
                          >
                            New password <span className={styles.visuallyHidden}>for {m.name}</span>
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <div>
          <Collapse open={!!resetFor}>
            {resetFor && (
              <form className={styles.inlineForm} onSubmit={submitPassword}>
                <label htmlFor="team-new-password" className={styles.visuallyHidden}>
                  New password for {resetFor.name}
                </label>
                <input
                  id="team-new-password"
                  type="password"
                  autoComplete="new-password"
                  placeholder={`New password for ${resetFor.name}`}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                />
                <button type="submit" className={styles.primary} disabled={busy === resetFor.id}>
                  Set password
                </button>
                <button
                  type="button"
                  className={styles.secondary}
                  onClick={() => setResetFor(undefined)}
                >
                  Cancel
                </button>
              </form>
            )}
          </Collapse>
          <Message className={feedback.footerMessage}>{error}</Message>
          <Message tone="success" className={feedback.footerMessage}>
            {error ? undefined : status}
          </Message>
        </div>
      </section>

      <AdminForm
        onEdit={() => setAddError(undefined)}
        className={styles.card}
        onSubmit={submitAdd}
        aria-label="Add a team member"
        noValidate
      >
        <h2>Add a team member</h2>
        <div className={styles.grid2}>
          <div className={styles.field}>
            <label htmlFor="add-name">Name</label>
            <input
              id="add-name"
              value={add.name}
              maxLength={120}
              onChange={(e) => setAdd({ ...add, name: e.target.value })}
            />
          </div>
          <div className={styles.field}>
            <label htmlFor="add-email">Email</label>
            <input
              id="add-email"
              type="email"
              value={add.email}
              maxLength={254}
              onChange={(e) => setAdd({ ...add, email: e.target.value })}
            />
          </div>
          <div className={styles.field}>
            <label htmlFor="add-role">Role</label>
            <select
              id="add-role"
              value={add.role}
              onChange={(e) => setAdd({ ...add, role: e.target.value as TeamMember['role'] })}
            >
              <option value="STAFF">Staff: orders, products, stock</option>
              <option value="ADMIN">Admin: also prices, settings, refunds, team</option>
            </select>
          </div>
          <div className={styles.field}>
            <label htmlFor="add-password">Temporary password</label>
            <input
              id="add-password"
              type="password"
              autoComplete="new-password"
              value={add.password}
              onChange={(e) => setAdd({ ...add, password: e.target.value })}
            />
          </div>
        </div>
        <FormFooter error={addError}>
          <button type="submit" className={styles.primary} disabled={busy === 'add'}>
            Add
          </button>
        </FormFooter>
      </AdminForm>
    </div>
  );
}
