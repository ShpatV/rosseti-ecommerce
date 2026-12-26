import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ApiError } from '@/lib/api';
import { HomeBuilder } from './HomeBuilder';

const getHome = vi.fn();
const saveHome = vi.fn();
vi.mock('@/lib/admin-api', () => ({
  adminApi: { getHome: () => getHome(), saveHome: (v: number, s: unknown) => saveHome(v, s) },
}));

const layout = {
  version: 3,
  sections: [
    'HERO',
    'CATEGORY_RIBBON',
    'SERVICES',
    'NEW_IN',
    'CATEGORY_TILES',
    'FEATURED',
    'PROMO',
  ].map((key) => ({ key, enabled: true, titleEn: null, titleSq: null })),
};

describe('HomeBuilder', () => {
  beforeEach(() => {
    getHome.mockReset().mockResolvedValue(layout);
    saveHome.mockReset().mockImplementation(async (v, sections) => ({ version: v + 1, sections }));
  });

  it('reorders, hides and retitles sections, then saves with the loaded version', async () => {
    render(<HomeBuilder />);
    const promo = await screen.findByRole('listitem', { name: /store and campaign block/i });
    await userEvent.click(within(promo).getByRole('button', { name: /^move .* up$/i }));

    const ribbon = screen.getByRole('listitem', { name: /category ribbon/i });
    await userEvent.click(within(ribbon).getByRole('switch', { name: /show on homepage/i }));

    const newIn = screen.getByRole('listitem', { name: /new in/i });
    await userEvent.type(within(newIn).getByLabelText(/heading \(english\)/i), 'Bajram edit');
    await userEvent.type(within(newIn).getByLabelText(/heading \(albanian\)/i), 'Për Bajram');

    await userEvent.click(screen.getByRole('button', { name: /save homepage/i }));
    const [version, sections] = saveHome.mock.calls[0]!;
    expect(version).toBe(3);
    expect(sections.map((s: { key: string }) => s.key)).toEqual([
      'HERO',
      'CATEGORY_RIBBON',
      'SERVICES',
      'NEW_IN',
      'CATEGORY_TILES',
      'PROMO',
      'FEATURED',
    ]);
    expect(sections[1]).toMatchObject({ key: 'CATEGORY_RIBBON', enabled: false });
    expect(sections[3]).toMatchObject({ titleEn: 'Bajram edit', titleSq: 'Për Bajram' });
    expect(await screen.findByText(/homepage saved/i)).toBeInTheDocument();
  });

  it('reloads and explains when someone else saved first', async () => {
    saveHome.mockRejectedValue(new ApiError(409, 'STALE_EDIT', 'stale'));
    render(<HomeBuilder />);
    await userEvent.click(await screen.findByRole('button', { name: /save homepage/i }));
    expect(await screen.findByRole('alert')).toHaveTextContent(/someone else saved/i);
    expect(getHome).toHaveBeenCalledTimes(2);
  });
});
