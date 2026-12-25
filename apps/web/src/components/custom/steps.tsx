'use client';

import { useState } from 'react';
import { FabricPhoto, FabricZoom } from './FabricPhoto';
import { TeamList, useVisitText, VisitPicker } from './MeasureExtras';
import { useI18n } from '@/components/i18n/I18nProvider';
import { Collapse } from '@/components/ui/Presence';
import { format } from '@/i18n/dictionaries';
import {
  fabricsFor,
  garmentOf,
  isClassic,
  isVisit,
  methodsFor,
  newDraft,
  teamOf,
  withGarment,
  type CustomDraft,
  type CustomErrors,
  type CustomLook,
  type CustomOptions,
  type Garment,
  type Step,
} from '@/lib/custom-made';
import type { LogoFile } from '@/lib/custom-files';
import { formatPrice } from '@/lib/money';
import { BodyFigure } from './BodyFigure';
import { DesignSummary } from './DesignSummary';
import { Choices, Confirm, Field, useErrorText } from './fields';
import { FabricSwatch, GarmentPreview, type PreviewView } from './GarmentPreview';
import styles from './CustomBuilder.module.css';

export interface StepProps {
  options: CustomOptions;
  draft: CustomDraft;
  errors: CustomErrors;
  /** Merges a change; `field` clears that field's error. */
  update: (change: Partial<CustomDraft>, field?: string) => void;
}

const HELP = 'help';

export function GarmentStep({
  options,
  draft,
  update,
  startWith,
}: StepProps & { startWith: (look: CustomLook) => void }) {
  const { t } = useI18n();
  const c = t.custom;
  const choices = (
    <Choices
      name="garment"
      legend={c.headings.garment}
      hideLegend
      variant="cards"
      value={draft.garment}
      options={options.garments.map((g) => {
        const sample = withGarment(options, newDraft(options), g.key);
        const fabric = options.fabrics.find((f) => f.id === sample.fabricId) ?? null;
        return {
          key: g.key,
          label: c.garments[g.key],
          note:
            g.key === 'OTHER'
              ? c.otherHint
              : g.baseCents === null
                ? c.onRequest
                : format(c.from, { price: formatPrice(g.baseCents) }),
          media: (
            <GarmentPreview
              design={{ garment: g.key, fabric, styles: sample.styles }}
              view="front"
              className={styles.cardArt}
            />
          ),
        };
      })}
      onChange={(key) => update(withGarment(options, draft, key))}
    />
  );
  if (isClassic(options) || !options.looks.length) return choices;
  return (
    <>
      <section aria-labelledby="custom-looks" className={styles.group}>
        <h3 id="custom-looks" className={styles.legend}>
          {c.looks}
        </h3>
        <p className={styles.hint}>{c.looksHint}</p>
        <ul className={styles.looks}>
          {options.looks.map((l) => (
            <li key={l.id}>
              <button type="button" className={styles.look} onClick={() => startWith(l)}>
                <GarmentPreview
                  design={{
                    garment: l.garment,
                    fabric: options.fabrics.find((f) => f.id === l.fabricId) ?? null,
                    styles: l.styles,
                  }}
                  view="front"
                  className={styles.cardArt}
                />
                <span className={styles.choiceText}>
                  <span>{l.name}</span>
                  <span className={styles.hint}>
                    {c.garments[l.garment]}, {formatPrice(l.priceCents)}
                  </span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      </section>
      <div className={styles.group}>
        <h3 className={styles.legend}>{c.looksOr}</h3>
        {choices}
      </div>
    </>
  );
}

/** "+15,00 €", "Included", or nothing when the tailor prices the whole piece. */
function useExtra(options: CustomOptions, draft: CustomDraft) {
  const { t } = useI18n();
  const priced = garmentOf(options, draft.garment).baseCents !== null;
  return (cents: number) =>
    priced && cents ? format(t.custom.extra, { price: formatPrice(cents) }) : undefined;
}

export function FabricStep({ options, draft, update }: StepProps) {
  const { t } = useI18n();
  const c = t.custom;
  const extra = useExtra(options, draft);
  const classic = isClassic(options);
  return (
    <Choices
      name="fabric"
      legend={c.headings.fabric}
      hideLegend
      variant="swatches"
      value={draft.fabricId ?? HELP}
      options={[
        ...fabricsFor(options, draft.garment).map((f) => ({
          key: f.id,
          label: f.name,
          note: extra(f.extraCents) ?? c.included,
          media: (
            <span className={styles.swatch}>
              {classic ? (
                <FabricSwatch color={f.color} pattern={f.pattern} />
              ) : (
                <FabricPhoto fabric={f} sizes="(min-width: 600px) 220px, 50vw" />
              )}
            </span>
          ),
          action: classic ? undefined : (
            <FabricZoom
              fabric={f}
              note={extra(f.extraCents) ?? c.included}
              onChoose={() => update({ fabricId: f.id })}
            />
          ),
        })),
        {
          key: HELP,
          label: c.helpChoose,
          note: c.helpChooseHint,
          media: (
            <span className={styles.swatch} aria-hidden>
              ?
            </span>
          ),
        },
      ]}
      onChange={(id) => update({ fabricId: id === HELP ? null : id })}
    />
  );
}

/** The side that shows the answer to a style question. */
const VIEW_OF: Record<string, PreviewView> = { vents: 'back', lining: 'inside' };

/** The part of the drawing that a style question is about. */
const DETAIL: Record<string, { garment: Garment; view: PreviewView; crop: string }> = {
  lapel: { garment: 'JACKET', view: 'front', crop: '112 56 176 132' },
  closure: { garment: 'JACKET', view: 'front', crop: '112 208 176 132' },
  pockets: { garment: 'JACKET', view: 'front', crop: '112 290 104 78' },
  vents: { garment: 'JACKET', view: 'back', crop: '108 280 184 138' },
  lining: { garment: 'JACKET', view: 'inside', crop: '108 62 184 138' },
  front: { garment: 'TROUSERS', view: 'front', crop: '128 32 144 108' },
  hem: { garment: 'TROUSERS', view: 'front', crop: '128 352 144 108' },
  collar: { garment: 'SHIRT', view: 'front', crop: '134 48 132 99' },
  cuffs: { garment: 'SHIRT', view: 'front', crop: '34 308 92 69' },
};

export function StyleStep({
  options,
  draft,
  update,
  setView,
}: StepProps & { setView: (view: PreviewView) => void }) {
  const { t } = useI18n();
  const c = t.custom;
  const extra = useExtra(options, draft);
  const groups = c.groups as Record<string, string>;
  const choices = c.choices as Record<string, Record<string, string>>;
  const about = c.about as Record<string, Record<string, string>>;
  const classic = isClassic(options);
  const fabric = options.fabrics.find((f) => f.id === draft.fabricId) ?? null;
  const picture = (group: string, key: string) => {
    const d = DETAIL[group];
    return d && !classic ? (
      <span className={styles.detail}>
        <GarmentPreview
          design={{ garment: d.garment, fabric, styles: { ...draft.styles, [group]: key } }}
          view={d.view}
          crop={d.crop}
        />
      </span>
    ) : undefined;
  };
  return garmentOf(options, draft.garment).styles.map((s) => (
    <Choices
      key={s.key}
      name={s.key}
      legend={groups[s.key] ?? s.key}
      variant={classic ? 'chips' : 'pictures'}
      value={draft.styles[s.key] ?? ''}
      options={s.choices.map((o) => ({
        key: o.key,
        label: choices[s.key]?.[o.key] ?? o.key,
        note: extra(o.extraCents),
        media: picture(s.key, o.key),
        about: classic ? undefined : about[s.key]?.[o.key],
      }))}
      onChange={(key) => {
        update({ styles: { ...draft.styles, [s.key]: key } });
        setView(VIEW_OF[s.key] ?? 'front');
      }}
    />
  ));
}

export function MeasureStep({
  options,
  draft,
  errors,
  update,
  today,
}: StepProps & { today: string }) {
  const { t } = useI18n();
  const c = t.custom;
  const errorText = useErrorText();
  const [active, setActive] = useState<string>();
  const { measurements } = garmentOf(options, draft.garment);
  const classic = isClassic(options);
  const labels = c.measure as Record<string, string>;
  const how = c.how as Record<string, string>;
  const body = (key: 'height' | 'weight', min: number, max: number) => (
    <Field
      id={`custom-${key}`}
      label={`${c[key]} (${c.optional})`}
      value={draft[key]}
      inputMode="decimal"
      autoComplete="off"
      maxLength={6}
      error={errors[key] && format(c.outOfRangeAny, { min, max })}
      onValue={(value) => update({ [key]: value }, key)}
    />
  );

  return (
    <>
      <Choices
        name="method"
        legend={c.headings.measure}
        hideLegend
        variant="rows"
        value={draft.method}
        options={methodsFor(options).map((key) =>
          key === 'COPY' || key === 'TEAM'
            ? { key, label: c.methodsMore[key], note: c.methodsMore[`${key}Hint`] }
            : {
                key,
                label: c.methods[key],
                note: key === 'SHOP' && !classic ? c.methodsMore.SHOPHint : c.methods[`${key}Hint`],
                badge: key === 'SHOP' && !classic ? c.recommended : undefined,
              },
        )}
        onChange={(method) => update({ method })}
      />
      <Collapse className={styles.stack}>
        {!classic && isVisit(draft.method) && (
          <VisitPicker draft={draft} errors={errors} update={update} today={today} />
        )}
      </Collapse>
      <Collapse>
        {draft.method === 'TEAM' && <TeamList draft={draft} errors={errors} update={update} />}
      </Collapse>
      <Choices
        name="fit"
        legend={c.fit}
        value={draft.fit}
        options={(['slim', 'regular', 'relaxed'] as const).map((key) => ({
          key,
          label: c.fits[key],
        }))}
        onChange={(fit) => update({ fit })}
      />
      <Collapse className={styles.stack}>
        {(draft.method === 'SELF' || draft.method === 'SIZE') && (
          <>
            <Collapse>
              {draft.method === 'SIZE' && (
                <Field
                  id="custom-size"
                  label={c.usualSize}
                  placeholder={c.usualSizePlaceholder}
                  value={draft.usualSize}
                  maxLength={20}
                  autoComplete="off"
                  error={errorText(errors.usualSize)}
                  onValue={(usualSize) => update({ usualSize }, 'usualSize')}
                />
              )}
            </Collapse>
            <div className={styles.pair}>
              {body('height', 100, 230)}
              {body('weight', 30, 250)}
            </div>
            {measurements.length > 0 && (
              <div className={styles.measure}>
                <BodyFigure
                  active={active}
                  fields={measurements.map((m) => m.key)}
                  label={c.figure}
                  className={styles.figure}
                />
                <div className={styles.group}>
                  <Collapse>
                    {draft.method === 'SIZE' && <p className={styles.legend}>{c.sizeChanges}</p>}
                  </Collapse>
                  <p className={styles.hint}>{c.measureTip}</p>
                  <div className={styles.measureFields}>
                    {measurements.map((m) => (
                      <Field
                        key={m.key}
                        id={`custom-m-${m.key}`}
                        label={labels[m.key] ?? m.key}
                        hint={how[m.key]}
                        value={draft.values[m.key] ?? ''}
                        inputMode="decimal"
                        autoComplete="off"
                        maxLength={6}
                        error={errorText(errors[m.key], m)}
                        onFocus={() => setActive(m.key)}
                        onValue={(value) =>
                          update({ values: { ...draft.values, [m.key]: value } }, m.key)
                        }
                      />
                    ))}
                  </div>
                </div>
              </div>
            )}
          </>
        )}
      </Collapse>
    </>
  );
}

export function ReviewStep({
  options,
  draft,
  errors,
  update,
  logo,
  photos,
  lostLogo,
  today,
  goTo,
}: StepProps & {
  logo: LogoFile | null;
  photos: File[];
  lostLogo: boolean;
  today: string;
  goTo: (step: Step) => void;
}) {
  const { t } = useI18n();
  const c = t.custom;
  const errorText = useErrorText();
  const fabric = options.fabrics.find((f) => f.id === draft.fabricId);
  const other = draft.garment === 'OTHER';
  const visitText = useVisitText();
  const team = draft.method === 'TEAM' ? teamOf(draft) : null;
  return (
    <>
      <DesignSummary
        garment={draft.garment}
        fabricName={fabric?.name ?? null}
        styles={draft.styles}
        initials={draft.initials.trim() || null}
        logo={logo && { place: draft.logoPlace, size: draft.logoSize }}
        method={draft.method}
        methodNote={
          team
            ? format(c.teamTotal, {
                people: team.length,
                pieces: team.reduce((n, p) => n + p.quantity, 0),
              })
            : isVisit(draft.method)
              ? visitText(draft.visitOn, draft.visitTime)
              : undefined
        }
        files={[...(logo ? [logo.file.name] : []), ...photos.map((p) => p.name)]}
        onEdit={goTo}
      />
      {lostLogo && !logo && <p className={styles.notice}>{c.filesAgain}</p>}
      <Field
        id="custom-notes"
        label={other ? c.notesOther : c.notes}
        multiline
        maxLength={2000}
        value={draft.notes}
        error={errorText(errors.notes)}
        onValue={(notes) => update({ notes }, 'notes')}
      />
      <div className={styles.pair}>
        {!team && (
          <Field
            id="custom-quantity"
            label={c.quantity}
            hint={isClassic(options) ? c.quantityHint : c.quantityTeam}
            type="number"
            min={1}
            max={500}
            inputMode="numeric"
            value={draft.quantity}
            error={errorText(errors.quantity)}
            onValue={(quantity) => update({ quantity }, 'quantity')}
          />
        )}
        <Field
          id="custom-date"
          label={c.wantedBy}
          type="date"
          min={today}
          value={draft.wantedBy}
          error={errorText(errors.wantedBy)}
          onValue={(wantedBy) => update({ wantedBy }, 'wantedBy')}
        />
      </div>
      <div className={styles.group}>
        <p className={styles.legend}>{c.contact}</p>
        <div className={styles.pair}>
          <Field
            id="custom-name"
            label={t.checkout.fullName}
            autoComplete="name"
            maxLength={120}
            value={draft.name}
            error={errorText(errors.name)}
            onValue={(name) => update({ name }, 'name')}
          />
          <Field
            id="custom-phone"
            label={t.checkout.phone}
            type="tel"
            autoComplete="tel"
            inputMode="tel"
            placeholder="+383 44 123 456"
            maxLength={20}
            value={draft.phone}
            error={errorText(errors.phone)}
            onValue={(phone) => update({ phone }, 'phone')}
          />
          <Field
            id="custom-email"
            label={t.checkout.email}
            hint={c.emailHint}
            type="email"
            autoComplete="email"
            maxLength={254}
            value={draft.email}
            error={errorText(errors.email)}
            onValue={(email) => update({ email }, 'email')}
          />
          <Field
            id="custom-city"
            label={`${t.checkout.city} (${c.optional})`}
            autoComplete="address-level2"
            maxLength={100}
            value={draft.city}
            onValue={(city) => update({ city }, 'city')}
          />
        </div>
      </div>
      <Confirm
        id="custom-returns"
        label={c.noReturns}
        checked={draft.noReturns}
        error={errorText(errors.noReturns)}
        onChange={(noReturns) => update({ noReturns }, 'noReturns')}
      />
      <p className={styles.hint}>{c.sendHint}</p>
    </>
  );
}
