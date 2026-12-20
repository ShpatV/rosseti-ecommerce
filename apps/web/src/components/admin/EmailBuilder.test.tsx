import { act, fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { EmailBuilder } from './EmailBuilder';

const reply = (body: unknown, status = 200) =>
  Promise.resolve(new Response(status === 204 ? null : JSON.stringify(body), { status }));

const tpl = (kind: string, locale: string, over = {}) => ({
  kind,
  locale,
  subject: `${kind} ${locale} subject {order}`,
  body: `${kind} ${locale} body {name}`,
  custom: false,
  placeholders:
    kind === 'LOYALTY_REWARD'
      ? ['name', 'offer', 'code', 'until', 'shop']
      : ['name', 'order', 'total', 'shop'],
  ...over,
});
const KINDS = [
  'ORDER_CONFIRMATION',
  'ORDER_SHIPPED',
  'ORDER_DELIVERED',
  'ORDER_CANCELLED',
  'LOYALTY_REWARD',
];
const overview = {
  look: { design: 'classic', accentColor: '#141414', footerNote: null, disabled: [] },
  templates: KINDS.flatMap((k) => [tpl(k, 'en'), tpl(k, 'sq')]),
};

type Init = RequestInit | undefined;
function server(handlers: Partial<Record<string, (init: Init) => Promise<Response>>> = {}) {
  return vi.fn((url: string, init?: RequestInit) => {
    const path = url.replace(/^https?:\/\/[^/]+/, '');
    const key = `${init?.method ?? 'GET'} ${path}`;
    const h = Object.entries(handlers).find(([k]) => key.startsWith(k))?.[1];
    if (h) return h(init);
    if (key.startsWith('POST /v1/admin/emails/preview'))
      return reply({ subject: 'Preview subject', html: '<p>preview</p>' });
    return reply(overview);
  });
}

describe('EmailBuilder', () => {
  beforeEach(() => vi.useFakeTimers({ shouldAdvanceTime: true }));
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('shows the chosen email in the chosen language with a live preview', async () => {
    const fetchMock = server();
    vi.stubGlobal('fetch', fetchMock);
    render(<EmailBuilder />);

    expect(await screen.findByLabelText('Subject')).toHaveValue(
      'ORDER_CONFIRMATION en subject {order}',
    );
    await userEvent.selectOptions(screen.getByLabelText('Email'), 'ORDER_SHIPPED');
    await userEvent.click(screen.getByRole('tab', { name: 'Shqip' }));
    expect(screen.getByLabelText('Subject')).toHaveValue('ORDER_SHIPPED sq subject {order}');

    await act(() => vi.advanceTimersByTimeAsync(500));
    const preview = fetchMock.mock.calls.filter(([u]) => String(u).endsWith('/preview')).at(-1)!;
    expect(JSON.parse(String(preview[1]!.body))).toEqual(
      expect.objectContaining({
        kind: 'ORDER_SHIPPED',
        locale: 'sq',
        subject: 'ORDER_SHIPPED sq subject {order}',
      }),
    );
    expect(screen.getByTitle('Email preview')).toHaveAttribute('srcdoc', '<p>preview</p>');
  });

  it('saves the wording and inserts placeholders', async () => {
    const fetchMock = server({
      'PUT /v1/admin/emails/templates/ORDER_CONFIRMATION/en': (init) =>
        reply({
          ...JSON.parse(String(init!.body)),
          kind: 'ORDER_CONFIRMATION',
          locale: 'en',
          custom: true,
          placeholders: [],
        }),
    });
    vi.stubGlobal('fetch', fetchMock);
    render(<EmailBuilder />);
    const subject = await screen.findByLabelText('Subject');

    await userEvent.clear(subject);
    await userEvent.type(subject, 'Thanks ');
    fireEvent.focus(subject);
    await userEvent.click(screen.getByRole('button', { name: '{name}' }));
    await userEvent.click(screen.getByRole('button', { name: 'Save email' }));

    const put = fetchMock.mock.calls.find(([, i]) => i?.method === 'PUT')!;
    expect(JSON.parse(String(put[1]!.body))).toEqual({
      subject: 'Thanks {name}',
      body: 'ORDER_CONFIRMATION en body {name}',
    });
    expect(await screen.findByRole('status')).toHaveTextContent('Saved');
    expect(screen.getByRole('button', { name: 'Reset to default' })).toBeEnabled();
  });

  it('shows the API reason when wording is rejected', async () => {
    vi.stubGlobal(
      'fetch',
      server({
        'PUT /v1/admin/emails/templates': () =>
          reply({ code: 'BAD_REQUEST', message: 'Unknown placeholder {secret}. Use {name}.' }, 400),
      }),
    );
    render(<EmailBuilder />);
    await screen.findByLabelText('Subject');
    await userEvent.click(screen.getByRole('button', { name: 'Save email' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Unknown placeholder {secret}');
  });

  it('changes the design and colour, and switches an email off', async () => {
    const fetchMock = server({
      'PUT /v1/admin/emails/look': (init) => reply(JSON.parse(String(init!.body))),
    });
    vi.stubGlobal('fetch', fetchMock);
    render(<EmailBuilder />);
    await screen.findByLabelText('Subject');

    await userEvent.click(screen.getByRole('radio', { name: /Bold/ }));
    const colour = screen.getByLabelText('Accent colour (hex)');
    await userEvent.clear(colour);
    await userEvent.type(colour, '#7a1f2b');
    await userEvent.click(screen.getByLabelText('Send this email'));
    await userEvent.click(screen.getByRole('button', { name: 'Save look' }));

    const put = fetchMock.mock.calls.find(
      ([u, i]) => i?.method === 'PUT' && String(u).endsWith('/look'),
    )!;
    expect(JSON.parse(String(put[1]!.body))).toEqual({
      design: 'bold',
      accentColor: '#7a1f2b',
      footerNote: null,
      disabled: ['ORDER_CONFIRMATION'],
    });
  });

  it('sends a test to the admin', async () => {
    vi.stubGlobal(
      'fetch',
      server({ 'POST /v1/admin/emails/test': () => reply({ to: 'boss@rosseti-ks.com' }, 202) }),
    );
    render(<EmailBuilder />);
    await screen.findByLabelText('Subject');

    await userEvent.click(screen.getByRole('button', { name: 'Send me a test' }));

    expect(await screen.findByRole('status')).toHaveTextContent('Test sent to boss@rosseti-ks.com');
  });

  it('has no on/off switch for loyalty codes, which are only sent on request', async () => {
    vi.stubGlobal('fetch', server());
    render(<EmailBuilder />);
    await screen.findByLabelText('Subject');
    await userEvent.selectOptions(screen.getByLabelText('Email'), 'LOYALTY_REWARD');
    expect(screen.queryByLabelText('Send this email')).not.toBeInTheDocument();
    expect(
      within(screen.getByRole('group', { name: 'Placeholders' })).getByRole('button', {
        name: '{code}',
      }),
    ).toBeInTheDocument();
  });
});
