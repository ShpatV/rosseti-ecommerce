import { act, fireEvent, render, screen } from '@testing-library/react';
import { NavigationProgress, startNavigationProgress } from './NavigationProgress';

let pathname = '/shop/suits';
vi.mock('next/navigation', () => ({
  usePathname: () => pathname,
  useSearchParams: () => new URLSearchParams(),
}));

function setup() {
  const view = render(
    <>
      <NavigationProgress />
      <a href="/shop/shirts" onClick={(e) => e.preventDefault()}>
        Shirts
      </a>
      <a href="https://instagram.com/x">Elsewhere</a>
      <a href="/shop/suits">Same page</a>
    </>,
  );
  const bar = () => screen.getByTestId('nav-progress');
  return { ...view, bar };
}

describe('NavigationProgress', () => {
  beforeEach(() => {
    pathname = '/shop/suits';
    window.history.replaceState(null, '', '/shop/suits');
  });

  it('starts when an internal link is clicked and finishes when the page changes', () => {
    const { bar, rerender } = setup();
    expect(bar()).toHaveAttribute('data-state', 'idle');

    fireEvent.click(screen.getByText('Shirts'));
    expect(bar()).toHaveAttribute('data-state', 'loading');
    expect(document.documentElement).toHaveAttribute('data-navigating');

    pathname = '/shop/shirts';
    rerender(<NavigationProgress />);
    expect(bar()).toHaveAttribute('data-state', 'done');
    expect(document.documentElement).not.toHaveAttribute('data-navigating');
  });

  it('ignores links to other sites and to the page already open', () => {
    const { bar } = setup();
    for (const el of [screen.getByText('Elsewhere'), screen.getByText('Same page')]) {
      el.addEventListener('click', (e) => e.preventDefault());
      fireEvent.click(el);
    }
    expect(bar()).toHaveAttribute('data-state', 'idle');
  });

  it('can be started by code that navigates with the router', () => {
    const { bar } = setup();
    act(() => startNavigationProgress());
    expect(bar()).toHaveAttribute('data-state', 'loading');
  });
});
