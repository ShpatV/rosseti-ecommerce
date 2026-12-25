import type { CustomOptions } from '@/lib/custom-made';

/** A small custom-made menu for tests. */
export const customOptions: CustomOptions = {
  enabled: true,
  builder: 'IMPROVED',
  depositPercent: 50,
  logoCents: 1500,
  initialsCents: 1000,
  garments: [
    {
      key: 'JACKET',
      baseCents: 24900,
      styles: [
        {
          key: 'lapel',
          choices: [
            { key: 'notch', extraCents: 0 },
            { key: 'peak', extraCents: 1500 },
          ],
        },
        {
          key: 'vents',
          choices: [
            { key: 'side', extraCents: 0 },
            { key: 'none', extraCents: 0 },
          ],
        },
      ],
      logoPlaces: ['chest', 'back'],
      measurements: [
        { key: 'chest', min: 70, max: 160 },
        { key: 'sleeve', min: 40, max: 90 },
      ],
    },
    {
      key: 'SHIRT',
      baseCents: 5900,
      styles: [
        {
          key: 'collar',
          choices: [
            { key: 'classic', extraCents: 0 },
            { key: 'band', extraCents: 0 },
          ],
        },
      ],
      logoPlaces: ['chest'],
      measurements: [{ key: 'neck', min: 30, max: 60 }],
    },
    { key: 'OTHER', baseCents: null, styles: [], logoPlaces: ['chest'], measurements: [] },
  ],
  fabrics: [
    {
      id: 'navy-wool',
      name: 'Navy wool',
      color: '#1f2a44',
      pattern: 'plain',
      garments: ['JACKET'],
      extraCents: 0,
      imageUrl: null,
    },
    {
      id: 'grey-check',
      name: 'Grey check',
      color: '#7d7f83',
      pattern: 'check',
      garments: ['JACKET'],
      extraCents: 3000,
      imageUrl: null,
    },
    {
      id: 'white-cotton',
      name: 'White cotton',
      color: '#f7f6f2',
      pattern: 'plain',
      garments: ['SHIRT'],
      extraCents: 0,
      imageUrl: null,
    },
  ],
  looks: [
    {
      id: 'business',
      name: 'Business',
      garment: 'JACKET',
      fabricId: 'grey-check',
      styles: { lapel: 'peak', vents: 'none' },
      priceCents: 29400,
    },
  ],
};
