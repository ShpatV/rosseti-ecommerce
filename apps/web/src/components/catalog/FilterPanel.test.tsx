import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { FilterPanel } from './FilterPanel';

const push = vi.fn();
let search = new URLSearchParams();
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push }),
  usePathname: () => '/shop',
  useSearchParams: () => search,
}));

const facets = {
  sizes: [
    { value: 'S', count: 2 },
    { value: 'M', count: 5 },
  ],
  colors: [
    { value: 'Black', count: 4 },
    { value: 'White', count: 1 },
  ],
  priceCents: { min: 1500, max: 4900 },
};

describe('FilterPanel', () => {
  beforeEach(() => {
    push.mockReset();
    search = new URLSearchParams('size=S&page=2');
  });

  it('shows each facet with its product count', () => {
    render(<FilterPanel facets={facets} />);

    expect(screen.getByRole('checkbox', { name: /^M\s*\(5\)/ })).not.toBeChecked();
    expect(screen.getByRole('checkbox', { name: /^S\s*\(2\)/ })).toBeChecked();
    expect(screen.getByRole('checkbox', { name: /^Black\s*\(4\)/ })).toBeInTheDocument();
  });

  it('updates the URL when a size is toggled, resetting to page 1', async () => {
    render(<FilterPanel facets={facets} />);

    await userEvent.click(screen.getByRole('checkbox', { name: /^M\s*\(5\)/ }));

    expect(push).toHaveBeenCalledWith('/shop?size=S&size=M', { scroll: false });
  });

  it('changes sort order', async () => {
    render(<FilterPanel facets={facets} />);

    await userEvent.selectOptions(screen.getByLabelText(/sort/i), 'price-asc');

    expect(push).toHaveBeenCalledWith('/shop?size=S&sort=price-asc', { scroll: false });
  });

  it('clears all filters', async () => {
    render(<FilterPanel facets={facets} />);

    await userEvent.click(screen.getByRole('button', { name: /clear all/i }));

    expect(push).toHaveBeenCalledWith('/shop', { scroll: false });
  });
});
