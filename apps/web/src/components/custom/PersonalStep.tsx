'use client';

import { useState } from 'react';
import { useI18n } from '@/components/i18n/I18nProvider';
import { Collapse, Ease, Presence } from '@/components/ui/Presence';
import { format } from '@/i18n/dictionaries';
import { garmentOf, MAX_PHOTOS } from '@/lib/custom-made';
import {
  fileProblem,
  isSmallLogo,
  LOGO_ACCEPT,
  PHOTO_ACCEPT,
  readLogo,
  type LogoFile,
} from '@/lib/custom-files';
import { formatPrice } from '@/lib/money';
import { viewOfPlace, type PreviewView } from './GarmentPreview';
import { Choices, Confirm, Field, useErrorText } from './fields';
import type { StepProps } from './steps';
import styles from './CustomBuilder.module.css';

/** The same file twice in the list is still two entries. */
const keys = new WeakMap<File, string>();
let picked = 0;
function keyOf(file: File) {
  if (!keys.has(file)) keys.set(file, `file-${++picked}`);
  return keys.get(file)!;
}

/** Initials, logo and inspiration photos. */
export function PersonalStep({
  options,
  draft,
  errors,
  update,
  setView,
  logo,
  setLogo,
  photos,
  setPhotos,
  lostLogo,
}: StepProps & {
  setView: (view: PreviewView) => void;
  logo: LogoFile | null;
  setLogo: (logo: LogoFile | null) => void;
  photos: File[];
  setPhotos: (photos: File[]) => void;
  lostLogo: boolean;
}) {
  const { t } = useI18n();
  const c = t.custom;
  const errorText = useErrorText();
  const [problem, setProblem] = useState<{ at: 'logo' | 'photo'; text: string }>();
  /** The logo whose picture turned out small once it had loaded. */
  const [smallLogo, setSmallLogo] = useState<File>();
  const garment = garmentOf(options, draft.garment);

  const refuse = (file: File, at: 'logo' | 'photo') => {
    const why = fileProblem(file, at);
    if (!why) return false;
    setProblem({
      at,
      text: format(why === 'size' ? c.fileTooLarge : c.fileType, { name: file.name }),
    });
    return true;
  };

  async function pickLogo(input: HTMLInputElement) {
    const file = input.files?.[0];
    setProblem(undefined);
    if (file && !refuse(file, 'logo')) {
      setLogo(await readLogo(file));
      setView(viewOfPlace(draft.logoPlace));
    }
    // Lets the same file be picked again after it was removed.
    input.value = '';
  }

  function pickPhotos(input: HTMLInputElement) {
    const picked = [...(input.files ?? [])];
    setProblem(undefined);
    const good = picked.filter((f) => !refuse(f, 'photo'));
    if (photos.length + good.length > MAX_PHOTOS) setProblem({ at: 'photo', text: c.photosMax });
    setPhotos([...photos, ...good].slice(0, MAX_PHOTOS));
    input.value = '';
  }

  const alert = (at: 'logo' | 'photo') => (
    <Collapse>
      {problem?.at === at && (
        <p role="alert" className={styles.error}>
          {problem.text}
        </p>
      )}
    </Collapse>
  );
  const price = (cents: number) =>
    garment.baseCents === null || !cents
      ? ''
      : ` ${format(c.extra, { price: formatPrice(cents) })}.`;

  return (
    <>
      {garment.key !== 'OTHER' && (
        <Field
          id="custom-initials"
          label={c.initials}
          hint={`${c.initialsHint}${price(options.initialsCents)}`}
          value={draft.initials}
          maxLength={12}
          autoComplete="off"
          error={errorText(errors.initials)}
          onFocus={() => setView(garment.key === 'SHIRT' ? 'front' : 'inside')}
          onValue={(initials) => update({ initials }, 'initials')}
        />
      )}

      <div className={styles.group}>
        <p className={styles.legend}>{c.logo}</p>
        <p className={styles.hint} id="custom-logo-hint">
          {`${c.logoHint}${price(options.logoCents)}`}
        </p>
        <Collapse>{lostLogo && !logo && <p className={styles.notice}>{c.filesAgain}</p>}</Collapse>
        <Collapse>
          {logo && (
            <div className={styles.file}>
              {logo.src && (
                <img
                  src={logo.src}
                  alt=""
                  className={styles.thumb}
                  onLoad={(e) => isSmallLogo(logo.file, e.currentTarget) && setSmallLogo(logo.file)}
                />
              )}
              <span>{logo.file.name}</span>
              <button type="button" onClick={() => setLogo(null)}>
                {c.remove}
              </button>
            </div>
          )}
        </Collapse>
        <label className={styles.upload}>
          <input
            type="file"
            accept={LOGO_ACCEPT}
            aria-describedby="custom-logo-hint"
            onChange={(e) => void pickLogo(e.currentTarget)}
          />
          {logo ? c.logoReplace : c.logoAdd}
        </label>
        {alert('logo')}
        <Collapse>
          {logo && logo.file === smallLogo && <p className={styles.notice}>{c.logoSmall}</p>}
        </Collapse>
        <Collapse>{logo && !logo.src && <p className={styles.hint}>{c.logoNoPreview}</p>}</Collapse>
      </div>

      <Collapse className={styles.stack}>
        {logo && (
          <>
            {garment.key !== 'OTHER' && (
              <Choices
                name="logoPlace"
                legend={c.logoPlace}
                value={draft.logoPlace}
                options={garment.logoPlaces.map((key) => ({ key, label: c.places[key] }))}
                onChange={(logoPlace) => {
                  update({ logoPlace });
                  setView(viewOfPlace(logoPlace));
                }}
              />
            )}
            <Choices
              name="logoSize"
              legend={c.logoSize}
              value={draft.logoSize}
              options={(['small', 'medium', 'large'] as const).map((key) => ({
                key,
                label: c.sizes[key],
              }))}
              onChange={(logoSize) => {
                update({ logoSize });
                setView(viewOfPlace(draft.logoPlace));
              }}
            />
            <Confirm
              id="custom-rights"
              label={c.logoRights}
              checked={draft.logoRights}
              error={errorText(errors.logoRights)}
              onChange={(logoRights) => update({ logoRights }, 'logoRights')}
            />
          </>
        )}
      </Collapse>

      <div className={styles.group}>
        <p className={styles.legend} id="custom-photos">
          {c.photos}
        </p>
        <p className={styles.hint} id="custom-photos-hint">
          {c.photosHint}
        </p>
        <Collapse>
          {photos.length > 0 && (
            <ul aria-labelledby="custom-photos" className={styles.files}>
              <Presence>
                {photos.map((p, i) => (
                  <Ease key={keyOf(p)} as="li" className={styles.file}>
                    <span>{p.name}</span>
                    <button
                      type="button"
                      aria-label={format(c.removeFile, { name: p.name })}
                      onClick={() => setPhotos(photos.filter((_, n) => n !== i))}
                    >
                      {c.remove}
                    </button>
                  </Ease>
                ))}
              </Presence>
            </ul>
          )}
        </Collapse>
        <Collapse>
          {photos.length < MAX_PHOTOS && (
            <label className={styles.upload}>
              <input
                type="file"
                accept={PHOTO_ACCEPT}
                multiple
                aria-describedby="custom-photos-hint"
                onChange={(e) => pickPhotos(e.currentTarget)}
              />
              {c.photosAdd}
            </label>
          )}
        </Collapse>
        {alert('photo')}
      </div>
    </>
  );
}
