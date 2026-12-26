'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Select } from '@/components/ui/Select';
import { getDictionary } from '@/i18n/dictionaries';
import { adminApi } from '@/lib/admin-api';
import {
  CUSTOM_ACTION_LABELS,
  CUSTOM_STATUS_LABELS,
  CUSTOM_STATUS_TONE,
  formatDay,
  MEASURED,
  suggestDeposit,
  visitText,
  type AdminCustomRequest,
} from '@/lib/admin-custom';
import { centsToInput, parsePriceInput } from '@/lib/admin-forms';
import { formatDateTime, telHref } from '@/lib/admin-orders';
import { adminKeys, adminQueryClient, invalidateAdmin, useAdminQuery } from '@/lib/admin-query';
import { ApiError } from '@/lib/api';
import { parseCm, type CustomStatus, type Fit } from '@/lib/custom-made';
import { formatPrice } from '@/lib/money';
import { useStaff } from './AdminShell';
import { CustomDesign } from './CustomDesign';
import { CustomFile } from './CustomFile';
import { CustomPeople } from './CustomPeople';
import { DetailSkeleton } from './TableSkeleton';
import { AdminForm } from './AdminForm';
import { AdminHeader } from './AdminHeader';
import { ConfirmButton } from './ConfirmButton';
import { FormFooter } from './Message';
import { notify } from './Toaster';
import styles from './admin.module.css';
import own from './Custom.module.css';

const c = getDictionary('en').custom;
const labels = c.measure as Record<string, string>;

/** Runs a save; false when it failed (the message is on screen). */
type Save = (run: () => Promise<AdminCustomRequest>) => Promise<boolean>;

/** One custom-made request: what to make, for whom, at what price, and the next step. */
export function CustomDetail({ id }: { id: string }) {
  const router = useRouter();
  const staff = useStaff();
  const { data: request, error: queryError } = useAdminQuery(adminKeys.customRequest(id), () =>
    adminApi.getCustom(id),
  );
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState('');

  if (queryError && !request) {
    return (
      <p className={styles.error}>
        {queryError instanceof ApiError && queryError.status === 404
          ? 'Request not found.'
          : 'Could not load the request.'}
      </p>
    );
  }
  if (!request) return <DetailSkeleton />;

  const save: Save = async (run) => {
    setBusy(true);
    try {
      adminQueryClient().setQueryData(adminKeys.customRequest(id), await run());
      return true;
    } catch (e) {
      if (e instanceof ApiError && e.status === 409) {
        // The customer or a colleague was faster: show what is true now.
        await invalidateAdmin('custom');
        notify('This request changed in the meantime. Check it and try again.', 'error');
      } else notify(e instanceof ApiError ? e.message : 'Could not save.', 'error');
      return false;
    } finally {
      setBusy(false);
    }
  };
  const { version } = request;
  async function move(status: CustomStatus) {
    const ok = await save(() =>
      adminApi.moveCustom(id, { version, status, note: note.trim() || undefined }),
    );
    if (ok) {
      setNote('');
    }
  }
  async function remove() {
    setBusy(true);
    try {
      await adminApi.deleteCustom(id);
      notify(`Request ${request!.requestNumber} deleted.`);
      router.push('/admin/custom');
    } catch (e) {
      notify(e instanceof ApiError ? e.message : 'Could not delete the request.', 'error');
      setBusy(false);
    }
  }

  const visit = visitText(request);
  const forward = request.nextStatuses.filter((s) => s !== 'CANCELLED');
  const canCancel = request.nextStatuses.includes('CANCELLED');
  const closed = request.nextStatuses.length === 0;
  const canPrice = request.status === 'NEW' || request.status === 'PRICED';

  return (
    <div className={styles.appear}>
      <AdminHeader
        back={{ href: '/admin/custom', label: 'All requests' }}
        title={`Request ${request.requestNumber}`}
        badge={
          <span className={`${styles.badge} ${styles[CUSTOM_STATUS_TONE[request.status]] ?? ''}`}>
            {CUSTOM_STATUS_LABELS[request.status]}
          </span>
        }
        actions={
          <Link href={`/admin/custom/${id}/sheet`} className={styles.secondary}>
            Tailor sheet
          </Link>
        }
      >
        {formatDateTime(request.createdAt)}
      </AdminHeader>
      {request.changeRequest && request.status === 'NEW' && (
        <section className={styles.card} aria-label="Change asked for">
          <h2>The customer asked for a change</h2>
          <blockquote className={own.quote}>{request.changeRequest}</blockquote>
        </section>
      )}

      {canPrice ? (
        <PriceForm key={`price-${version}`} request={request} busy={busy} save={save} />
      ) : (
        <section className={styles.card}>
          <h2>Price</h2>
          <dl className={styles.dl}>
            <dt>Price</dt>
            <dd>{request.priceCents === null ? '–' : formatPrice(request.priceCents)}</dd>
            <dt>Deposit</dt>
            <dd>
              {request.depositCents ? formatPrice(request.depositCents) : 'None'}
              {request.depositPaidAt && ` · paid ${formatDateTime(request.depositPaidAt)}`}
            </dd>
            {request.shopMessage && (
              <>
                <dt>Message</dt>
                <dd>{request.shopMessage}</dd>
              </>
            )}
          </dl>
        </section>
      )}

      {(forward.length > 0 || canCancel) && (
        <section className={styles.card} aria-label="Next step">
          <label className={styles.field}>
            <span>Note for the history (optional, staff only)</span>
            <input value={note} maxLength={500} onChange={(e) => setNote(e.target.value)} />
          </label>
          <div className={styles.actions}>
            {forward.map((s, i) => (
              <button
                key={s}
                type="button"
                className={i === 0 ? styles.primary : styles.secondary}
                disabled={busy}
                onClick={() => move(s)}
              >
                {s === 'IN_PROGRESS' && request.status === 'READY'
                  ? 'Back to the workshop'
                  : CUSTOM_ACTION_LABELS[s]}
              </button>
            ))}
            {canCancel && (
              <ConfirmButton
                title={`Cancel request ${request.requestNumber}?`}
                confirm="Yes, cancel it"
                disabled={busy}
                onConfirm={() => move('CANCELLED')}
              >
                {CUSTOM_ACTION_LABELS.CANCELLED}
              </ConfirmButton>
            )}
          </div>
        </section>
      )}

      <section className={styles.card}>
        <h2>
          {c.garments[request.garment]}
          {request.quantity > 1 ? ` × ${request.quantity}` : ''}
        </h2>
        <CustomDesign request={request} />
        {request.people && <CustomPeople people={request.people} />}
        {request.notes && (
          <div>
            <h3>Customer’s notes</h3>
            <p className={own.quote}>{request.notes}</p>
          </div>
        )}
        {request.wantedBy && (
          <p style={{ margin: 0 }}>
            Needed by <strong>{formatDay(request.wantedBy)}</strong>
          </p>
        )}
      </section>

      {visit && request.status === 'NEW' && (
        <section className={styles.card} aria-label="Visit">
          <h2>Wants to visit: {visit}</h2>
          <p style={{ margin: 0 }}>
            Call <a href={telHref(request.customerPhone)}>{request.customerPhone}</a> to agree on
            the time.
          </p>
        </section>
      )}

      {request.files.length > 0 && (
        <section className={styles.card}>
          <h2>Files</h2>
          <ul className={own.files}>
            {request.files.map((f) => (
              <CustomFile key={f.id} requestId={id} file={f} />
            ))}
          </ul>
        </section>
      )}

      <MeasurementsForm key={`m-${version}`} request={request} busy={busy} save={save} />

      <div className={styles.grid2}>
        <section className={styles.card}>
          <h2>Customer</h2>
          <dl className={styles.dl}>
            <dt>Name</dt>
            <dd>
              {request.customerId ? (
                <Link href={`/admin/customers/${request.customerId}`}>{request.customerName}</Link>
              ) : (
                request.customerName
              )}
            </dd>
            <dt>Phone</dt>
            <dd>
              <a href={telHref(request.customerPhone)}>{request.customerPhone}</a>
            </dd>
            <dt>Email</dt>
            <dd>
              {request.customerEmail ? (
                <a href={`mailto:${request.customerEmail}`}>{request.customerEmail}</a>
              ) : (
                'None: call with the price'
              )}
            </dd>
            {request.customerCity && (
              <>
                <dt>City</dt>
                <dd>{request.customerCity}</dd>
              </>
            )}
            <dt>Language</dt>
            <dd>{request.locale === 'sq' ? 'Albanian' : 'English'}</dd>
            <dt>Their page</dt>
            <dd>
              <a
                href={`${request.locale === 'sq' ? '/sq' : ''}/custom/request/${request.accessKey}`}
                target="_blank"
                rel="noopener noreferrer"
              >
                Open
              </a>
            </dd>
          </dl>
          <StaffNote key={`n-${version}`} request={request} busy={busy} save={save} />
        </section>
        <section className={styles.card} style={{ alignContent: 'start' }}>
          <h2>History</h2>
          <ol className={styles.timeline}>
            <li>
              <strong>Sent by the customer</strong> · {formatDateTime(request.createdAt)}
            </li>
            {request.history.map((h, i) => (
              <li key={i}>
                <strong>
                  {h.status
                    ? CUSTOM_STATUS_LABELS[h.status]
                    : `Changed ${h.edited?.join(' and ') ?? ''}`.trim()}
                </strong>
                {h.priceCents !== undefined && ` ${formatPrice(h.priceCents)}`} ·{' '}
                {formatDateTime(h.at)}
                {h.actor && <span className={styles.muted}> by {h.actor}</span>}
                {h.note && <div>{h.note}</div>}
              </li>
            ))}
          </ol>
        </section>
      </div>

      {closed && staff?.role === 'ADMIN' && (
        <section className={styles.card}>
          <h2>Delete</h2>
          <p className={styles.muted} style={{ margin: 0 }}>
            Removes the request with its files and measurements for good.
          </p>
          <div className={styles.actions}>
            <ConfirmButton
              title={`Delete request ${request.requestNumber}?`}
              text="Its measurements and files are deleted for good. This cannot be undone."
              confirm="Yes, delete for good"
              disabled={busy}
              onConfirm={remove}
            >
              Delete request
            </ConfirmButton>
          </div>
        </section>
      )}
    </div>
  );
}

interface FormProps {
  request: AdminCustomRequest;
  busy: boolean;
  save: Save;
}

function PriceForm({ request, busy, save }: FormProps) {
  const { data: menu } = useAdminQuery(adminKeys.customOptions, adminApi.getCustomOptions);
  const start = request.priceCents ?? request.estimateCents;
  const [price, setPrice] = useState(start === null ? '' : centsToInput(start));
  /** undefined = follow the suggestion. */
  const [deposit, setDeposit] = useState(
    request.depositCents === null ? undefined : centsToInput(request.depositCents),
  );
  const [message, setMessage] = useState(request.shopMessage ?? '');
  const [problem, setProblem] = useState<string>();
  const priceCents = parsePriceInput(price);
  const percent = menu?.options.depositPercent ?? 0;
  const suggested = priceCents ? centsToInput(suggestDeposit(priceCents, percent)) : '';

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const depositCents = parsePriceInput((deposit ?? suggested) || '0');
    if (!priceCents) return setProblem('Enter the price in €, e.g. 349 or 349,50.');
    if (depositCents === null || depositCents > priceCents) {
      return setProblem('Enter a deposit from 0 up to the price.');
    }
    setProblem(undefined);
    void save(() =>
      adminApi.priceCustom(request.id, {
        version: request.version,
        priceCents,
        depositCents,
        message: message.trim() || undefined,
      }),
    );
  }

  return (
    <AdminForm
      onEdit={() => setProblem(undefined)}
      className={styles.card}
      onSubmit={submit}
      aria-label="Price"
    >
      <h2>{request.status === 'PRICED' ? 'Price sent' : 'Set the price'}</h2>
      <p className={styles.muted} style={{ margin: 0 }}>
        {request.estimateCents === null
          ? 'The customer has seen no estimate.'
          : `The customer saw an estimate of ${formatPrice(request.estimateCents)}.`}{' '}
        {request.customerEmail
          ? 'Saving emails the price with a link to accept it.'
          : 'There is no email address: call the customer after saving.'}
      </p>
      <div className={styles.grid2}>
        <label className={styles.field}>
          <span>Price for everything (€)</span>
          <input value={price} inputMode="decimal" onChange={(e) => setPrice(e.target.value)} />
        </label>
        <label className={styles.field}>
          <span>Deposit before you start (€)</span>
          <input
            value={deposit ?? suggested}
            inputMode="decimal"
            onChange={(e) => setDeposit(e.target.value)}
          />
        </label>
      </div>
      <label className={styles.field}>
        <span>Message to the customer (optional)</span>
        <textarea value={message} maxLength={1000} onChange={(e) => setMessage(e.target.value)} />
      </label>
      <FormFooter error={problem}>
        <button type="submit" className={styles.primary} disabled={busy}>
          {request.status === 'PRICED' ? 'Send new price' : 'Send price'}
        </button>
      </FormFooter>
    </AdminForm>
  );
}

function MeasurementsForm({ request, busy, save }: FormProps) {
  const m = request.measurements;
  const [values, setValues] = useState<Record<string, string>>(() =>
    Object.fromEntries(request.measurementFields.map((k) => [k, cm(m.values[k])])),
  );
  const [body, setBody] = useState({
    usualSize: m.usualSize ?? '',
    height: cm(m.heightCm),
    weight: cm(m.weightKg),
    fit: m.fit ?? '',
  });
  const [problem, setProblem] = useState<string>();

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const numbers: Record<string, number> = {};
    for (const key of request.measurementFields) {
      const n = parseCm(values[key] ?? '');
      if (n === undefined) continue;
      if (Number.isNaN(n)) return setProblem(`${labels[key]}: enter centimetres, e.g. 101,5.`);
      numbers[key] = n;
    }
    const heightCm = parseCm(body.height);
    const weightKg = parseCm(body.weight);
    if (Number.isNaN(heightCm) || Number.isNaN(weightKg)) {
      return setProblem('Enter height and weight as numbers.');
    }
    setProblem(undefined);
    void save(() =>
      adminApi.updateCustom(request.id, {
        version: request.version,
        measurements: {
          usualSize: body.usualSize.trim() || undefined,
          heightCm: heightCm && Math.round(heightCm),
          weightKg: weightKg && Math.round(weightKg),
          fit: (body.fit || undefined) as Fit | undefined,
          values: numbers,
        },
      }),
    );
  }
  const text = (key: 'usualSize' | 'height' | 'weight', label: string) => (
    <label className={styles.field}>
      <span>{label}</span>
      <input value={body[key]} onChange={(e) => setBody({ ...body, [key]: e.target.value })} />
    </label>
  );

  return (
    <AdminForm
      onEdit={() => setProblem(undefined)}
      className={styles.card}
      onSubmit={submit}
      aria-label="Measurements"
    >
      <h2>Measurements</h2>
      <p className={styles.muted} style={{ margin: 0 }}>
        {MEASURED[request.measureMethod]}. Fill in or correct them here; all in cm.
      </p>
      <div className={own.measures}>
        {request.measurementFields.map((k) => (
          <label key={k} className={styles.field}>
            <span>{labels[k] ?? k}</span>
            <input
              value={values[k] ?? ''}
              inputMode="decimal"
              onChange={(e) => setValues({ ...values, [k]: e.target.value })}
            />
          </label>
        ))}
        {text('height', 'Height (cm)')}
        {text('weight', 'Weight (kg)')}
        {text('usualSize', 'Usual size')}
        <label className={styles.field}>
          <span>Fit</span>
          <Select
            value={body.fit}
            onValueChange={(fit) => setBody({ ...body, fit })}
            options={[
              { value: '', label: '–' },
              ...(['slim', 'regular', 'relaxed'] as const).map((f) => ({
                value: f,
                label: c.fits[f],
              })),
            ]}
          />
        </label>
      </div>
      <FormFooter error={problem}>
        <button type="submit" className={styles.secondary} disabled={busy}>
          Save measurements
        </button>
      </FormFooter>
    </AdminForm>
  );
}

function StaffNote({ request, busy, save }: FormProps) {
  const [text, setText] = useState(request.staffNote ?? '');
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        void save(() =>
          adminApi.updateCustom(request.id, {
            version: request.version,
            staffNote: text.trim() || null,
          }),
        );
      }}
    >
      <label className={styles.field}>
        <span>Staff note (the customer never sees it)</span>
        <textarea value={text} maxLength={2000} onChange={(e) => setText(e.target.value)} />
      </label>
      <button
        type="submit"
        className={styles.secondary}
        style={{ marginTop: 'var(--space-2)' }}
        disabled={busy}
      >
        Save note
      </button>
    </form>
  );
}

/** 101.5 -> "101,5" */
const cm = (n: number | undefined) => (n === undefined ? '' : String(n).replace('.', ','));
