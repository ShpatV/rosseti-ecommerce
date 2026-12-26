import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { I18nProvider } from '@/components/i18n/I18nProvider';
import { Assistant } from './Assistant';

const reply = (body: unknown, status = 200) =>
  Promise.resolve(new Response(status === 204 ? null : JSON.stringify(body), { status }));

const product = {
  id: '1',
  slug: 'black-suit',
  name: 'Black Suit',
  nameSq: 'Kostum i zi',
  priceCents: 19900,
  imageUrl: '/a.jpg',
  hoverImageUrl: null,
  inStock: true,
  sizes: ['50'],
  colors: ['Black'],
  category: null,
};
const filters = {
  category: 'suits',
  q: null,
  sizes: ['50'],
  colors: ['Black'],
  min: null,
  max: 20000,
  sort: 'newest',
};

function open(
  answers: Record<string, () => Promise<Response>>,
  locale: 'en' | 'sq' = 'en',
  ai = false,
) {
  const fetch = vi.fn((url: string, _init?: RequestInit) =>
    answers[new URL(url).pathname.split('/').pop()!]!(),
  );
  vi.stubGlobal('fetch', fetch);
  render(
    <I18nProvider locale={locale}>
      <Assistant
        suggestions={['How much is delivery?']}
        ai={ai}
        phone="+383 49 000 111"
        instagram="https://www.instagram.com/rosseti.ks/"
      />
    </I18nProvider>,
  );
  return fetch;
}
const type = async (q: string) => userEvent.type(await screen.findByRole('textbox'), `${q}{Enter}`);

describe('Assistant', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('opens on its button, focuses the field, and gives the focus back on Escape', async () => {
    open({});
    await userEvent.click(screen.getByRole('button', { name: 'Ask us' }));
    expect(await screen.findByRole('dialog', { name: 'Questions?' })).toBeInTheDocument();
    expect(screen.getByRole('textbox', { name: 'Your question' })).toHaveFocus();
    await userEvent.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(screen.getByRole('button', { name: 'Ask us' })).toHaveFocus();
  });

  it('answers a suggested question and keeps the conversation when reopened', async () => {
    const fetch = open({
      ask: () =>
        reply({
          kind: 'answer',
          locale: 'en',
          text: 'Delivery is 2,50 €.',
          linkHref: '/pages/delivery',
        }),
    });
    await userEvent.click(screen.getByRole('button', { name: 'Ask us' }));
    await userEvent.click(await screen.findByRole('button', { name: 'How much is delivery?' }));
    expect(await screen.findByText('Delivery is 2,50 €.')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Read more' })).toHaveAttribute(
      'href',
      '/pages/delivery',
    );
    expect(JSON.parse(String(fetch.mock.calls[0]![1]!.body))).toEqual({
      question: 'How much is delivery?',
      locale: 'en',
    });

    await userEvent.click(screen.getByRole('button', { name: 'Close chat' }));
    await userEvent.click(screen.getByRole('button', { name: 'Ask us' }));
    expect(await screen.findByText('Delivery is 2,50 €.')).toBeInTheDocument();
  });

  it('shows products in the page language with a link to all of them', async () => {
    open(
      { ask: () => reply({ kind: 'products', exact: false, items: [product], total: 9, filters }) },
      'sq',
    );
    await userEvent.click(screen.getByRole('button', { name: 'Na pyetni' }));
    await type('kostum i zi 50');
    const link = await screen.findByRole('link', { name: /Kostum i zi/ });
    expect(link).toHaveAttribute('href', '/sq/products/black-suit');
    expect(link).toHaveTextContent('199,00 €');
    expect(screen.getByText(/më të afërtat/)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Shiko të gjitha (9)' })).toHaveAttribute(
      'href',
      '/sq/shop/suits?size=50&color=Black&max=20000&inStock=true',
    );
  });

  it('offers the phone and Instagram when it does not know', async () => {
    open({ ask: () => reply({ kind: 'unknown', suggestions: ['Where is the store?'] }) });
    await userEvent.click(screen.getByRole('button', { name: 'Ask us' }));
    await type('do you have jobs');
    expect(await screen.findByRole('link', { name: 'Call +383 49 000 111' })).toHaveAttribute(
      'href',
      'tel:+38349000111',
    );
    expect(screen.getByRole('link', { name: /instagram/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Where is the store?' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /not what i meant/i })).toBeNull();
  });

  it('reports an answer that missed the point and offers a person instead', async () => {
    const fetch = open({
      ask: () => reply({ kind: 'answer', locale: 'en', text: 'Delivery is free.', linkHref: null }),
      wrong: () => reply(null, 204),
    });
    await userEvent.click(screen.getByRole('button', { name: 'Ask us' }));
    await type('hello there');
    await userEvent.click(await screen.findByRole('button', { name: 'Not what I meant' }));
    expect(screen.getByText(/we will improve this answer/)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /call/i })).toBeInTheDocument();
    expect(fetch.mock.calls[1]![0]).toContain('/v1/assistant/wrong');
  });

  it.each([
    [429, /wait a minute/],
    [500, /did not work/],
  ])('says so in words on a %i', async (status, text) => {
    open({ ask: () => reply({ message: 'x' }, status) });
    await userEvent.click(screen.getByRole('button', { name: 'Ask us' }));
    await type('hi');
    const log = await screen.findByRole('log');
    expect(await within(log).findByText(text)).toBeInTheDocument();
  });

  it('survives a second question where scrolling returns a promise (new Chrome)', async () => {
    const scroll = vi.fn(() => Promise.resolve());
    window.Element.prototype.scrollIntoView = scroll as never;
    open({ ask: () => reply({ kind: 'answer', locale: 'en', text: 'Yes.', linkHref: null }) });
    await userEvent.click(screen.getByRole('button', { name: 'Ask us' }));
    await type('one');
    await screen.findByText('Yes.');
    await type('two');
    expect(await screen.findAllByText('Yes.')).toHaveLength(2);
    expect(scroll).toHaveBeenCalled();
    delete (window.Element.prototype as Partial<Element>).scrollIntoView;
  });

  it('says when Google may read the question', async () => {
    open({}, 'en', true);
    await userEvent.click(screen.getByRole('button', { name: 'Ask us' }));
    expect(await screen.findByText(/Google’s Gemini/)).toBeInTheDocument();
  });

  it('sends nothing for an empty question', async () => {
    const fetch = open({});
    await userEvent.click(screen.getByRole('button', { name: 'Ask us' }));
    await type('   ');
    expect(fetch).not.toHaveBeenCalled();
  });
});
