'use client';

import { useEffect, useState, type FormEvent } from 'react';
import { ApiError, isStaleEdit } from '@/lib/api';
import { adminApi, type AdminBanner } from '@/lib/admin-api';
import { IMAGE_SLOTS } from '@/lib/image-slots';
import { ImageSlotField } from './ImageSlotField';
import { AdminForm } from './AdminForm';
import { AnimatePresence } from 'motion/react';
import { Collapse, CollapseItem } from './Collapse';
import { Eye, EyeOff, Trash2 } from 'lucide-react';
import { RowMenu } from './RowMenu';
import { FormFooter, Message } from './Message';
import { notify } from './Toaster';
import styles from './admin.module.css';
import own from './BannerManager.module.css';
import { adminKeys, adminQueryClient } from '@/lib/admin-query';

type Placement = AdminBanner['placement'];

const PLACEMENTS: { value: Placement; label: string; help: string }[] = [
  {
    value: 'HERO',
    label: 'Hero (top of the homepage)',
    help: 'The big photo at the top. The first live hero is shown.',
  },
  {
    value: 'PROMO',
    label: 'Promo block',
    help: 'Half photo, half text, lower on the homepage. The first live promo is shown.',
  },
  {
    value: 'ANNOUNCEMENT',
    label: 'Announcement bar',
    help: 'One line of text above the header, e.g. "Urime Bajrami! Free delivery this week". No photo.',
  },
];

export function bannerStatus(
  b: Pick<AdminBanner, 'active' | 'startsAt' | 'endsAt'>,
  now = new Date(),
): 'Live' | 'Hidden' | 'Scheduled' | 'Ended' {
  if (!b.active) return 'Hidden';
  if (b.endsAt && new Date(b.endsAt) <= now) return 'Ended';
  if (b.startsAt && new Date(b.startsAt) > now) return 'Scheduled';
  return 'Live';
}

/** ISO -> value for <input type="datetime-local"> (shop's local time). */
const toLocalInput = (iso: string | null) => {
  if (!iso) return '';
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
};
const fromLocalInput = (v: string) => (v ? new Date(v).toISOString() : null);
const when = (iso: string | null) =>
  iso ? new Date(iso).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' }) : '';

interface Draft {
  placement: Placement;
  title: string;
  titleSq: string;
  subtitle: string;
  subtitleSq: string;
  ctaLabel: string;
  ctaLabelSq: string;
  ctaHref: string;
  alt: string;
  altSq: string;
  imageUrl: string | null;
  mobileImageUrl: string | null;
  focusX: number;
  focusY: number;
  startsAt: string;
  endsAt: string;
  sortOrder: number;
  active: boolean;
}

const blank = (placement: Placement = 'HERO'): Draft => ({
  placement,
  title: '',
  titleSq: '',
  subtitle: '',
  subtitleSq: '',
  ctaLabel: '',
  ctaLabelSq: '',
  ctaHref: '',
  alt: '',
  altSq: '',
  imageUrl: null,
  mobileImageUrl: null,
  focusX: 50,
  focusY: 50,
  startsAt: '',
  endsAt: '',
  sortOrder: 0,
  active: true,
});

const fromBanner = (b: AdminBanner): Draft => ({
  placement: b.placement,
  title: b.title,
  titleSq: b.titleSq ?? '',
  subtitle: b.subtitle ?? '',
  subtitleSq: b.subtitleSq ?? '',
  ctaLabel: b.ctaLabel ?? '',
  ctaLabelSq: b.ctaLabelSq ?? '',
  ctaHref: b.ctaHref ?? '',
  alt: b.alt ?? '',
  altSq: b.altSq ?? '',
  imageUrl: b.imageUrl,
  mobileImageUrl: b.mobileImageUrl,
  focusX: b.focusX ?? 50,
  focusY: b.focusY ?? 50,
  startsAt: toLocalInput(b.startsAt),
  endsAt: toLocalInput(b.endsAt),
  sortOrder: b.sortOrder,
  active: b.active,
});

const orNull = (s: string) => s.trim() || null;

function toBody(d: Draft) {
  const withImage = d.placement !== 'ANNOUNCEMENT';
  return {
    title: d.title.trim(),
    titleSq: orNull(d.titleSq),
    subtitle: orNull(d.subtitle),
    subtitleSq: orNull(d.subtitleSq),
    ctaLabel: orNull(d.ctaLabel),
    ctaLabelSq: orNull(d.ctaLabelSq),
    ctaHref: orNull(d.ctaHref),
    alt: withImage ? orNull(d.alt) : null,
    altSq: withImage ? orNull(d.altSq) : null,
    imageUrl: withImage ? d.imageUrl : null,
    mobileImageUrl: d.placement === 'HERO' ? d.mobileImageUrl : null,
    focusX: d.focusX,
    focusY: d.focusY,
    startsAt: fromLocalInput(d.startsAt),
    endsAt: fromLocalInput(d.endsAt),
    sortOrder: d.sortOrder,
    active: d.active,
  };
}

/** Homepage banners and campaigns: photos, copy in both languages, schedule. */
export function BannerManager() {
  const [banners, setBanners] = useState<AdminBanner[]>(
    () => adminQueryClient().getQueryData<AdminBanner[]>(adminKeys.banners) ?? [],
  );
  const [editing, setEditing] = useState<AdminBanner | 'new' | null>(null);
  const [draft, setDraft] = useState<Draft>(blank());
  const [error, setError] = useState<string>();

  const reload = () =>
    adminQueryClient()
      .fetchQuery({ queryKey: adminKeys.banners, queryFn: adminApi.listBanners, staleTime: 0 })
      .then(setBanners);
  useEffect(() => {
    reload().catch(() => setError('Could not load banners.'));
  }, []);

  const set = <K extends keyof Draft>(k: K, v: Draft[K]) => setDraft((d) => ({ ...d, [k]: v }));
  const open = (b: AdminBanner | 'new') => {
    setError(undefined);
    setEditing(b);
    setDraft(b === 'new' ? blank() : fromBanner(b));
  };

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (draft.placement !== 'ANNOUNCEMENT' && !draft.imageUrl) {
      setError('Add a photo for this banner.');
      return;
    }
    try {
      if (editing === 'new') {
        await adminApi.createBanner({ placement: draft.placement, ...toBody(draft) });
      } else if (editing) {
        await adminApi.updateBanner(editing.id, editing.version, toBody(draft));
      }
      setEditing(null);
      setError(undefined);
      notify(editing === 'new' ? 'Banner added.' : 'Banner saved.');
      await reload();
    } catch (err) {
      if (isStaleEdit(err)) {
        await reload();
        setError(
          'Someone else changed this banner a moment ago. Close it and open it again to see their change.',
        );
      } else {
        setError(err instanceof ApiError ? err.message : 'Could not save the banner.');
      }
    }
  }

  async function toggle(b: AdminBanner) {
    try {
      await adminApi.updateBanner(b.id, b.version, { active: !b.active });
    } catch (err) {
      notify(
        isStaleEdit(err)
          ? 'Someone else changed this banner a moment ago. The list now shows their change.'
          : 'Could not update the banner.',
        'error',
      );
    }
    await reload();
  }

  async function remove(b: AdminBanner) {
    try {
      await adminApi.deleteBanner(b.id);
      notify('Banner deleted.');
    } catch (err) {
      notify(err instanceof ApiError ? err.message : 'Could not delete the banner.', 'error');
    }
    await reload();
  }

  const placement = PLACEMENTS.find((p) => p.value === draft.placement)!;
  const formTitle = editing === 'new' ? 'New banner' : 'Edit banner';
  const focus = { x: draft.focusX, y: draft.focusY };
  const setFocus = (f: { x: number; y: number }) =>
    setDraft((d) => ({ ...d, focusX: f.x, focusY: f.y }));

  return (
    <section id="banners" className={own.wrap} aria-labelledby="banners-title">
      <div className={own.head}>
        <h2 id="banners-title">Banners and campaigns</h2>
        {!editing && (
          <button type="button" className={styles.primary} onClick={() => open('new')}>
            New banner
          </button>
        )}
      </div>
      <p className={styles.muted}>
        For a holiday such as Bajram: add a hero (and an announcement bar) with start and end dates.
        It appears on its own when it starts and disappears when it ends.
      </p>

      <Collapse open={!!editing}>
        <AdminForm
          onEdit={() => setError(undefined)}
          className={styles.card}
          aria-label={formTitle}
          onSubmit={onSubmit}
        >
          <h3>{formTitle}</h3>
          <label className={styles.field}>
            <span>Where</span>
            <select
              value={draft.placement}
              disabled={editing !== 'new'}
              onChange={(e) => set('placement', e.target.value as Placement)}
            >
              {PLACEMENTS.map((p) => (
                <option key={p.value} value={p.value}>
                  {p.label}
                </option>
              ))}
            </select>
          </label>
          <p className={styles.muted}>{placement.help}</p>

          <div className={own.langs}>
            <div className={own.lang}>
              <p className={own.langHead}>English</p>
              <label className={styles.field}>
                <span>Headline (English)</span>
                <input
                  required
                  maxLength={120}
                  value={draft.title}
                  onChange={(e) => set('title', e.target.value)}
                />
              </label>
              {draft.placement !== 'ANNOUNCEMENT' && (
                <label className={styles.field}>
                  <span>Subtitle (English)</span>
                  <input
                    maxLength={240}
                    value={draft.subtitle}
                    onChange={(e) => set('subtitle', e.target.value)}
                  />
                </label>
              )}
              <label className={styles.field}>
                <span>Button label (English)</span>
                <input
                  maxLength={40}
                  placeholder="Shop now"
                  value={draft.ctaLabel}
                  onChange={(e) => set('ctaLabel', e.target.value)}
                />
              </label>
              {draft.placement !== 'ANNOUNCEMENT' && (
                <label className={styles.field}>
                  <span>Photo description (English)</span>
                  <input
                    maxLength={200}
                    placeholder="For screen readers and Google"
                    value={draft.alt}
                    onChange={(e) => set('alt', e.target.value)}
                  />
                </label>
              )}
            </div>
            <div className={own.lang} lang="sq">
              <p className={own.langHead}>Shqip</p>
              <label className={styles.field}>
                <span>Headline (Albanian)</span>
                <input
                  maxLength={120}
                  placeholder="Bosh: shfaqet anglisht"
                  value={draft.titleSq}
                  onChange={(e) => set('titleSq', e.target.value)}
                />
              </label>
              {draft.placement !== 'ANNOUNCEMENT' && (
                <label className={styles.field}>
                  <span>Subtitle (Albanian)</span>
                  <input
                    maxLength={240}
                    value={draft.subtitleSq}
                    onChange={(e) => set('subtitleSq', e.target.value)}
                  />
                </label>
              )}
              <label className={styles.field}>
                <span>Button label (Albanian)</span>
                <input
                  maxLength={40}
                  placeholder="Bli tani"
                  value={draft.ctaLabelSq}
                  onChange={(e) => set('ctaLabelSq', e.target.value)}
                />
              </label>
              {draft.placement !== 'ANNOUNCEMENT' && (
                <label className={styles.field}>
                  <span>Photo description (Albanian)</span>
                  <input
                    maxLength={200}
                    value={draft.altSq}
                    onChange={(e) => set('altSq', e.target.value)}
                  />
                </label>
              )}
            </div>
          </div>

          <label className={styles.field}>
            <span>Button link</span>
            <input
              placeholder="/shop/suits"
              value={draft.ctaHref}
              onChange={(e) => set('ctaHref', e.target.value)}
            />
          </label>

          {draft.placement === 'HERO' && (
            <>
              <ImageSlotField
                slot={IMAGE_SLOTS.heroDesktop}
                value={draft.imageUrl}
                onChange={(v) => set('imageUrl', v)}
                focus={focus}
                onFocusChange={setFocus}
              />
              <ImageSlotField
                slot={IMAGE_SLOTS.heroMobile}
                value={draft.mobileImageUrl}
                onChange={(v) => set('mobileImageUrl', v)}
                focus={focus}
              />
            </>
          )}
          {draft.placement === 'PROMO' && (
            <ImageSlotField
              slot={IMAGE_SLOTS.promo}
              value={draft.imageUrl}
              onChange={(v) => set('imageUrl', v)}
              focus={focus}
              onFocusChange={setFocus}
            />
          )}

          <div className={styles.grid2}>
            <label className={styles.field}>
              <span>Starts</span>
              <input
                type="datetime-local"
                value={draft.startsAt}
                onChange={(e) => set('startsAt', e.target.value)}
              />
            </label>
            <label className={styles.field}>
              <span>Ends</span>
              <input
                type="datetime-local"
                value={draft.endsAt}
                onChange={(e) => set('endsAt', e.target.value)}
              />
            </label>
            <label className={styles.field}>
              <span>Order (lowest shows first)</span>
              <input
                type="number"
                min={0}
                max={1000}
                value={draft.sortOrder}
                onChange={(e) => set('sortOrder', Number(e.target.value) || 0)}
              />
            </label>
            <label className={styles.checkbox}>
              <input
                type="checkbox"
                checked={draft.active}
                onChange={(e) => set('active', e.target.checked)}
              />
              <span>Switched on</span>
            </label>
          </div>
          <p className={styles.muted}>Leave the dates empty to show it until you switch it off.</p>

          <FormFooter error={editing && error}>
            <button type="submit" className={styles.primary}>
              {editing === 'new' ? 'Add banner' : 'Save banner'}
            </button>
            <button type="button" className={styles.secondary} onClick={() => setEditing(null)}>
              Cancel
            </button>
          </FormFooter>
        </AdminForm>
      </Collapse>

      <Message className={own.listMessage}>{!editing && error}</Message>

      <ul className={own.list}>
        <AnimatePresence initial={false}>
          {banners.map((b) => {
            const status = bannerStatus(b);
            return (
              <CollapseItem key={b.id} aria-label={b.title}>
                <div className={own.item}>
                  <div
                    className={own.thumb}
                    style={
                      b.imageUrl
                        ? {
                            backgroundImage: `url("${b.imageUrl.replace(/"/g, '%22')}")`,
                            backgroundPosition: `${b.focusX ?? 50}% ${b.focusY ?? 50}%`,
                          }
                        : undefined
                    }
                    aria-hidden
                  />
                  <div className={own.meta}>
                    <span className={own.where}>{b.placement.toLowerCase()}</span>
                    <strong>{b.title}</strong>
                    {b.titleSq && <span lang="sq">{b.titleSq}</span>}
                    <span className={styles.muted}>
                      {b.startsAt || b.endsAt
                        ? `${when(b.startsAt) || 'Now'} → ${when(b.endsAt) || 'no end'}`
                        : 'No dates'}
                    </span>
                  </div>
                  <span className={`${own.status} ${own[`s${status}`] ?? ''}`}>{status}</span>
                  <div className={own.buttons}>
                    <button
                      type="button"
                      className={`${styles.secondary} ${styles.small}`}
                      onClick={() => open(b)}
                    >
                      Edit
                    </button>
                    <RowMenu
                      label={`More for ${b.title}`}
                      items={[
                        {
                          label: b.active ? 'Hide' : 'Show',
                          icon: b.active ? EyeOff : Eye,
                          onSelect: () => toggle(b),
                        },
                        {
                          label: 'Delete',
                          icon: Trash2,
                          danger: true,
                          confirm: { title: `Delete ${b.title}?`, action: 'Yes, delete' },
                          onSelect: () => remove(b),
                        },
                      ]}
                    />
                  </div>
                </div>
              </CollapseItem>
            );
          })}
        </AnimatePresence>
        {!banners.length && (
          <li className={styles.muted}>No banners yet: the house photos show.</li>
        )}
      </ul>
    </section>
  );
}
