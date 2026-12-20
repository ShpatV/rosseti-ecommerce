import { render, screen, within } from '@testing-library/react';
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

  describe('categories', () => {
    const categories = [
      { slug: 'suits', name: 'Suits', imageUrl: null, children: [] },
      {
        slug: 'shirts',
        name: 'Shirts',
        imageUrl: null,
        children: [{ slug: 'linen-shirts', name: 'Linen shirts', imageUrl: null, children: [] }],
      },
    ];

    it('lists every category (with sub-categories) as links, keeping the sort', () => {
      search = new URLSearchParams('size=S&sort=price-asc');
      render(<FilterPanel facets={facets} categories={categories} activeCategory="shirts" />);
      const nav = screen.getByRole('navigation', { name: 'Category' });
      const link = (name: string) => within(nav).getByRole('link', { name });
      expect(link('All products')).toHaveAttribute('href', '/shop?sort=price-asc');
      expect(link('Suits')).toHaveAttribute('href', '/shop/suits?sort=price-asc');
      expect(link('Linen shirts')).toHaveAttribute('href', '/shop/linen-shirts?sort=price-asc');
      expect(link('Shirts')).toHaveAttribute('aria-current', 'page');
      expect(link('Suits')).not.toHaveAttribute('aria-current');
    });

    it('marks All products current on the main shop page', () => {
      render(<FilterPanel facets={facets} categories={categories} />);
      const nav = screen.getByRole('navigation', { name: 'Category' });
      expect(within(nav).getByRole('link', { name: 'All products' })).toHaveAttribute(
        'aria-current',
        'page',
      );
    });
  });

  it('shows the chosen filters as removable chips', async () => {
    search = new URLSearchParams('size=S&color=Black');
    render(<FilterPanel facets={facets} />);
    await userEvent.click(screen.getByRole('button', { name: 'Remove filter: Black' }));
    expect(push).toHaveBeenCalledWith('/shop?size=S', { scroll: false });
  });

  it('groups filters in sections that show how many are chosen', () => {
    search = new URLSearchParams('color=Black&color=White');
    render(<FilterPanel facets={facets} />);
    const colour = screen
      .getAllByRole('group', { name: /color/i })
      .find((g) => g.tagName === 'DETAILS')!;
    expect(colour.querySelector('summary')).toHaveTextContent(/Color\s*2/);
  });
});

describe('FilterPanel: price, size groups and the mobile drawer', () => {
  beforeEach(() => {
    push.mockReset();
    search = new URLSearchParams();
  });

  it('filters by a price range typed in euros', async () => {
    render(<FilterPanel facets={facets} />);
    const min = screen.getByLabelText('Minimum price (€)');
    const max = screen.getByLabelText('Maximum price (€)');
    await userEvent.clear(min);
    await userEvent.type(min, '20');
    await userEvent.clear(max);
    await userEvent.type(max, '40');
    await userEvent.click(screen.getByRole('button', { name: 'Apply' }));
    expect(push).toHaveBeenCalledWith('/shop?min=2000&max=4000', { scroll: false });
  });

  it('applies the price shown in the box even if it was typed before the page was interactive', async () => {
    render(<FilterPanel facets={facets} />);
    const max = screen.getByLabelText<HTMLInputElement>('Maximum price (€)');
    // Text that reached the DOM without a React change event (typed before hydration).
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(max, '100');
    await userEvent.click(screen.getByRole('button', { name: 'Apply' }));
    expect(push).toHaveBeenCalledWith('/shop?max=10000', { scroll: false });
  });

  it('does not navigate (or start the loading bar) when the filters would not change', async () => {
    render(<FilterPanel facets={facets} />);
    await userEvent.click(screen.getByRole('button', { name: 'Apply' }));
    expect(push).not.toHaveBeenCalled();
    expect(document.documentElement).not.toHaveAttribute('data-navigating');
  });

  it('shows the price as a removable chip', async () => {
    search = new URLSearchParams('min=2000&max=4000');
    render(<FilterPanel facets={facets} />);
    await userEvent.click(screen.getByRole('button', { name: 'Remove filter: €20 – €40' }));
    expect(push).toHaveBeenCalledWith('/shop', { scroll: false });
  });

  it('groups sizes like a size chart', () => {
    render(
      <FilterPanel
        facets={{
          ...facets,
          sizes: [
            { value: '50', count: 1 },
            { value: 'M', count: 1 },
            { value: '48', count: 1 },
          ],
        }}
      />,
    );
    expect(screen.getByRole('group', { name: 'Letter sizes' })).toBeInTheDocument();
    const eu = screen.getByRole('group', { name: 'EU sizes' });
    expect(
      within(eu)
        .getAllByRole('checkbox')
        .map((c) => c.getAttribute('value')),
    ).toEqual(['48', '50']);
  });

  it('opens as a drawer on phones with a button that shows the result count', async () => {
    render(<FilterPanel facets={facets} total={12} />);
    await userEvent.click(screen.getByRole('button', { name: /filter & sort/i }));
    const drawer = screen.getByRole('dialog', { name: /filter & sort/i });
    await userEvent.click(within(drawer).getByRole('button', { name: 'Show 12 products' }));
    expect(screen.getByRole('button', { name: /filter & sort/i })).toHaveAttribute(
      'aria-expanded',
      'false',
    );
  });
});
