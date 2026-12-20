import { act, render, screen } from '@testing-library/react';
import { Reveal } from './Reveal';

type Callback = (entries: Array<{ isIntersecting: boolean; target: Element }>) => void;

describe('Reveal', () => {
  const original = window.IntersectionObserver;
  let fire: Callback = () => {};
  const disconnect = vi.fn();

  beforeEach(() => {
    disconnect.mockClear();
    window.IntersectionObserver = class {
      constructor(cb: Callback) {
        fire = cb;
      }
      observe() {}
      unobserve() {}
      disconnect = disconnect;
    } as unknown as typeof IntersectionObserver;
  });
  afterEach(() => {
    window.IntersectionObserver = original;
  });

  it('marks its content as shown once it scrolls into view, then stops watching', () => {
    render(
      <Reveal variant="wipe">
        <p>Tailoring</p>
      </Reveal>,
    );
    const box = screen.getByText('Tailoring').parentElement!;
    expect(box).toHaveAttribute('data-reveal', 'wipe');
    expect(box).not.toHaveAttribute('data-shown');

    act(() => fire([{ isIntersecting: true, target: box }]));

    expect(box).toHaveAttribute('data-shown');
    expect(disconnect).toHaveBeenCalled();
  });

  it('shows content straight away when the browser cannot observe', () => {
    // @ts-expect-error simulate an old browser
    delete window.IntersectionObserver;
    render(
      <Reveal>
        <p>Shirts</p>
      </Reveal>,
    );
    expect(screen.getByText('Shirts').parentElement).toHaveAttribute('data-shown');
  });

  it('renders the element type it is given', () => {
    render(
      <Reveal as="section" aria-label="Story">
        <p>Story</p>
      </Reveal>,
    );
    expect(screen.getByRole('region', { name: 'Story' }).tagName).toBe('SECTION');
  });
});
