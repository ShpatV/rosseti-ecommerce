'use client';

import { useEffect, useState } from 'react';
import { FabricSwatch } from '@/components/custom/GarmentPreview';
import { getDictionary } from '@/i18n/dictionaries';
import { adminApi, uploadProductImage } from '@/lib/admin-api';
import type { AdminCustomOptions, AdminFabric, StyleGroup } from '@/lib/admin-custom';
import { centsToInput, parsePriceInput, slugify } from '@/lib/admin-forms';
import { ApiError, isStaleEdit } from '@/lib/api';
import type { Garment, Pattern } from '@/lib/custom-made';
import { useStaff } from './AdminShell';
import { CustomLooksEditor, type LookRow } from './CustomLooksEditor';
import { DetailSkeleton } from './TableSkeleton';
import { FormFooter } from './Message';
import { AdminForm } from './AdminForm';
import { AnimatePresence } from 'motion/react';
import { CollapseItem } from './Collapse';
import styles from './admin.module.css';
import own from './Custom.module.css';

const c = getDictionary('en').custom;
const groups = c.groups as Record<string, string>;
const choices = c.choices as Record<string, Record<string, string>>;
const PATTERNS: Record<Pattern, string> = {
  plain: 'Plain',
  pinstripe: 'Pinstripe',
  check: 'Check',
  herringbone: 'Herringbone',
};
const GARMENTS = Object.keys(c.garments) as Garment[];

/** Prices are text while they are being typed; `key` keeps a fabric's row in place. */
type Priced<T, K extends string> = Omit<T, K> & Record<K, string>;
interface Form {
  enabled: boolean;
  builder: AdminCustomOptions['options']['builder'];
  looks: LookRow[];
  depositPercent: string;
  logoCents: string;
  initialsCents: string;
  garments: Priced<AdminCustomOptions['options']['garments'][number], 'baseCents'>[];
  fabrics: (Priced<AdminFabric, 'extraCents'> & { row: number })[];
  choices: Record<string, { enabled: boolean; extraCents: string }>;
}

const toForm = ({ options: o }: AdminCustomOptions): Form => ({
  enabled: o.enabled,
  builder: o.builder,
  looks: o.looks.map((l, row) => ({ ...l, row })),
  depositPercent: String(o.depositPercent),
  logoCents: centsToInput(o.logoCents),
  initialsCents: centsToInput(o.initialsCents),
  garments: o.garments.map((g) => ({ ...g, baseCents: centsToInput(g.baseCents) })),
  fabrics: o.fabrics.map((f, row) => ({ ...f, row, extraCents: centsToInput(f.extraCents) })),
  choices: Object.fromEntries(
    Object.entries(choices).flatMap(([group, list]) =>
      Object.keys(list).map((k) => {
        const saved = o.choices[`${group}.${k}`];
        return [
          `${group}.${k}`,
          { enabled: saved?.enabled ?? true, extraCents: centsToInput(saved?.extraCents ?? 0) },
        ];
      }),
    ),
  ),
});

/** New ids from names, never one that is taken. */
function idMaker(used: string[]) {
  const taken = new Set(used.filter(Boolean));
  return (name: string, fallback: string) => {
    const base = slugify(name).slice(0, 34) || fallback;
    let id = base;
    for (let n = 2; taken.has(id); n++) id = `${base}-${n}`;
    taken.add(id);
    return id;
  };
}

class Invalid extends Error {}

/** The form as the API wants it; throws Invalid with a message for staff. */
function fromForm(f: Form): AdminCustomOptions['options'] {
  const cents = (text: string, what: string) => {
    const n = parsePriceInput(text.trim() || '0');
    if (n === null) throw new Invalid(`${what}: enter a price in €, e.g. 15 or 15,50.`);
    return n;
  };
  const depositPercent = Number(f.depositPercent);
  if (!Number.isInteger(depositPercent) || depositPercent < 0 || depositPercent > 100) {
    throw new Invalid('Deposit: enter a whole number from 0 to 100.');
  }
  const fabricId = idMaker(f.fabrics.map((x) => x.id));
  const lookId = idMaker(f.looks.map((x) => x.id));
  return {
    enabled: f.enabled,
    builder: f.builder,
    depositPercent,
    logoCents: cents(f.logoCents, 'Logo'),
    initialsCents: cents(f.initialsCents, 'Initials'),
    garments: f.garments.map((g) => {
      const baseCents = cents(g.baseCents, c.garments[g.key]);
      if (g.enabled && g.key !== 'OTHER' && !baseCents) {
        throw new Invalid(`${c.garments[g.key]}: enter a price, or switch it off.`);
      }
      return { ...g, baseCents };
    }),
    fabrics: f.fabrics.map(({ row, ...x }) => {
      const name = x.nameEn.trim() || `Fabric ${row + 1}`;
      if (!x.nameEn.trim() || !x.nameSq.trim()) {
        throw new Invalid(`${name}: enter the name in English and Albanian.`);
      }
      if (!x.garments.length) throw new Invalid(`${name}: choose at least one garment.`);
      return {
        ...x,
        id: x.id || fabricId(x.nameEn, 'fabric'),
        nameEn: x.nameEn.trim(),
        nameSq: x.nameSq.trim(),
        extraCents: cents(x.extraCents, name),
      };
    }),
    looks: f.looks.map(({ row, ...x }) => {
      const name = x.nameEn.trim() || `Look ${row + 1}`;
      if (!x.nameEn.trim() || !x.nameSq.trim()) {
        throw new Invalid(`${name}: enter the name in English and Albanian.`);
      }
      if (!x.fabricId) throw new Invalid(`${name}: choose a fabric.`);
      return {
        ...x,
        id: x.id || lookId(x.nameEn, 'look'),
        nameEn: x.nameEn.trim(),
        nameSq: x.nameSq.trim(),
      };
    }),
    choices: Object.fromEntries(
      Object.entries(f.choices).map(([k, v]) => [
        k,
        { enabled: v.enabled, extraCents: cents(v.extraCents, choiceName(k)) },
      ]),
    ),
  };
}
const choiceName = (key: string) => {
  const [group = '', k = ''] = key.split('.');
  return `${groups[group]}, ${choices[group]?.[k]}`;
};

/** The builder's menu: section on/off, garments, fabrics, detail choices and extras. */
export function CustomOptionsForm() {
  const staff = useStaff();
  const [version, setVersion] = useState<number>();
  const [form, setForm] = useState<Form>();
  const [styleGroups, setStyleGroups] = useState<StyleGroup[]>([]);
  /** The fabric whose photo is on its way. */
  const [uploading, setUploading] = useState<number>();
  const [error, setError] = useState<string>();
  const [saved, setSaved] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    adminApi
      .getCustomOptions()
      .then((o) => {
        setForm(toForm(o));
        setVersion(o.version);
        setStyleGroups(o.styleGroups ?? []);
      })
      .catch(() => setError('Could not load the options.'));
  }, []);

  if (!form || version === undefined) {
    return error ? (
      <p role="alert" className={styles.error}>
        {error}
      </p>
    ) : (
      <DetailSkeleton />
    );
  }

  const change = (part: Partial<Form>) => {
    setForm({ ...form, ...part });
    setSaved(false);
  };
  const setFabric = (row: number, part: Partial<Form['fabrics'][number]>) => {
    // From the latest form: an upload can end after other fields were edited.
    setForm(
      (now) =>
        now && {
          ...now,
          fabrics: now.fabrics.map((f) => (f.row === row ? { ...f, ...part } : f)),
        },
    );
    setSaved(false);
  };
  async function uploadPhoto(row: number, file: File | undefined) {
    if (!file) return;
    setError(undefined);
    setUploading(row);
    try {
      setFabric(row, { imageUrl: (await uploadProductImage(file)).url });
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'The photo could not be uploaded.');
    } finally {
      setUploading(undefined);
    }
  }

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setError(undefined);
    setSaved(false);
    setSaving(true);
    try {
      const next = await adminApi.saveCustomOptions({
        version: version!,
        options: fromForm(form!),
      });
      setForm(toForm(next));
      setVersion(next.version);
      setSaved(true);
    } catch (err) {
      setError(
        isStaleEdit(err)
          ? 'Someone else saved these options meanwhile. Reload the page before you change them.'
          : err instanceof Invalid || err instanceof ApiError
            ? err.message
            : 'Could not save.',
      );
    } finally {
      setSaving(false);
    }
  }

  const priceRow = (
    key: string,
    label: string,
    value: { enabled: boolean; price: string },
    onChange: (v: { enabled: boolean; price: string }) => void,
    priced = true,
  ) => (
    <div key={key} className={own.row}>
      <label className={styles.checkbox}>
        <input
          type="checkbox"
          checked={value.enabled}
          onChange={(e) => onChange({ ...value, enabled: e.target.checked })}
        />
        <span>{label}</span>
      </label>
      {priced ? (
        <input
          aria-label={`${label}, price (€)`}
          inputMode="decimal"
          value={value.price}
          onChange={(e) => onChange({ ...value, price: e.target.value })}
        />
      ) : (
        <span className={styles.muted}>On request</span>
      )}
    </div>
  );

  return (
    <AdminForm
      className={styles.appear}
      onEdit={() => setError(undefined)}
      onSubmit={save}
      aria-label="Custom made options"
    >
      {version === 0 && (
        <p className={styles.card} role="note">
          These fabrics and prices are samples, and customers already see them. Enter your own and
          save.
        </p>
      )}
      <fieldset
        disabled={staff?.role !== 'ADMIN'}
        style={{ margin: 0, padding: 0, border: 0, minWidth: 0 }}
      >
        <section className={styles.card}>
          <h2>Section</h2>
          <label className={styles.checkbox}>
            <input
              type="checkbox"
              checked={form.enabled}
              onChange={(e) => change({ enabled: e.target.checked })}
            />
            <span>Show “Custom made” in the shop</span>
          </label>
          <fieldset className={own.builders}>
            <legend>Which builder customers see</legend>
            {(
              [
                ['IMPROVED', 'New: ready looks, fabric photos, visit day and team lists'],
                ['CLASSIC', 'Classic: the first, simpler version'],
              ] as const
            ).map(([key, label]) => (
              <div key={key} className={own.row}>
                <label className={styles.checkbox}>
                  <input
                    type="radio"
                    name="builder"
                    checked={form.builder === key}
                    onChange={() => change({ builder: key })}
                  />
                  <span>{label}</span>
                </label>
                <a
                  href={`/sq/custom?builder=${key.toLowerCase()}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={`Preview the ${key === 'CLASSIC' ? 'classic' : 'new'} builder`}
                >
                  Preview
                </a>
              </div>
            ))}
          </fieldset>
          <div className={styles.grid2}>
            <label className={styles.field}>
              <span>Suggested deposit (% of the price)</span>
              <input
                inputMode="numeric"
                value={form.depositPercent}
                onChange={(e) => change({ depositPercent: e.target.value })}
              />
            </label>
            <label className={styles.field}>
              <span>Extra for a logo, per piece (€)</span>
              <input
                inputMode="decimal"
                value={form.logoCents}
                onChange={(e) => change({ logoCents: e.target.value })}
              />
            </label>
            <label className={styles.field}>
              <span>Extra for initials, per piece (€)</span>
              <input
                inputMode="decimal"
                value={form.initialsCents}
                onChange={(e) => change({ initialsCents: e.target.value })}
              />
            </label>
          </div>
        </section>

        <section className={styles.card}>
          <h2>Garments and starting prices (€)</h2>
          <div className={own.rows}>
            {form.garments.map((g) =>
              priceRow(
                g.key,
                c.garments[g.key],
                { enabled: g.enabled, price: g.baseCents },
                (v) =>
                  change({
                    garments: form.garments.map((x) =>
                      x.key === g.key ? { ...x, enabled: v.enabled, baseCents: v.price } : x,
                    ),
                  }),
                g.key !== 'OTHER',
              ),
            )}
          </div>
        </section>

        <section className={styles.card}>
          <h2>Fabrics</h2>
          <div>
            <AnimatePresence initial={false}>
              {form.fabrics.map((f) => (
                <CollapseItem as="div" key={f.row}>
                  <fieldset className={own.fabric}>
                    <legend>{f.nameEn || 'New fabric'}</legend>
                    <div className={own.fabricRow}>
                      <label className={styles.field}>
                        <span>Name (English)</span>
                        <input
                          value={f.nameEn}
                          maxLength={60}
                          onChange={(e) => setFabric(f.row, { nameEn: e.target.value })}
                        />
                      </label>
                      <label className={styles.field}>
                        <span>Name (Albanian)</span>
                        <input
                          value={f.nameSq}
                          maxLength={60}
                          onChange={(e) => setFabric(f.row, { nameSq: e.target.value })}
                        />
                      </label>
                      <label className={styles.field}>
                        <span>Colour</span>
                        <input
                          type="color"
                          value={f.color}
                          onChange={(e) => setFabric(f.row, { color: e.target.value })}
                        />
                      </label>
                      <label className={styles.field}>
                        <span>Pattern</span>
                        <select
                          value={f.pattern}
                          onChange={(e) => setFabric(f.row, { pattern: e.target.value as Pattern })}
                        >
                          {Object.entries(PATTERNS).map(([k, label]) => (
                            <option key={k} value={k}>
                              {label}
                            </option>
                          ))}
                        </select>
                      </label>
                      <label className={styles.field}>
                        <span>Extra (€)</span>
                        <input
                          inputMode="decimal"
                          value={f.extraCents}
                          onChange={(e) => setFabric(f.row, { extraCents: e.target.value })}
                        />
                      </label>
                      <div className={own.cloth}>
                        <FabricSwatch color={f.color} pattern={f.pattern} />
                      </div>
                    </div>
                    <div className={own.photoRow}>
                      {f.imageUrl && <img src={f.imageUrl} alt="" className={own.photo} />}
                      <label className={styles.field}>
                        <span>
                          {uploading === f.row
                            ? 'Uploading…'
                            : f.imageUrl
                              ? 'Replace the photo'
                              : 'Close-up photo (customers can zoom in)'}
                        </span>
                        <input
                          type="file"
                          accept="image/jpeg,image/png,image/webp,image/avif,image/heic"
                          aria-label={`Photo of ${f.nameEn || 'new fabric'}`}
                          disabled={uploading !== undefined}
                          onChange={(e) => {
                            void uploadPhoto(f.row, e.target.files?.[0]);
                            e.target.value = '';
                          }}
                        />
                      </label>
                      {f.imageUrl && (
                        <button
                          type="button"
                          className={styles.secondary}
                          aria-label={`Remove the photo of ${f.nameEn || 'new fabric'}`}
                          onClick={() => setFabric(f.row, { imageUrl: null })}
                        >
                          Remove photo
                        </button>
                      )}
                    </div>
                    <div className={own.checks}>
                      {GARMENTS.filter((g) => g !== 'OTHER').map((g) => (
                        <label key={g} className={styles.checkbox}>
                          <input
                            type="checkbox"
                            checked={f.garments.includes(g)}
                            onChange={(e) =>
                              setFabric(f.row, {
                                garments: e.target.checked
                                  ? [...f.garments, g]
                                  : f.garments.filter((x) => x !== g),
                              })
                            }
                          />
                          <span>{c.garments[g]}</span>
                        </label>
                      ))}
                    </div>
                    <div className={styles.actions}>
                      <label className={styles.checkbox}>
                        <input
                          type="checkbox"
                          checked={f.enabled}
                          onChange={(e) => setFabric(f.row, { enabled: e.target.checked })}
                        />
                        <span>On offer</span>
                      </label>
                      <button
                        type="button"
                        className={styles.secondary}
                        aria-label={`Remove ${f.nameEn || 'new fabric'}`}
                        onClick={() =>
                          change({ fabrics: form.fabrics.filter((x) => x.row !== f.row) })
                        }
                      >
                        Remove
                      </button>
                    </div>
                  </fieldset>
                </CollapseItem>
              ))}
            </AnimatePresence>
          </div>
          <div className={styles.actions}>
            <button
              type="button"
              className={styles.secondary}
              onClick={() =>
                change({
                  fabrics: [
                    ...form.fabrics,
                    {
                      row: Math.max(-1, ...form.fabrics.map((x) => x.row)) + 1,
                      id: '',
                      nameEn: '',
                      nameSq: '',
                      color: '#1f2a44',
                      pattern: 'plain',
                      garments: ['SUIT', 'JACKET', 'TROUSERS'],
                      extraCents: '0,00',
                      imageUrl: null,
                      enabled: true,
                    },
                  ],
                })
              }
            >
              Add a fabric
            </button>
          </div>
        </section>

        <CustomLooksEditor
          looks={form.looks}
          fabrics={form.fabrics}
          styleGroups={styleGroups}
          garmentOn={(key) => form.garments.some((g) => g.key === key && g.enabled)}
          offered={(key) => form.choices[key]?.enabled ?? false}
          onChange={(looks) => change({ looks })}
        />

        <section className={styles.card}>
          <h2>Details and what they add (€)</h2>
          <div className={styles.grid2}>
            {Object.entries(choices).map(([group, list]) => (
              <div key={group} className={own.rows}>
                <h3>{groups[group]}</h3>
                {Object.entries(list).map(([k, label]) => {
                  const key = `${group}.${k}`;
                  const v = form.choices[key]!;
                  return priceRow(key, label, { enabled: v.enabled, price: v.extraCents }, (n) =>
                    change({
                      choices: {
                        ...form.choices,
                        [key]: { enabled: n.enabled, extraCents: n.price },
                      },
                    }),
                  );
                })}
              </div>
            ))}
          </div>
        </section>
      </fieldset>
      <FormFooter
        error={error}
        success={saved && 'Saved. The shop shows the change within a minute.'}
      >
        <button
          type="submit"
          className={styles.primary}
          disabled={saving || uploading !== undefined || staff?.role !== 'ADMIN'}
        >
          Save options
        </button>
        {staff && staff.role !== 'ADMIN' && (
          <p className={styles.muted}>Only admins can change these.</p>
        )}
      </FormFooter>
    </AdminForm>
  );
}
