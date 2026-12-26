'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { isStaleEdit } from '@/lib/api';
import {
  adminApi,
  type AdminHomeLayout,
  type AdminHomeSection,
  type HomeSectionKey,
} from '@/lib/admin-api';
import { motion } from 'motion/react';
import { ArrowDown, ArrowUp, ExternalLink } from 'lucide-react';
import { EASE } from './Collapse';
import { FormFooter } from './Message';
import styles from './HomeBuilder.module.css';
import admin from './admin.module.css';
import { TableSkeleton } from './TableSkeleton';
import { adminKeys, adminQueryClient } from '@/lib/admin-query';

const INFO: Record<
  HomeSectionKey,
  { name: string; text: string; heading?: string; edit?: { href: string; label: string } }
> = {
  HERO: {
    name: 'Hero',
    text: 'Full-width campaign photo with headline and button. Shows the first live hero banner, or the house photo.',
    edit: { href: '#banners', label: 'Edit hero banners' },
  },
  CATEGORY_RIBBON: {
    name: 'Category ribbon',
    text: 'Row of category links with product counts, on phones. Computers have them in the menu.',
    edit: { href: '/admin/categories', label: 'Edit categories' },
  },
  SERVICES: {
    name: 'Delivery and service',
    text: 'Delivery price, ways to pay, returns and the store address, taken from your settings.',
    edit: { href: '/admin/settings', label: 'Edit delivery and shop details' },
  },
  NEW_IN: {
    name: 'New in',
    text: 'Row of the 8 newest products.',
    heading: 'New in',
  },
  CATEGORY_TILES: {
    name: 'Category tiles',
    text: 'Photo grid of up to 5 categories. Photos are set per category.',
    heading: 'Shop by category',
    edit: { href: '/admin/categories', label: 'Edit category photos' },
  },
  FEATURED: {
    name: 'Featured category',
    text: 'Dark band with 4 products from your first category.',
    heading: 'Suits',
    edit: { href: '/admin/categories', label: 'Change which category is first' },
  },
  PROMO: {
    name: 'Store and campaign block',
    text: 'Half photo, half text. Shows the first live promo banner, or the store front.',
    edit: { href: '#banners', label: 'Edit promo banners' },
  },
};

/** Admin > Homepage: section order, visibility and headings in both languages. */
export function HomeBuilder() {
  const [layout, setLayout] = useState<AdminHomeLayout>();
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<string>();
  const [error, setError] = useState<string>();

  const load = () =>
    adminQueryClient()
      .fetchQuery({ queryKey: adminKeys.home, queryFn: adminApi.getHome, staleTime: 0 })
      .then(setLayout);
  useEffect(() => {
    const cached = adminQueryClient().getQueryData<AdminHomeLayout>(adminKeys.home);
    if (cached) setLayout(cached);
    load().catch(() => setError('Could not load the homepage layout.'));
  }, []);

  if (!layout) {
    return error ? (
      <p role="alert" className={admin.error}>
        {error}
      </p>
    ) : (
      <TableSkeleton columns={3} rows={7} />
    );
  }

  const update = (i: number, patch: Partial<AdminHomeSection>) => {
    setNotice(undefined);
    setError(undefined);
    setLayout({
      ...layout,
      sections: layout.sections.map((s, j) => (j === i ? { ...s, ...patch } : s)),
    });
  };
  const move = (i: number, by: -1 | 1) => {
    const j = i + by;
    if (j < 0 || j >= layout.sections.length) return;
    const next = [...layout.sections];
    [next[i], next[j]] = [next[j]!, next[i]!];
    setNotice(undefined);
    setLayout({ ...layout, sections: next });
  };

  async function save() {
    setSaving(true);
    setError(undefined);
    try {
      setLayout(await adminApi.saveHome(layout!.version, layout!.sections));
      setNotice('Homepage saved. Shoppers see it within a minute.');
    } catch (err) {
      if (isStaleEdit(err)) {
        await load().catch(() => undefined);
        setError(
          'Someone else saved the homepage a moment ago. Their version is shown now; make your change again.',
        );
      } else {
        setError('Could not save the homepage.');
      }
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className={`${admin.card} ${admin.appear}`} aria-labelledby="home-sections">
      <div className={styles.head}>
        <h2 id="home-sections">Sections</h2>
        <a href="/" target="_blank" rel="noopener noreferrer" className={admin.secondary}>
          <ExternalLink size={16} aria-hidden />
          View the shop
        </a>
      </div>
      <p className={admin.muted}>
        Top to bottom, the order shoppers see. Hidden sections stay saved and can be switched back
        on any time.
      </p>
      <ol className={styles.list}>
        {layout.sections.map((s, i) => {
          const info = INFO[s.key];
          const nameId = `section-${s.key}`;
          return (
            <motion.li
              layout="position"
              transition={{ duration: 0.35, ease: EASE }}
              key={s.key}
              aria-labelledby={nameId}
              className={`${styles.item} ${s.enabled ? '' : styles.off}`}
            >
              <span className={styles.pos} aria-hidden>
                {i + 1}
              </span>
              <div className={styles.body}>
                <div className={styles.row}>
                  <h3 id={nameId} className={styles.name}>
                    {info.name}
                  </h3>
                  <label className={styles.switch}>
                    <input
                      type="checkbox"
                      role="switch"
                      className={admin.switch}
                      aria-label="Show on homepage"
                      checked={s.enabled}
                      onChange={(e) => update(i, { enabled: e.target.checked })}
                    />
                    <span>{s.enabled ? 'Shown' : 'Hidden'}</span>
                  </label>
                </div>
                <p className={admin.muted}>{info.text}</p>
                {info.heading && (
                  <div className={admin.grid2}>
                    <label className={admin.field}>
                      <span>Heading (English)</span>
                      <input
                        value={s.titleEn ?? ''}
                        maxLength={80}
                        placeholder={info.heading}
                        onChange={(e) => update(i, { titleEn: e.target.value || null })}
                      />
                    </label>
                    <label className={admin.field}>
                      <span>Heading (Albanian)</span>
                      <input
                        lang="sq"
                        value={s.titleSq ?? ''}
                        maxLength={80}
                        placeholder="Bosh: përdoret teksti standard"
                        onChange={(e) => update(i, { titleSq: e.target.value || null })}
                      />
                    </label>
                  </div>
                )}
                {info.edit && (
                  <Link href={info.edit.href} className={styles.edit}>
                    {info.edit.label}
                  </Link>
                )}
              </div>
              <div className={styles.moves}>
                <button
                  type="button"
                  aria-label={`Move ${info.name} up`}
                  disabled={i === 0}
                  onClick={() => move(i, -1)}
                >
                  <ArrowUp size={16} aria-hidden />
                </button>
                <button
                  type="button"
                  aria-label={`Move ${info.name} down`}
                  disabled={i === layout.sections.length - 1}
                  onClick={() => move(i, 1)}
                >
                  <ArrowDown size={16} aria-hidden />
                </button>
              </div>
            </motion.li>
          );
        })}
      </ol>
      <FormFooter error={error} success={notice}>
        <button type="button" className={admin.primary} disabled={saving} onClick={save}>
          {saving ? 'Saving…' : 'Save homepage'}
        </button>
      </FormFooter>
    </section>
  );
}
