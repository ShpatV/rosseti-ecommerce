import { render, screen } from '@testing-library/react';
import { StatTile } from './StatTile';

describe('StatTile', () => {
  it('draws the period as a small line that screen readers skip', () => {
    render(<StatTile label="Orders" value="12" trend={[1, 4, 2, 5]} />);

    const tile = screen.getByRole('group', { name: 'Orders' });
    expect(tile.querySelector('polyline')).toHaveAttribute('points');
    expect(screen.queryByRole('img')).not.toBeInTheDocument();
  });

  it('draws no line for a single day', () => {
    render(<StatTile label="Orders" value="12" trend={[4]} />);
    expect(screen.getByRole('group').querySelector('polyline')).toBeNull();
  });
});
