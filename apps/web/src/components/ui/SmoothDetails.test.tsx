import { fireEvent, render, screen } from '@testing-library/react';
import { SmoothDetails } from './SmoothDetails';

describe('SmoothDetails', () => {
  it('is a native disclosure that still opens and closes on click', () => {
    render(
      <SmoothDetails summary="Size guide">
        <p>50: chest 100 cm</p>
      </SmoothDetails>,
    );
    const details = screen.getByRole('group');
    expect(details.tagName).toBe('DETAILS');
    expect(details).not.toHaveAttribute('open');

    fireEvent.click(screen.getByText('Size guide'));
    expect(details).toHaveAttribute('open');
    fireEvent.click(screen.getByText('Size guide'));
    expect(details).not.toHaveAttribute('open');
  });

  it('can start open', () => {
    render(
      <SmoothDetails summary="Description" open>
        <p>Navy wool</p>
      </SmoothDetails>,
    );
    expect(screen.getByRole('group')).toHaveAttribute('open');
  });
});
