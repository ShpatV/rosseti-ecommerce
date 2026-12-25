'use client';

import { DesignSummary } from '@/components/custom/DesignSummary';
import { GarmentPreview, viewsFor } from '@/components/custom/GarmentPreview';
import { MEASURED, visitText, type AdminCustomRequest } from '@/lib/admin-custom';
import { useCustomFile } from './CustomFile';
import styles from './Custom.module.css';

const VIEW_LABELS = { front: 'Front', back: 'Back', inside: 'Inside' };

/** The piece from every side, with the customer's logo, and the choices in words. */
export function CustomDesign({ request }: { request: AdminCustomRequest }) {
  const { design, garment } = request;
  const src = useCustomFile(
    request.id,
    request.files.find((f) => f.kind === 'LOGO'),
  );
  const visit = visitText(request);
  return (
    <div className={styles.design}>
      {garment !== 'OTHER' && (
        <div className={styles.views}>
          {viewsFor(garment).map((view) => (
            <figure key={view} className={styles.view}>
              <GarmentPreview
                design={{
                  garment,
                  fabric: design.fabric,
                  styles: design.styles,
                  initials: design.initials,
                  logo: design.logo && { ...design.logo, src },
                }}
                view={view}
              />
              <figcaption>{VIEW_LABELS[view]}</figcaption>
            </figure>
          ))}
        </div>
      )}
      <DesignSummary
        garment={garment}
        fabricName={design.fabric?.nameEn ?? null}
        styles={design.styles}
        initials={design.initials}
        logo={design.logo}
        method={request.measureMethod}
        methodLabel={MEASURED[request.measureMethod]}
        methodNote={(visit && `Wants to visit: ${visit}`) || undefined}
        files={[]}
      />
    </div>
  );
}
