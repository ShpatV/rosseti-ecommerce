'use client';

import Link from 'next/link';
import { useState } from 'react';
import { adminKeys, invalidateAdmin, useAdminQuery } from '@/lib/admin-query';
import { ApiError } from '@/lib/api';
import { adminApi, type CreatedReward, type LoyaltyPage, type LoyaltyRow } from '@/lib/admin-api';
import { parsePriceInput } from '@/lib/admin-forms';
import { formatDateTime, telHref } from '@/lib/admin-orders';
import { formatPrice } from '@/lib/money';
import { FormFooter, Message } from './Message';
import { Pager } from './ListParts';
import { AdminForm } from './AdminForm';
import { Collapse } from './Collapse';
import { Avatar } from './Avatar';
import styles from './admin.module.css';

const FILTERS = [
  { id: 'suggested', label: 'To reward' },
  { id: 'all', label: 'All repeat buyers' },
] as const;
type Filter = (typeof FILTERS)[number]['id'];

const offer = (r: { type: 'PERCENT' | 'FIXED'; value: number }) =>
  r.type === 'PERCENT' ? `${r.value}%` : formatPrice(r.value);

/** Repeat buyers (guests too, matched by phone) and one-click personal codes. */
export function LoyaltyList() {
  const [filter, setFilter] = useState<Filter>('suggested');
  const [page, setPage] = useState(1);
  const [open, setOpen] = useState<string>();
  // Kept here: the rewarded row usually leaves the "To reward" list on reload.
  const [created, setCreated] = useState<{ row: LoyaltyRow; reward: CreatedReward }>();

  const params = new URLSearchParams({ filter, page: String(page) });
  const { data, isError } = useAdminQuery<LoyaltyPage>(adminKeys.loyalty(params.toString()), () =>
    adminApi.listLoyalty(params),
  );
  const error = isError ? 'Could not load customers.' : undefined;

  return (
    <>
      {data && (
        <p className={styles.muted}>
          {data.suggestedCount === 1
            ? `1 customer has bought ${data.minOrders} or more times`
            : `${data.suggestedCount} customers have bought ${data.minOrders} or more times`}{' '}
          since their last reward. A thank-you code brings them back.{' '}
          <Link href="/admin/settings">Change the number of orders</Link>
        </p>
      )}
      <div className={styles.tabs} role="tablist" aria-label="Loyalty filter">
        {FILTERS.map((f) => (
          <button
            key={f.id}
            type="button"
            role="tab"
            aria-selected={filter === f.id}
            className={styles.tab}
            onClick={() => {
              setFilter(f.id);
              setPage(1);
            }}
          >
            {f.label}
          </button>
        ))}
      </div>
      <Message>{error}</Message>
      <Collapse open={!!created}>
        {created && (
          <CreatedPanel key={created.reward.code} row={created.row} reward={created.reward} />
        )}
      </Collapse>
      {data && (
        <div className={styles.tableWrap}>
          <table className={`${styles.table} ${styles.stackTable}`}>
            <thead>
              <tr>
                <th>Customer</th>
                <th className={styles.num}>Orders</th>
                <th className={styles.num}>Spent</th>
                <th>Last order</th>
                <th>Last reward</th>
                <th>
                  <span className={styles.visuallyHidden}>Actions</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {data.items.map((r) => (
                <Row
                  key={r.phoneKey}
                  row={r}
                  open={open === r.phoneKey}
                  onToggle={() => setOpen((o) => (o === r.phoneKey ? undefined : r.phoneKey))}
                  onCreated={(reward) => {
                    setCreated({ row: r, reward });
                    setOpen(undefined);
                    void invalidateAdmin('loyalty', 'promotions');
                  }}
                />
              ))}
            </tbody>
          </table>
          {data.items.length === 0 && (
            <p className={styles.muted}>
              {filter === 'suggested' ? 'Nobody to reward right now.' : 'No repeat buyers yet.'}
            </p>
          )}
          <Pager page={data.page} totalPages={data.totalPages} onPage={setPage} />
        </div>
      )}
    </>
  );
}

function Row(props: {
  row: LoyaltyRow;
  open: boolean;
  onToggle: () => void;
  onCreated: (reward: CreatedReward) => void;
}) {
  const { row: r } = props;
  return (
    <>
      <tr aria-label={r.name}>
        <td data-label="Customer">
          <div className={styles.rowMain}>
            <Avatar name={r.name} />
            <div className={styles.rowText}>
              {r.customerId ? (
                <Link href={`/admin/customers/${r.customerId}`}>{r.name}</Link>
              ) : (
                <strong>{r.name}</strong>
              )}
              <span className={styles.sub}>
                <a href={telHref(r.phone)} className={styles.sub}>
                  {r.phone}
                </a>
                {r.email && ` · ${r.email}`}
              </span>
            </div>
          </div>
        </td>
        <td data-label="Orders" className={styles.num}>
          {r.orderCount}
        </td>
        <td data-label="Spent" className={styles.num}>
          {formatPrice(r.spentCents)}
        </td>
        <td data-label="Last order">{formatDateTime(r.lastOrderAt)}</td>
        <td data-label="Last reward">
          {r.reward ? (
            <>
              {r.reward.code} · {offer(r.reward)}{' '}
              <span className={styles.badge}>{r.reward.redeemed ? 'Used' : 'Not used yet'}</span>
            </>
          ) : (
            '—'
          )}
        </td>
        <td className={styles.menuCell}>
          <button
            type="button"
            className={`${styles.secondary} ${styles.small}`}
            aria-expanded={props.open}
            aria-label={`Reward ${r.name}`}
            onClick={props.onToggle}
          >
            Reward
          </button>
        </td>
      </tr>
      {/* The row stays while the form folds away, then takes no space. */}
      <tr className={styles.foldRow}>
        <td colSpan={6}>
          <Collapse open={props.open}>
            <RewardForm row={r} onCreated={props.onCreated} />
          </Collapse>
        </td>
      </tr>
    </>
  );
}

function RewardForm({
  row,
  onCreated,
}: {
  row: LoyaltyRow;
  onCreated: (reward: CreatedReward) => void;
}) {
  const [type, setType] = useState<'PERCENT' | 'FIXED'>('PERCENT');
  const [value, setValue] = useState('10');
  const [days, setDays] = useState('30');
  const [sendEmail, setSendEmail] = useState(!!row.email);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string>();

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(undefined);
    const v = type === 'PERCENT' ? Number(value) : (parsePriceInput(value) ?? NaN);
    if (!Number.isInteger(v) || v <= 0 || (type === 'PERCENT' && v > 100)) {
      setError(type === 'PERCENT' ? 'Enter a percentage from 1 to 100.' : 'Enter an amount in €.');
      return;
    }
    const validDays = Number(days);
    if (!Number.isInteger(validDays) || validDays < 1 || validDays > 365) {
      setError('Enter how many days the code is valid, from 1 to 365.');
      return;
    }
    setSaving(true);
    try {
      const res = await adminApi.createReward({
        phoneKey: row.phoneKey,
        type,
        value: v,
        validDays,
        sendEmail: !!row.email && sendEmail,
      });
      onCreated(res);
    } catch (err) {
      setError(
        err instanceof ApiError && err.status === 403
          ? 'Only admins can give discount codes.'
          : err instanceof ApiError
            ? err.message
            : 'Could not create the code.',
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <AdminForm
      onEdit={() => setError(undefined)}
      className={styles.card}
      aria-label={`Reward ${row.name}`}
      onSubmit={submit}
    >
      <div className={styles.grid2}>
        <label className={styles.field}>
          <span>Type</span>
          <select value={type} onChange={(e) => setType(e.target.value as typeof type)}>
            <option value="PERCENT">Percentage off</option>
            <option value="FIXED">Fixed amount off</option>
          </select>
        </label>
        <label className={styles.field}>
          <span>{type === 'PERCENT' ? 'Percent off (%)' : 'Amount off (€)'}</span>
          <input
            value={value}
            inputMode="decimal"
            required
            onChange={(e) => setValue(e.target.value)}
          />
        </label>
        <label className={styles.field}>
          <span>Valid for (days)</span>
          <input
            value={days}
            inputMode="numeric"
            required
            onChange={(e) => setDays(e.target.value)}
          />
        </label>
        {row.email && (
          <label className={styles.checkbox}>
            <input
              type="checkbox"
              checked={sendEmail}
              onChange={(e) => setSendEmail(e.target.checked)}
            />
            <span>Email the code to {row.email}</span>
          </label>
        )}
      </div>
      <FormFooter error={error}>
        <button type="submit" className={styles.primary} disabled={saving}>
          Create code
        </button>
      </FormFooter>
    </AdminForm>
  );
}

function CreatedPanel({ row, reward: created }: { row: LoyaltyRow; reward: CreatedReward }) {
  const [copied, setCopied] = useState(false);
  return (
    <div className={styles.card}>
      <p role="status" className={styles.success}>
        Code <strong>{created.code}</strong> ({offer(created)}) created for {row.name}, one use,
        only with their phone number.
        {created.emailQueued && created.email ? ` Emailed to ${created.email}.` : ''}
      </p>
      <label className={styles.field}>
        <span>Message to send</span>
        <textarea readOnly rows={3} value={created.message} />
      </label>
      <div className={styles.actions}>
        <button
          type="button"
          className={styles.secondary}
          onClick={() =>
            navigator.clipboard
              ?.writeText(created.message)
              .then(() => setCopied(true))
              .catch(() => undefined)
          }
        >
          {copied ? 'Copied' : 'Copy message'}
        </button>
        <a
          className={styles.secondary}
          href={`sms:${row.phone.replace(/[^\d+]/g, '')}?body=${encodeURIComponent(created.message)}`}
        >
          Send as SMS
        </a>
      </div>
    </div>
  );
}
