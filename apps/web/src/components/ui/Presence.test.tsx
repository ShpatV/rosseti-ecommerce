import { act, render, screen } from '@testing-library/react';
import { Collapse, Ease, Presence } from './Presence';
import { playOut } from './motion';

/** jsdom cannot animate: a stand-in whose animations end when the test says so. */
function fakeAnimations() {
  const made: { onfinish?: () => void; cancel: () => void; finished: Promise<void> }[] = [];
  const ends: (() => void)[] = [];
  Element.prototype.animate = vi.fn(() => {
    const a = { cancel: vi.fn(), finished: new Promise<void>((r) => ends.push(r)) };
    made.push(a);
    return a as unknown as Animation;
  });
  return {
    animate: Element.prototype.animate as ReturnType<typeof vi.fn>,
    end: () => act(async () => made.splice(0).forEach((a, i) => (a.onfinish?.(), ends[i]?.()))),
  };
}
const list = (...names: string[]) => (
  <ul>
    <Presence>
      {names.map((n) => (
        <Ease key={n} as="li">
          {n}
        </Ease>
      ))}
    </Presence>
  </ul>
);
const names = () => screen.getAllByRole('listitem', { hidden: true }).map((l) => l.textContent);

describe('Presence', () => {
  afterEach(() => {
    delete (Element.prototype as Partial<Element>).animate;
  });

  it('adds and removes at once where the browser cannot animate', () => {
    const { rerender } = render(<Collapse>{'Saved'}</Collapse>);
    expect(screen.getByText('Saved')).toBeInTheDocument();
    rerender(<Collapse>{undefined}</Collapse>);
    expect(screen.queryByText('Saved')).not.toBeInTheDocument();
  });

  it('does not animate what is there from the start', () => {
    const { animate } = fakeAnimations();
    render(<Collapse>{'Saved'}</Collapse>);
    expect(animate).not.toHaveBeenCalled();
  });

  it('keeps the last words of a message until it has folded away', async () => {
    const { end } = fakeAnimations();
    const { rerender } = render(<Collapse>{'Sold out'}</Collapse>);
    rerender(<Collapse>{undefined}</Collapse>);
    expect(screen.getByText('Sold out')).toHaveAttribute('inert');
    await end();
    expect(screen.queryByText('Sold out')).not.toBeInTheDocument();
  });

  it('keeps a removed list item in its place while it leaves', async () => {
    const { end } = fakeAnimations();
    const { rerender } = render(list('a', 'b', 'c'));
    rerender(list('a', 'c', 'd'));
    expect(names()).toEqual(['a', 'b', 'c', 'd']);
    await end();
    expect(names()).toEqual(['a', 'c', 'd']);
  });

  it('comes back when it is wanted again half way out', async () => {
    const { end } = fakeAnimations();
    const { rerender } = render(<Collapse>{'Few left'}</Collapse>);
    rerender(<Collapse>{undefined}</Collapse>);
    rerender(<Collapse>{'Few left'}</Collapse>);
    await end();
    expect(screen.getByText('Few left')).not.toHaveAttribute('inert');
  });
});

describe('playOut', () => {
  afterEach(() => {
    delete (Element.prototype as Partial<Element>).animate;
  });

  it('closes once, after the way out', async () => {
    const { end } = fakeAnimations();
    const done = vi.fn();
    const el = document.createElement('div');
    playOut([[el, { opacity: 0 }]], done);
    playOut([[el, { opacity: 0 }]], done);
    expect(done).not.toHaveBeenCalled();
    await end();
    expect(done).toHaveBeenCalledTimes(1);
  });
});
