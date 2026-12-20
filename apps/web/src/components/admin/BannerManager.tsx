'use client';

import { useEffect, useState, type FormEvent } from 'react';
import { ApiError, isStaleEdit } from '@/lib/api';
import { adminApi, type AdminBanner } from '@/lib/admin-api';
import styles from './admin.module.css';

const PLACEMENT_HELP: Record<AdminBanner['placement'], string> = {
  HERO: 'Homepage hero. Desktop image 2400×1200, phone image 1200×1600.',
  PROMO: 'Editorial block on the homepage. Image 1600×1200.',
  ANNOUNCEMENT: 'Thin text bar above the header. No image.',
};

const optional = (v: FormDataEntryValue | null) => {
  const s = String(v ?? '').trim();
  return s ? s : null;
};

export function BannerManager() {
  const [banners, setBanners] = useState<AdminBanner[]>([]);
  const [placement, setPlacement] = useState<AdminBanner['placement']>('HERO');
  const [error, setError] = useState<string>();

  const reload = () => adminApi.listBanners().then(setBanners);
  useEffect(() => {
    reload().catch(() => setError('Could not load banners.'));
  }, []);

  async function onCreate(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const f = new FormData(form);
    try {
      await adminApi.createBanner({
        placement,
        title: String(f.get('title')).trim(),
        subtitle: optional(f.get('subtitle')),
        ctaLabel: optional(f.get('ctaLabel')),
        ctaHref: optional(f.get('ctaHref')),
        imageUrl: optional(f.get('imageUrl')),
        mobileImageUrl: optional(f.get('mobileImageUrl')),
        alt: optional(f.get('alt')),
        sortOrder: Number(f.get('sortOrder') || 0),
      });
      form.reset();
      setError(undefined);
      await reload();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not save the banner.');
    }
  }

  async function toggle(b: AdminBanner) {
    try {
      await adminApi.updateBanner(b.id, b.version, { active: !b.active });
      setError(undefined);
    } catch (err) {
      setError(
        isStaleEdit(err)
          ? 'Someone else changed this banner a moment ago. The list now shows their change.'
          : 'Could not update the banner.',
      );
    }
    await reload();
  }

  async function remove(b: AdminBanner) {
    await adminApi.deleteBanner(b.id);
    await reload();
  }

  const needsImage = placement !== 'ANNOUNCEMENT';

  return (
    <>
      <form className={styles.card} onSubmit={onCreate}>
        <h2>New banner</h2>
        <label className={styles.field}>
          <span>Placement</span>
          <select
            value={placement}
            onChange={(e) => setPlacement(e.target.value as AdminBanner['placement'])}
          >
            <option value="HERO">Hero</option>
            <option value="PROMO">Promo</option>
            <option value="ANNOUNCEMENT">Announcement bar</option>
          </select>
        </label>
        <p className={styles.muted}>{PLACEMENT_HELP[placement]}</p>
        <div className={styles.grid2}>
          <label className={styles.field}>
            <span>Headline</span>
            <input name="title" required maxLength={120} />
          </label>
          <label className={styles.field}>
            <span>Subtitle</span>
            <input name="subtitle" maxLength={240} />
          </label>
          <label className={styles.field}>
            <span>Button label</span>
            <input name="ctaLabel" maxLength={40} placeholder="Shop now" />
          </label>
          <label className={styles.field}>
            <span>Button link</span>
            <input name="ctaHref" placeholder="/shop/suits" />
          </label>
          {needsImage && (
            <>
              <label className={styles.field}>
                <span>Desktop image URL</span>
                <input name="imageUrl" required placeholder="https://…" />
              </label>
              <label className={styles.field}>
                <span>Phone image URL (portrait)</span>
                <input name="mobileImageUrl" placeholder="https://…" />
              </label>
              <label className={styles.field}>
                <span>Image description (for accessibility)</span>
                <input name="alt" maxLength={200} />
              </label>
            </>
          )}
          <label className={styles.field}>
            <span>Order</span>
            <input name="sortOrder" type="number" min={0} defaultValue={0} />
          </label>
        </div>
        {error && (
          <p role="alert" className={styles.error}>
            {error}
          </p>
        )}
        <div>
          <button type="submit" className={styles.primary}>
            Add banner
          </button>
        </div>
      </form>

      <div className={styles.tableWrap}>
        <table className={styles.table}>
          <thead>
            <tr>
              <th>Placement</th>
              <th>Headline</th>
              <th>Status</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {banners.map((b) => (
              <tr key={b.id}>
                <td>{b.placement.toLowerCase()}</td>
                <td>{b.title}</td>
                <td>
                  <span className={`${styles.badge} ${b.active ? styles.badgeACTIVE : ''}`}>
                    {b.active ? 'live' : 'hidden'}
                  </span>
                </td>
                <td style={{ display: 'flex', gap: 'var(--space-2)' }}>
                  <button type="button" className={styles.secondary} onClick={() => toggle(b)}>
                    {b.active ? 'Hide' : 'Show'}
                  </button>
                  <button type="button" className={styles.danger} onClick={() => remove(b)}>
                    Delete
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
