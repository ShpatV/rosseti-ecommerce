'use client';

import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useEffect, useState } from 'react';
import { useI18n } from '@/components/i18n/I18nProvider';
import { Collapse } from '@/components/ui/Presence';
import { format } from '@/i18n/dictionaries';
import { formatOrderDate } from '@/lib/account';
import { ApiError } from '@/lib/api';
import {
  acceptPrice,
  askForChange,
  getRequest,
  requestSteps,
  type CustomRequestView,
} from '@/lib/custom-made';
import { formatPrice } from '@/lib/money';
import track from '@/components/account/TrackOrder.module.css';
import { DesignSummary } from './DesignSummary';
import { Field } from './fields';
import { GarmentPreview } from './GarmentPreview';
import { useVisitText } from './MeasureExtras';
import builder from './CustomBuilder.module.css';
import styles from './CustomRequest.module.css';

/** What the customer sees behind the private link: progress, the price and what to do next. */
export function CustomRequest({ accessKey }: { accessKey: string }) {
  const { t, href, locale } = useI18n();
  const c = t.custom;
  const r = c.request;
  const visitText = useVisitText();
  const isNew = useSearchParams().get('new') === '1';
  const [request, setRequest] = useState<CustomRequestView>();
  const [failure, setFailure] = useState<string>();
  const [busy, setBusy] = useState(false);
  const [change, setChange] = useState<string | null>(null);
  const [changeError, setChangeError] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let live = true;
    getRequest(accessKey)
      .then((v) => live && setRequest(v))
      .catch(
        (err) =>
          live && setFailure(err instanceof ApiError && err.status === 404 ? r.notFound : r.failed),
      );
    return () => {
      live = false;
    };
  }, [accessKey, r]);

  /** Runs one action; a price or status that moved on meanwhile is loaded and explained. */
  async function act(run: () => Promise<CustomRequestView>) {
    setBusy(true);
    setFailure(undefined);
    try {
      setRequest(await run());
      setChange(null);
    } catch (err) {
      const moved = err instanceof ApiError && err.status === 409;
      const fresh = moved ? await getRequest(accessKey).catch(() => null) : null;
      if (fresh) setRequest(fresh);
      setFailure(
        moved && err.code === 'PRICE_CHANGED'
          ? r.priceChanged
          : err instanceof ApiError && err.status === 429
            ? c.tooMany
            : r.failed,
      );
    } finally {
      setBusy(false);
    }
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(`${window.location.origin}${window.location.pathname}`);
      setCopied(true);
    } catch {
      // No clipboard here: the address bar still has the link.
    }
  }

  const alert = (
    <Collapse>
      {failure && (
        <p role="alert" className={builder.alert}>
          {failure}
        </p>
      )}
    </Collapse>
  );
  if (!request) return <div className={styles.loading}>{alert}</div>;

  const steps = requestSteps(request);
  const { design } = request;
  const fabricName =
    design.fabric && (locale === 'sq' ? design.fabric.nameSq : design.fabric.nameEn);

  return (
    <div className={`${styles.page} rise-in`}>
      <div className={track.head}>
        {isNew && request.status === 'NEW' && (
          <div className={styles.thanks}>
            <h2>{r.thanks}</h2>
            <p>{r.thanksText}</p>
          </div>
        )}
        <p>
          <strong>{request.requestNumber}</strong>{' '}
          <span className={builder.hint}>
            {format(r.sent, { date: formatOrderDate(request.createdAt, locale) })}
          </span>
        </p>
      </div>

      {steps && (
        <ol
          className={track.steps}
          style={{ '--steps': steps.length } as React.CSSProperties}
          aria-label={r.progress}
        >
          {steps.map((s) => (
            <li
              key={s.step}
              data-state={s.state}
              aria-current={s.state === 'current' ? 'step' : undefined}
            >
              {r.steps[s.step]}
            </li>
          ))}
        </ol>
      )}

      <div className={styles.grid}>
        <div className={styles.main}>
          <p className={styles.status} role="status">
            <span key={request.status} className="fade-in">
              {r.status[request.status]}
            </span>
          </p>
          {request.shopMessage && (
            <blockquote className={builder.notice}>
              <strong>{r.message}</strong>
              <br />
              {request.shopMessage}
            </blockquote>
          )}
          <dl className={styles.prices}>
            {request.priceCents !== null ? (
              <div>
                <dt>{r.price}</dt>
                <dd>{formatPrice(request.priceCents)}</dd>
              </div>
            ) : (
              <div>
                <dt>{c.estimate}</dt>
                <dd>
                  {request.estimateCents === null
                    ? c.onRequest
                    : formatPrice(request.estimateCents)}
                </dd>
              </div>
            )}
            {!!request.depositCents && (
              <div>
                <dt>{request.depositPaid ? r.depositPaid : r.deposit}</dt>
                <dd>{formatPrice(request.depositCents)}</dd>
              </div>
            )}
          </dl>
          <Collapse>
            {request.status === 'ACCEPTED' && !!request.depositCents && (
              <p className={builder.hint}>{r.depositHow}</p>
            )}
          </Collapse>
          {alert}
          <Collapse>
            {request.status === 'PRICED' && request.priceCents !== null && change === null && (
              <div className={track.actions}>
                <button
                  type="button"
                  className="btn btn-dark"
                  disabled={busy}
                  onClick={() => act(() => acceptPrice(accessKey, request.priceCents!))}
                >
                  {format(r.accept, { price: formatPrice(request.priceCents) })}
                </button>
                <button
                  type="button"
                  className="btn btn-outline"
                  disabled={busy}
                  onClick={() => setChange('')}
                >
                  {r.askChange}
                </button>
              </div>
            )}
          </Collapse>
          <Collapse>
            {request.status === 'PRICED' && change !== null && (
              <form
                className={styles.change}
                noValidate
                onSubmit={(e) => {
                  e.preventDefault();
                  const message = change.trim();
                  setChangeError(!message);
                  if (message) void act(() => askForChange(accessKey, message));
                }}
              >
                <Field
                  id="custom-change"
                  label={r.changeLabel}
                  multiline
                  maxLength={1000}
                  value={change}
                  error={changeError && !change.trim() ? t.checkout.required : undefined}
                  onValue={setChange}
                />
                <div className={track.actions}>
                  <button type="submit" className="btn btn-dark" disabled={busy}>
                    {r.changeSend}
                  </button>
                  <button type="button" className={builder.edit} onClick={() => setChange(null)}>
                    {r.cancel}
                  </button>
                </div>
              </form>
            )}
          </Collapse>
          <div className={styles.link}>
            <p className={builder.hint}>{r.keepLink}</p>
            <button type="button" className={builder.edit} onClick={copy}>
              {copied ? r.copied : r.copy}
            </button>
          </div>
        </div>

        <section aria-labelledby="custom-design" className={styles.design}>
          <h2 id="custom-design">{r.design}</h2>
          {request.garment !== 'OTHER' && (
            <div className={styles.art}>
              <GarmentPreview
                design={{
                  garment: request.garment,
                  fabric: design.fabric,
                  styles: design.styles,
                  initials: design.initials,
                  logo: design.logo,
                }}
                view="front"
              />
            </div>
          )}
          <DesignSummary
            garment={request.garment}
            fabricName={fabricName}
            styles={design.styles}
            initials={design.initials}
            logo={design.logo}
            method={request.measureMethod}
            methodNote={visitText(request.visitOn, request.visitTime)}
            files={request.fileCount ? [`${r.files}: ${request.fileCount}`] : []}
          />
          <Link href={href('/custom')} className={builder.edit}>
            {r.newDesign}
          </Link>
        </section>
      </div>
    </div>
  );
}
