import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { StickyBuyBar } from './StickyBuyBar';

let trigger: (visible: boolean) => void = () => undefined;
class FakeObserver {
  constructor(cb: (e: { isIntersecting: boolean }[]) => void) {
    trigger = (visible) => cb([{ isIntersecting: visible }]);
  }
  observe() {}
  disconnect() {}
}

describe('StickyBuyBar', () => {
  beforeEach(() => vi.stubGlobal('IntersectionObserver', FakeObserver));
  afterEach(() => vi.unstubAllGlobals());

  it('appears once the size picker scrolls away and brings it back', async () => {
    document.body.innerHTML = '<div id="buy"><input type="radio" name="size" /></div>';
    const scrollIntoView = vi.fn();
    Element.prototype.scrollIntoView = scrollIntoView;
    render(<StickyBuyBar targetId="buy" name="Navy suit" priceCents={24900} />, {
      container: document.body.appendChild(document.createElement('div')),
    });
    const bar = screen.getByTestId('sticky-buy');
    expect(bar).toHaveAttribute('data-visible', 'false');
    act(() => trigger(false));
    expect(bar).toHaveAttribute('data-visible', 'true');
    expect(bar).toHaveTextContent('249,00');
    await userEvent.click(screen.getByRole('button', { name: 'Select a size' }));
    expect(scrollIntoView).toHaveBeenCalled();
    expect(document.querySelector('#buy input')).toHaveFocus();
    act(() => trigger(true));
    expect(bar).toHaveAttribute('data-visible', 'false');
  });
});
