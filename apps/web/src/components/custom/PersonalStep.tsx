'use client';

import { useState } from 'react';
import { useI18n } from '@/components/i18n/I18nProvider';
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

  const alert = (at: 'logo' | 'photo') =>
    problem?.at === at && (
      <p role="alert" className={styles.error}>
        {problem.text}
      </p>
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
        {lostLogo && !logo && <p className={styles.notice}>{c.filesAgain}</p>}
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
        {logo && logo.file === smallLogo && <p className={styles.notice}>{c.logoSmall}</p>}
        {logo && !logo.src && <p className={styles.hint}>{c.logoNoPreview}</p>}
      </div>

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

      <div className={styles.group}>
        <p className={styles.legend} id="custom-photos">
          {c.photos}
        </p>
        <p className={styles.hint} id="custom-photos-hint">
          {c.photosHint}
        </p>
        {photos.length > 0 && (
          <ul aria-labelledby="custom-photos" className={styles.files}>
            {photos.map((p, i) => (
              <li key={`${p.name}-${i}`} className={styles.file}>
                <span>{p.name}</span>
                <button
                  type="button"
                  aria-label={format(c.removeFile, { name: p.name })}
                  onClick={() => setPhotos(photos.filter((_, n) => n !== i))}
                >
                  {c.remove}
                </button>
              </li>
            ))}
          </ul>
        )}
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
        {alert('photo')}
      </div>
    </>
  );
}
