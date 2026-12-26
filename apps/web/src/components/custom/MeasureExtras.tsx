'use client';

import { useState } from 'react';
import { useI18n } from '@/components/i18n/I18nProvider';
import { Icon } from '@/components/ui/Icon';
import { Collapse, Ease, Presence } from '@/components/ui/Presence';
import { SmoothDetails } from '@/components/ui/SmoothDetails';
import { format, type Dictionary } from '@/i18n/dictionaries';
import { formatOrderDate } from '@/lib/account';
import {
  addDays,
  emptyPerson,
  MAX_PEOPLE,
  parsePeople,
  teamOf,
  VISIT_DAYS_AHEAD,
  type DraftPerson,
  type VisitTime,
} from '@/lib/custom-made';
import type { Locale } from '@/i18n/config';
import { Choices, Field, useErrorText } from './fields';
import type { StepProps } from './steps';
import styles from './CustomBuilder.module.css';

const WEEKDAYS = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'] as const;

/** "2026-12-29" -> "Tue 29 December" */
function dayName(day: string, t: Dictionary, locale: Locale) {
  const noon = new Date(`${day.slice(0, 10)}T12:00:00Z`);
  const date = formatOrderDate(noon.toISOString(), locale).replace(/ \d{4}$/, '');
  return `${t.custom.weekdays[WEEKDAYS[noon.getUTCDay()]!]} ${date}`;
}

/** "Tue 29 December, morning"; undefined without a day. */
export function useVisitText() {
  const { t, locale } = useI18n();
  return (on: string | null, time: VisitTime | null) =>
    on
      ? [dayName(on, t, locale), time && t.custom.visitTimes[time].toLowerCase()]
          .filter(Boolean)
          .join(', ')
      : undefined;
}

const QUICK_DAYS = 6;

/** A day and half to come by: a wish that the shop confirms by phone. */
export function VisitPicker({
  draft,
  errors,
  update,
  today,
}: Omit<StepProps, 'options'> & { today: string }) {
  const { t, locale } = useI18n();
  const c = t.custom;
  const errorText = useErrorText();
  const days = Array.from({ length: QUICK_DAYS }, (_, i) => addDays(today, i + 1));
  const [other, setOther] = useState(!!draft.visitOn && !days.includes(draft.visitOn));
  return (
    <>
      <Choices
        name="visit"
        legend={c.visit}
        hint={c.visitHint}
        value={other ? 'other' : draft.visitOn || 'later'}
        options={[
          { key: 'later', label: c.visitLater },
          ...days.map((key) => ({ key, label: dayName(key, t, locale) })),
          { key: 'other', label: c.visitOther },
        ]}
        onChange={(key) => {
          setOther(key === 'other');
          update({ visitOn: key === 'later' || key === 'other' ? '' : key }, 'visitOn');
        }}
      />
      <Collapse>
        {other && (
          <Field
            id="custom-visit"
            label={c.visitDate}
            type="date"
            min={today}
            max={addDays(today, VISIT_DAYS_AHEAD)}
            value={draft.visitOn}
            error={errorText(errors.visitOn)}
            onValue={(visitOn) => update({ visitOn }, 'visitOn')}
          />
        )}
      </Collapse>
      <Collapse>
        {draft.visitOn && (
          <Choices
            name="visit-time"
            legend={c.visitTime}
            value={draft.visitTime}
            options={(['morning', 'afternoon'] as const).map((key) => ({
              key,
              label: c.visitTimes[key],
            }))}
            onChange={(visitTime) => update({ visitTime })}
          />
        )}
      </Collapse>
    </>
  );
}

/** One design for many: who, which size, how many. */
export function TeamList({ draft, errors, update }: Omit<StepProps, 'options'>) {
  const { t } = useI18n();
  const c = t.custom;
  const errorText = useErrorText();
  const [pasted, setPasted] = useState('');
  const { people } = draft;
  /** One id for each row, so the row that is removed is the one that leaves. */
  const [ids, setIds] = useState<string[]>(() => people.map(() => crypto.randomUUID()));
  const team = teamOf(draft);
  const total = team.reduce((n, p) => n + p.quantity, 0);
  const set = (i: number, change: Partial<DraftPerson>) =>
    update({ people: people.map((p, n) => (n === i ? { ...p, ...change } : p)) }, `person-${i}`);

  function add() {
    setIds([...ids, crypto.randomUUID()]);
    update({ people: [...people, emptyPerson()] });
  }

  function remove(i: number) {
    setIds(ids.filter((_, n) => n !== i));
    update({ people: people.filter((_, n) => n !== i) });
  }

  function addPasted(details: HTMLDetailsElement | null) {
    const isTyped = (p: DraftPerson) => !!(p.name.trim() || p.size.trim());
    const joined = [...people.filter(isTyped), ...parsePeople(pasted)];
    const next = joined.length ? joined : [emptyPerson()];
    const kept = ids.filter((_, i) => people[i] && isTyped(people[i]));
    setIds(next.map((_, i) => kept[i] ?? crypto.randomUUID()));
    update({ people: next }, 'person-0');
    setPasted('');
    if (details?.open) details.querySelector('summary')?.click();
  }

  return (
    <fieldset className={styles.group}>
      <legend>{c.team}</legend>
      <ol className={styles.team}>
        <Presence>
          {people.map((p, i) => {
            const error = errorText(errors[`person-${i}`]);
            const field = {
              'aria-invalid': error ? (true as const) : undefined,
              'aria-describedby': error ? `person-${i}-error` : undefined,
            };
            const who = format(c.teamPerson, { n: i + 1 });
            return (
              <Ease key={ids[i] ?? i} as="li" className={styles.person}>
                <input
                  {...field}
                  className="input"
                  aria-label={`${who}: ${c.teamName}`}
                  placeholder={c.teamName}
                  autoComplete="off"
                  maxLength={60}
                  value={p.name}
                  onChange={(e) => set(i, { name: e.target.value })}
                />
                <input
                  {...field}
                  className="input"
                  aria-label={`${who}: ${c.teamSize}`}
                  placeholder={c.teamSize}
                  autoComplete="off"
                  maxLength={20}
                  value={p.size}
                  onChange={(e) => set(i, { size: e.target.value })}
                />
                <input
                  {...field}
                  className="input"
                  aria-label={`${who}: ${c.teamQuantity}`}
                  placeholder={c.teamQuantity}
                  inputMode="numeric"
                  autoComplete="off"
                  maxLength={2}
                  value={p.quantity}
                  onChange={(e) => set(i, { quantity: e.target.value })}
                />
                <button
                  type="button"
                  aria-label={format(c.teamRemove, { n: i + 1 })}
                  disabled={people.length === 1}
                  onClick={() => remove(i)}
                >
                  <Icon name="close" size={18} />
                </button>
                <Collapse className={styles.personError}>
                  {error && (
                    <p id={`person-${i}-error`} className={styles.error}>
                      {error}
                    </p>
                  )}
                </Collapse>
              </Ease>
            );
          })}
        </Presence>
      </ol>
      <div className={styles.teamFoot}>
        <button
          type="button"
          className="btn btn-outline"
          disabled={people.length >= MAX_PEOPLE}
          onClick={add}
        >
          {c.teamAdd}
        </button>
        {team.length > 0 && (
          <p className={styles.hint} aria-live="polite">
            {format(c.teamTotal, { people: team.length, pieces: total })}
          </p>
        )}
      </div>
      <Collapse>{errors.team && <p className={styles.error}>{errorText(errors.team)}</p>}</Collapse>
      <SmoothDetails className={styles.paste} summary={c.teamPaste}>
        <Field
          id="custom-paste"
          label={c.teamPaste}
          hint={c.teamPasteHint}
          multiline
          placeholder={'Arta, M, 2\nIlir, XL, 1'}
          value={pasted}
          onValue={setPasted}
        />
        <button
          type="button"
          className="btn btn-outline"
          disabled={!pasted.trim()}
          onClick={(e) => addPasted(e.currentTarget.closest('details'))}
        >
          {c.teamPasteAdd}
        </button>
      </SmoothDetails>
    </fieldset>
  );
}
