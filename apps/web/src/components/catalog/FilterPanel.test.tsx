import { render as renderPlain, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { I18nProvider } from '@/components/i18n/I18nProvider';
import { parseCatalogFilters } from '@/lib/filters';
import { ActiveFilters } from './ActiveFilters';
import { CategoryBar } from './CategoryBar';
import { FilterPanel } from './FilterPanel';
import { FilterProvider } from './FilterProvider';

const push = vi.fn();
let search = new URLSearchParams();
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push }),
  usePathname: () => '/shop',
}));

/** With the filters the URL holds, as the page passes them. */
const render = (ui: React.ReactElement, locale: 'en' | 'sq' = 'en') =>
  renderPlain(
    <I18nProvider locale={locale}>
      <FilterProvider filters={parseCatalogFilters(search)}>{ui}</FilterProvider>
    </I18nProvider>,
  );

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
    render(<FilterPanel facets={facets} activeCategory="shirts" />);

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
    render(<ActiveFilters>2 products</ActiveFilters>);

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
    render(<ActiveFilters>2 products</ActiveFilters>);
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
    render(<ActiveFilters>2 products</ActiveFilters>);
    await userEvent.click(screen.getByRole('button', { name: 'Remove filter: €20 – €40' }));
    expect(push).toHaveBeenCalledWith('/shop', { scroll: false });
  });

  it('groups sizes like a size chart', () => {
    render(
      <FilterPanel
        activeCategory="suits"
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
    await userEvent.click(screen.getByRole('button', { name: 'Filters' }));
    const drawer = screen.getByRole('dialog', { name: 'Filters' });
    await userEvent.click(within(drawer).getByRole('button', { name: 'Show 12 products' }));
    expect(screen.getByRole('button', { name: 'Filters' })).toHaveAttribute(
      'aria-expanded',
      'false',
    );
  });

  it('switches off options that would show nothing, but never a chosen one', () => {
    search = new URLSearchParams('size=S');
    const sizes = [
      { value: 'S', count: 0 },
      { value: 'M', count: 0 },
      { value: 'L', count: 3 },
    ];
    render(<FilterPanel facets={{ ...facets, sizes }} />);
    expect(screen.getByRole('checkbox', { name: 'S (0)' })).toBeEnabled();
    expect(screen.getByRole('checkbox', { name: 'M (0)' })).toBeDisabled();
    expect(screen.getByRole('checkbox', { name: 'L (3)' })).toBeEnabled();
  });

  it('folds a long colour list, keeping chosen colours in view', async () => {
    search = new URLSearchParams('color=C9');
    const colors = Array.from({ length: 10 }, (_, i) => ({
      value: `C${i}`,
      count: i === 0 ? 0 : 1,
    }));
    render(<FilterPanel facets={{ ...facets, colors }} />);
    const shown = () => screen.getAllByRole('checkbox', { name: /^C\d/ }).length;
    expect(shown()).toBe(7);
    expect(screen.getByRole('checkbox', { name: /^C9/ })).toBeChecked();
    // Nothing in this colour now: only in the full list.
    expect(screen.queryByRole('checkbox', { name: /^C0/ })).toBeNull();
    await userEvent.click(screen.getByRole('button', { name: 'Show all (10)' }));
    expect(shown()).toBe(10);
  });

  it('names colours in Albanian and keeps the stored name in the URL', async () => {
    search = new URLSearchParams();
    render(<FilterPanel facets={facets} activeCategory="shirts" />, 'sq');
    await userEvent.click(screen.getByRole('checkbox', { name: 'E zezë (4)' }));
    expect(push).toHaveBeenCalledWith('/shop?color=Black', { scroll: false });
  });

  it('marks the chosen price range; pressing it again removes it', async () => {
    search = new URLSearchParams('max=5000');
    render(<FilterPanel facets={{ ...facets, priceCents: { min: 1500, max: 24900 } }} />);
    const under = screen.getByRole('button', { name: 'Under €50' });
    expect(under).toHaveAttribute('aria-pressed', 'true');
    await userEvent.click(under);
    expect(push).toHaveBeenCalledWith('/shop', { scroll: false });
  });

  it('offers a Sale filter only where something is on sale', async () => {
    const { unmount } = render(<FilterPanel facets={{ ...facets, sale: null }} />);
    expect(screen.queryByRole('checkbox', { name: /on sale/i })).toBeNull();
    unmount();
    render(<FilterPanel facets={{ ...facets, sale: 3 }} />);
    await userEvent.click(screen.getByRole('checkbox', { name: 'On sale (3)' }));
    expect(push).toHaveBeenCalledWith('/shop?sale=true', { scroll: false });
  });

  it('shows Sale as a removable chip', async () => {
    search = new URLSearchParams('sale=true&size=S');
    render(<ActiveFilters>2 products</ActiveFilters>);
    await userEvent.click(screen.getByRole('button', { name: 'Remove filter: On sale' }));
    expect(push).toHaveBeenCalledWith('/shop?size=S', { scroll: false });
  });

  it('keeps the search when clearing the filters', async () => {
    search = new URLSearchParams('q=suit&size=S&sort=price-asc');
    render(<ActiveFilters>2 products</ActiveFilters>);
    await userEvent.click(screen.getByRole('button', { name: 'Clear all' }));
    expect(push).toHaveBeenCalledWith('/shop?q=suit&sort=price-asc', { scroll: false });
  });

  describe('category first', () => {
    const categories = [
      { slug: 'suits', name: 'Suits', imageUrl: null, productCount: 6, children: [] },
      {
        slug: 'shirts',
        name: 'Shirts',
        imageUrl: null,
        productCount: 3,
        children: [{ slug: 'linen', name: 'Linen', imageUrl: null, children: [] }],
      },
    ];
    const boxes = () => screen.queryAllByRole('checkbox', { name: /^(S|M|Black|White) \(/ });

    it('asks for a category before offering sizes and colours', () => {
      search = new URLSearchParams();
      render(<FilterPanel facets={facets} categories={categories} />);
      expect(boxes()).toHaveLength(0);
      expect(screen.getByText('Choose a category to filter by size and colour.')).toBeVisible();
      expect(screen.getByLabelText('Maximum price (€)')).toBeInTheDocument();
      expect(screen.getByRole('link', { name: 'Suits (6)' })).toBeInTheDocument();
    });

    it.each([
      ['inside a category', '', 'suits'],
      ['in search results', 'q=suit', undefined],
    ])('offers them %s', (_, qs, activeCategory) => {
      search = new URLSearchParams(qs);
      render(
        <FilterPanel facets={facets} categories={categories} activeCategory={activeCategory} />,
      );
      expect(boxes()).toHaveLength(4);
      expect(screen.queryByText(/choose a category/i)).toBeNull();
    });

    it('keeps a group whose filter is already on, so it can be changed', () => {
      search = new URLSearchParams('size=M');
      render(<FilterPanel facets={facets} categories={categories} />);
      expect(boxes().map((b) => b.getAttribute('value'))).toEqual(['S', 'M']);
    });

    it('phones: a category row, with sub-categories once inside one', () => {
      search = new URLSearchParams('size=M&sort=price-asc');
      render(<CategoryBar categories={categories} activeCategory="linen" />);
      expect(screen.getByRole('link', { name: 'Suits' })).toHaveAttribute(
        'href',
        '/shop/suits?sort=price-asc',
      );
      expect(screen.getByRole('link', { name: 'Shirts' })).toHaveAttribute('data-current');
      expect(screen.getByRole('link', { name: 'Linen' })).toHaveAttribute('aria-current', 'page');
    });
  });
});
