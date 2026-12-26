'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { useI18n } from '@/components/i18n/I18nProvider';
import { format } from '@/i18n/dictionaries';
import { ApiError } from '@/lib/api';
import type { LogoFile } from '@/lib/custom-files';
import {
  DRAFT_KEY,
  estimate,
  isClassic,
  newDraft,
  restoreDraft,
  sendRequest,
  stepsFor,
  toRequest,
  validateStep,
  withLook,
  type CustomDraft,
  type CustomErrors,
  type CustomLook,
  type CustomOptions,
  type Step,
} from '@/lib/custom-made';
import { formatPrice } from '@/lib/money';
import { focusField } from '@/components/ui/motion';
import { Collapse, Ease, Presence } from '@/components/ui/Presence';
import { GarmentPreview, viewsFor, type PreviewView } from './GarmentPreview';
import { PersonalStep } from './PersonalStep';
import { FabricStep, GarmentStep, MeasureStep, ReviewStep, StyleStep } from './steps';
import styles from './CustomBuilder.module.css';

const shopDay = () => new Date().toLocaleDateString('en-CA', { timeZone: 'Europe/Belgrade' });
const urlStep = () => new URLSearchParams(window.location.search).get('step') ?? 'garment';

/**
 * The custom-made builder: one question at a time next to a drawing that
 * follows every choice. The design stays in this tab (sessionStorage) until it
 * is sent; files cannot be stored, so they are asked for again after a reload.
 */
export function CustomBuilder({ options }: { options: CustomOptions }) {
  const { t, href, locale } = useI18n();
  const c = t.custom;
  const router = useRouter();
  const [draft, setDraft] = useState<CustomDraft>(() => newDraft(options));
  const [step, setStep] = useState<Step>('garment');
  /** How far the visitor has come: earlier steps stay one tap away. */
  const [reached, setReached] = useState(0);
  const [view, setView] = useState<PreviewView>('front');
  const [logo, setLogo] = useState<LogoFile | null>(null);
  const [lostLogo, setLostLogo] = useState(false);
  const [photos, setPhotos] = useState<File[]>([]);
  const [errors, setErrors] = useState<CustomErrors>({});
  const [failure, setFailure] = useState<string>();
  const [sending, setSending] = useState(false);
  const [restored, setRestored] = useState(false);
  const requestKey = useRef<string>(crypto.randomUUID());
  const root = useRef<HTMLFormElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  /** Where the focus goes after the next render. */
  const focusNext = useRef<'heading' | 'error' | null>(null);

  const steps = stepsFor(options, draft.garment);
  const index = Math.max(0, steps.indexOf(step));
  const current = steps[index]!;
  const total = estimate(options, draft, !!logo);
  const views = viewsFor(draft.garment);
  const shown = views.includes(view) ? view : 'front';

  // Pick up the design of this tab, at the step in the address.
  useEffect(() => {
    try {
      const raw = sessionStorage.getItem(DRAFT_KEY);
      const saved = restoreDraft(options, raw);
      if (saved) {
        const extra = JSON.parse(raw!) as { reached?: unknown; hadLogo?: unknown };
        const far = typeof extra.reached === 'number' ? extra.reached : 0;
        const at = stepsFor(options, saved.garment).indexOf(urlStep() as Step);
        setDraft(saved);
        setReached(far);
        setLostLogo(extra.hadLogo === true);
        if (at > 0 && at <= far) setStep(urlStep() as Step);
      }
    } catch {
      // Storage is blocked: the builder works, it only forgets on reload.
    }
    setRestored(true);
  }, [options]);

  useEffect(() => {
    if (!restored) return;
    try {
      sessionStorage.setItem(
        DRAFT_KEY,
        JSON.stringify({ ...draft, reached, hadLogo: !!logo || lostLogo }),
      );
    } catch {
      // As above.
    }
  }, [restored, draft, reached, logo, lostLogo]);

  // The browser's back button walks back through the steps.
  useEffect(() => {
    const onPop = () => {
      focusNext.current = 'heading';
      setErrors({});
      setStep(urlStep() as Step);
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  useEffect(() => {
    const target = focusNext.current;
    focusNext.current = null;
    if (target === 'heading') {
      heading.current?.focus({ preventScroll: true });
      // Only when the start of the new step is out of sight.
      if ((root.current?.getBoundingClientRect().top ?? 0) < 0) {
        root.current?.scrollIntoView?.({ block: 'start' });
      }
    } else if (target === 'error') {
      focusField(root.current?.querySelector<HTMLElement>('[aria-invalid="true"]'));
    }
  }, [step, errors]);

  function update(change: Partial<CustomDraft>, field?: string) {
    setDraft((d) => ({ ...d, ...change }));
    if (field && errors[field]) {
      setErrors(Object.fromEntries(Object.entries(errors).filter(([k]) => k !== field)));
    }
  }

  function goTo(to: Step, problems: CustomErrors = {}) {
    focusNext.current = Object.keys(problems).length ? 'error' : 'heading';
    setErrors(problems);
    setFailure(undefined);
    if (to !== current) {
      const query = new URLSearchParams(window.location.search);
      if (to === 'garment') query.delete('step');
      else query.set('step', to);
      window.history.pushState(null, '', `?${query}`);
      setStep(to);
    }
    setReached((r) => Math.max(r, steps.indexOf(to)));
  }

  /** A ready look fills in every choice about the piece; all of them stay one tap away. */
  function startWith(look: CustomLook) {
    const next = withLook(options, draft, look);
    setDraft(next);
    goTo('fabric');
    setReached((r) => Math.max(r, stepsFor(options, next.garment).indexOf('personal')));
  }

  const check = (s: Step) => validateStep(s, options, draft, !!logo, shopDay());

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (sending) return;
    if (current !== 'review') {
      const problems = check(current);
      goTo(Object.keys(problems).length ? current : steps[index + 1]!, problems);
      return;
    }
    for (const s of steps) {
      const problems = check(s);
      if (Object.keys(problems).length) return goTo(s, problems);
    }
    setFailure(undefined);
    setSending(true);
    try {
      const sent = await sendRequest(
        toRequest(options, draft, {
          idempotencyKey: requestKey.current,
          locale,
          hasLogo: !!logo,
        }),
        { logo: logo?.file, photos },
      );
      // Stops the save above from writing the finished design back.
      setRestored(false);
      try {
        sessionStorage.removeItem(DRAFT_KEY);
      } catch {
        // As above.
      }
      router.push(href(`/custom/request/${sent.accessKey}?new=1`));
    } catch (err) {
      setFailure(explain(err));
      setSending(false);
    }
  }

  function explain(err: unknown) {
    if (!(err instanceof ApiError)) return c.network;
    const file = err.details.field === 'logo' || !photos.length ? logo?.file.name : photos[0]?.name;
    if (err.code === 'UNSUPPORTED_FILE') return format(c.fileType, { name: file ?? '' });
    if (err.status === 413) return format(c.fileTooLarge, { name: file ?? '' });
    if (err.status === 429) return c.tooMany;
    if (err.code === 'OPTION_UNAVAILABLE') return c.unavailable;
    return c.failed;
  }

  const common = { options, draft, errors, update };
  const labels = { front: c.viewFront, back: c.viewBack, inside: c.viewInside };

  return (
    <form
      ref={root}
      className={styles.builder}
      data-step={current}
      data-builder={isClassic(options) ? 'classic' : 'improved'}
      onSubmit={submit}
      noValidate
    >
      <nav aria-label={c.progress} className={styles.progress}>
        <ol>
          {steps.map((s, i) => (
            <li key={s} data-state={i < index ? 'done' : i === index ? 'current' : 'todo'}>
              <button
                type="button"
                disabled={i > reached}
                aria-current={i === index ? 'step' : undefined}
                onClick={() => goTo(s)}
              >
                {c.steps[s]}
              </button>
            </li>
          ))}
        </ol>
      </nav>

      <div className={styles.stage}>
        {/* A new drawing fades in over the old one. */}
        <div className={styles.layers}>
          <Presence>
            <Ease
              key={[draft.garment, shown, draft.fabricId, JSON.stringify(draft.styles)].join()}
              kind="fade"
              className={styles.layer}
            >
              <GarmentPreview
                design={{
                  garment: draft.garment,
                  fabric: options.fabrics.find((f) => f.id === draft.fabricId) ?? null,
                  styles: draft.styles,
                  initials: draft.initials.trim(),
                  logo: logo && { place: draft.logoPlace, size: draft.logoSize, src: logo.src },
                }}
                view={shown}
                label={`${c.preview}: ${c.garments[draft.garment]}, ${labels[shown]}`}
                className={styles.preview}
              />
            </Ease>
          </Presence>
        </div>
        {views.length > 1 && (
          <div className={styles.views}>
            {views.map((v) => (
              <button key={v} type="button" aria-pressed={v === shown} onClick={() => setView(v)}>
                {labels[v]}
              </button>
            ))}
          </div>
        )}
      </div>

      <div className={styles.panel}>
        <div key={current} className={`${styles.stack} rise-in`}>
          <header className={styles.head}>
            <p className={styles.hint}>{format(c.step, { n: index + 1, total: steps.length })}</p>
            <h2 ref={heading} tabIndex={-1}>
              {c.headings[current]}
            </h2>
          </header>
          {current === 'garment' && <GarmentStep {...common} startWith={startWith} />}
          {current === 'fabric' && <FabricStep {...common} />}
          {current === 'style' && <StyleStep {...common} setView={setView} />}
          {current === 'personal' && (
            <PersonalStep
              {...common}
              setView={setView}
              logo={logo}
              setLogo={(l) => {
                setLogo(l);
                setLostLogo(false);
              }}
              photos={photos}
              setPhotos={setPhotos}
              lostLogo={lostLogo}
            />
          )}
          {current === 'measure' && <MeasureStep {...common} today={shopDay()} />}
          {current === 'review' && (
            <ReviewStep
              {...common}
              logo={logo}
              photos={photos}
              lostLogo={lostLogo}
              today={shopDay()}
              goTo={goTo}
            />
          )}
        </div>
        <Collapse>
          {Object.keys(errors).length > 0 && <p className={styles.error}>{c.fixErrors}</p>}
        </Collapse>
        <Collapse>
          {failure && (
            <p role="alert" className="message" data-tone="danger">
              {failure}
            </p>
          )}
        </Collapse>
      </div>

      <div className={styles.bar} data-bottom-bar="wide">
        <p className={styles.total}>
          <span className={styles.hint}>{c.estimate}</span>
          <strong data-testid="estimate" aria-live="polite">
            <span key={total} className="fade-in">
              {total === null ? c.onRequest : formatPrice(total)}
            </span>
          </strong>
          <span className={`${styles.hint} ${styles.wide}`}>{c.estimateHint}</span>
        </p>
        <Presence>
          {index > 0 && (
            <Ease key="back" kind="fade" className={styles.back}>
              <button
                type="button"
                className="btn btn-outline"
                disabled={sending}
                onClick={() => goTo(steps[index - 1]!)}
              >
                {c.back}
              </button>
            </Ease>
          )}
        </Presence>
        <button type="submit" className="btn btn-dark" disabled={sending} aria-busy={sending}>
          {current === 'review' ? (sending ? c.sending : c.send) : c.next}
        </button>
      </div>
    </form>
  );
}
