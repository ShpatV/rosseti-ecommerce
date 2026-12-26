'use client';

import { GarmentPreview } from '@/components/custom/GarmentPreview';
import { getDictionary } from '@/i18n/dictionaries';
import type { AdminFabric, AdminLook, StyleGroup } from '@/lib/admin-custom';
import type { Garment } from '@/lib/custom-made';
import { AnimatePresence } from 'motion/react';
import { CollapseItem } from './Collapse';
import styles from './admin.module.css';
import own from './Custom.module.css';

const c = getDictionary('en').custom;
const groups = c.groups as Record<string, string>;
const choices = c.choices as Record<string, Record<string, string>>;
const GARMENTS = (Object.keys(c.garments) as Garment[]).filter((g) => g !== 'OTHER');
export const MAX_LOOKS = 12;

export type LookRow = AdminLook & { row: number };

const groupsOf = (all: StyleGroup[], garment: Garment) =>
  all.filter((g) => g.garments.includes(garment));

/** Every style question of the garment answered: kept where it was, else the first choice. */
const stylesFor = (all: StyleGroup[], garment: Garment, now: Record<string, string>) =>
  Object.fromEntries(
    groupsOf(all, garment).map((g) => [
      g.key,
      g.choices.includes(now[g.key] ?? '') ? now[g.key]! : g.choices[0]!,
    ]),
  );

/** Why shoppers do not see a look although it is switched on. */
function hiddenBecause(
  look: LookRow,
  fabrics: Pick<AdminFabric, 'id' | 'enabled' | 'garments'>[],
  garmentOn: boolean,
  offered: (key: string) => boolean,
) {
  if (!garmentOn) return 'the garment is switched off';
  const fabric = fabrics.find((f) => f.id === look.fabricId);
  if (!fabric?.enabled || !fabric.garments.includes(look.garment))
    return 'its fabric is not on offer';
  const off = Object.entries(look.styles).find(([g, k]) => !offered(`${g}.${k}`));
  return off && `“${choices[off[0]]?.[off[1]]}” is not on offer`;
}

/** The finished designs that customers can start from. */
export function CustomLooksEditor({
  looks,
  fabrics,
  styleGroups,
  garmentOn,
  offered,
  onChange,
}: {
  looks: LookRow[];
  fabrics: Pick<AdminFabric, 'id' | 'nameEn' | 'color' | 'pattern' | 'enabled' | 'garments'>[];
  styleGroups: StyleGroup[];
  garmentOn: (garment: Garment) => boolean;
  /** Whether "group.choice" is on offer. */
  offered: (key: string) => boolean;
  onChange: (looks: LookRow[]) => void;
}) {
  // A new fabric has no id until it is saved, so looks cannot point to it yet.
  const saved = fabrics.filter((f) => f.id);
  const fabricFor = (garment: Garment, id: string) => {
    const fitting = saved.filter((f) => f.garments.includes(garment));
    return (fitting.find((f) => f.id === id) ?? fitting[0])?.id ?? '';
  };
  const set = (row: number, part: Partial<LookRow>) =>
    onChange(looks.map((l) => (l.row === row ? { ...l, ...part } : l)));

  return (
    <section className={styles.card}>
      <h2>Ready looks</h2>
      <p className={styles.muted} style={{ margin: 0 }}>
        Finished designs that customers start from and change. Four to six work best.
      </p>
      <div>
        <AnimatePresence initial={false}>
          {looks.map((l) => {
            const fabric = saved.find((f) => f.id === l.fabricId) ?? null;
            const hidden = l.enabled && hiddenBecause(l, saved, garmentOn(l.garment), offered);
            return (
              <CollapseItem as="div" key={l.row}>
                <fieldset className={own.fabric}>
                  <legend>{l.nameEn || 'New look'}</legend>
                  <div className={own.lookRow}>
                    <GarmentPreview
                      design={{ garment: l.garment, fabric, styles: l.styles }}
                      view="front"
                      className={own.lookArt}
                    />
                    <div className={own.fabricRow}>
                      <label className={styles.field}>
                        <span>Look name (English)</span>
                        <input
                          value={l.nameEn}
                          maxLength={60}
                          onChange={(e) => set(l.row, { nameEn: e.target.value })}
                        />
                      </label>
                      <label className={styles.field}>
                        <span>Look name (Albanian)</span>
                        <input
                          value={l.nameSq}
                          maxLength={60}
                          onChange={(e) => set(l.row, { nameSq: e.target.value })}
                        />
                      </label>
                      <label className={styles.field}>
                        <span>Garment</span>
                        <select
                          value={l.garment}
                          onChange={(e) => {
                            const garment = e.target.value as Garment;
                            set(l.row, {
                              garment,
                              fabricId: fabricFor(garment, l.fabricId),
                              styles: stylesFor(styleGroups, garment, l.styles),
                            });
                          }}
                        >
                          {GARMENTS.map((g) => (
                            <option key={g} value={g}>
                              {c.garments[g]}
                            </option>
                          ))}
                        </select>
                      </label>
                      <label className={styles.field}>
                        <span>Fabric</span>
                        <select
                          value={l.fabricId}
                          onChange={(e) => set(l.row, { fabricId: e.target.value })}
                        >
                          {!fabric && <option value={l.fabricId}>Choose a fabric</option>}
                          {saved
                            .filter((f) => f.garments.includes(l.garment) || f.id === l.fabricId)
                            .map((f) => (
                              <option key={f.id} value={f.id}>
                                {f.nameEn}
                              </option>
                            ))}
                        </select>
                      </label>
                      {groupsOf(styleGroups, l.garment).map((g) => (
                        <label key={g.key} className={styles.field}>
                          <span>{groups[g.key]}</span>
                          <select
                            value={l.styles[g.key] ?? ''}
                            onChange={(e) =>
                              set(l.row, { styles: { ...l.styles, [g.key]: e.target.value } })
                            }
                          >
                            {g.choices.map((k) => (
                              <option key={k} value={k}>
                                {choices[g.key]?.[k]}
                              </option>
                            ))}
                          </select>
                        </label>
                      ))}
                    </div>
                  </div>
                  <div className={styles.actions}>
                    <label className={styles.checkbox}>
                      <input
                        type="checkbox"
                        checked={l.enabled}
                        onChange={(e) => set(l.row, { enabled: e.target.checked })}
                      />
                      <span>Show in the shop</span>
                    </label>
                    <button
                      type="button"
                      className={styles.secondary}
                      aria-label={`Remove look ${l.nameEn || 'new look'}`}
                      onClick={() => onChange(looks.filter((x) => x.row !== l.row))}
                    >
                      Remove
                    </button>
                    {hidden && (
                      <p className={`${styles.muted} ${styles.appear}`}>
                        Hidden from customers: {hidden}.
                      </p>
                    )}
                  </div>
                </fieldset>
              </CollapseItem>
            );
          })}
        </AnimatePresence>
      </div>
      <div className={styles.actions}>
        <button
          type="button"
          className={styles.secondary}
          disabled={looks.length >= MAX_LOOKS}
          onClick={() =>
            onChange([
              ...looks,
              {
                row: Math.max(-1, ...looks.map((x) => x.row)) + 1,
                id: '',
                nameEn: '',
                nameSq: '',
                garment: 'SUIT',
                fabricId: fabricFor('SUIT', ''),
                styles: stylesFor(styleGroups, 'SUIT', {}),
                enabled: true,
              },
            ])
          }
        >
          Add a look
        </button>
      </div>
    </section>
  );
}
