import { render, screen } from '@testing-library/react';
import type { LogoSize } from '@/lib/custom-made';
import { GarmentPreview } from './GarmentPreview';

/** The outer edge of the widest lapel (peak, one button), on the wearer's left. */
const lapelEdge = (y: number) => 261 - (60 * (y - 156)) / 106;

it.each(['small', 'medium', 'large'] as LogoSize[])(
  'keeps a %s chest logo off the lapel and inside the armhole',
  (size) => {
    render(
      <GarmentPreview
        design={{
          garment: 'JACKET',
          fabric: null,
          styles: { lapel: 'peak', closure: 'one' },
          logo: { place: 'chest', size, src: 'data:image/png;base64,' },
        }}
        view="front"
      />,
    );
    const mark = screen.getByTestId('logo-mark');
    const [x, y, w] = ['x', 'y', 'width'].map((a) => Number(mark.getAttribute(a)));
    expect(x).toBeGreaterThanOrEqual(lapelEdge(y!));
    expect(x! + w!).toBeLessThanOrEqual(273);
  },
);
