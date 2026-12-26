import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { adminQueryClient } from '@/lib/admin-query';
import { Chatbot } from './Chatbot';
import { Toaster } from './Toaster';

let role = 'ADMIN';
vi.mock('./AdminShell', () => ({ useStaff: () => ({ role }) }));

const answer = {
  id: 'a1',
  questionEn: 'How much is delivery?',
  questionSq: 'Sa kushton dërgesa?',
  wordingsEn: ['shipping cost'],
  wordingsSq: ['sa eshte posta'],
  answerEn: 'Delivery is {deliveryFee}.',
  answerSq: 'Dërgesa kushton {deliveryFee}.',
  linkHref: '/pages/delivery',
  suggested: true,
  published: true,
  version: 3,
  sortOrder: 0,
  createdAt: '2026-12-26T10:00:00.000Z',
  updatedAt: '2026-12-26T10:00:00.000Z',
};
const settings = { enabled: false, aiEnabled: false, aiPerVisitorDay: 10, aiPerMonth: 500 };
const miss = {
  id: 'm1',
  question: 'a keni parking',
  locale: 'sq',
  count: 4,
  lastAt: '2026-12-26T10:00:00.000Z',
};

/** Answers GETs from `data`, and everything else with `saved`. */
function setup(
  data: { answers?: unknown[]; misses?: unknown[]; settings?: unknown; ai?: unknown },
  saved: { body?: unknown; status?: number } = {},
) {
  const all = {
    answers: [answer],
    misses: [],
    settings,
    ai: { hasKey: true, usedThisMonth: 37 },
    ...data,
  };
  const fetch = vi.fn((url: string, init?: RequestInit) => {
    const name = new URL(url).pathname.split('/').pop() as keyof typeof all;
    const get = !init?.method || init.method === 'GET';
    const status = get ? 200 : (saved.status ?? 200);
    return Promise.resolve(
      new Response(status === 204 ? null : JSON.stringify(get ? all[name] : (saved.body ?? {})), {
        status,
      }),
    );
  });
  vi.stubGlobal('fetch', fetch);
  render(
    <>
      <Chatbot />
      <Toaster />
    </>,
  );
  /** The one save that was sent. */
  return () => {
    const [url, init] = fetch.mock.calls.find(([, i]) => i?.method && i.method !== 'GET')!;
    return {
      path: new URL(url).pathname,
      method: init!.method,
      body: init!.body ? JSON.parse(String(init!.body)) : undefined,
    };
  };
}

describe('Chatbot', () => {
  it('loads a CSV that Excel saved, and says what came of it', async () => {
    const sent = setup(
      {},
      {
        body: {
          added: 2,
          known: 1,
          unanswered: 0,
          invalid: 0,
          full: 0,
          missingAnswers: ['Parking'],
        },
      },
    );
    // "dërgesa" in Excel's own alphabet, which is not valid UTF-8.
    const bytes = new Uint8Array(
      [...'answer;language;question\nx;sq;d'].map((c) => c.charCodeAt(0)),
    );
    const file = new File([bytes, new Uint8Array([0xeb]), 'rgesa'], 'chat.csv', {
      type: 'text/csv',
    });
    await userEvent.upload(await screen.findByLabelText('Questions CSV'), file);
    expect(await screen.findByText(/learned 2 questions/)).toHaveTextContent('knew 1 question.');
    expect(screen.getByText(/no saved answer called: Parking/)).toBeInTheDocument();
    expect(sent()).toMatchObject({
      path: '/v1/admin/assistant/questions/import',
      body: { csv: 'answer;language;question\nx;sq;dërgesa' },
    });
  });

  beforeEach(() => {
    role = 'ADMIN';
    adminQueryClient().clear();
  });
  afterEach(() => vi.unstubAllGlobals());

  it('lets an admin switch the chat on', async () => {
    const saved = setup({}, { body: { ...settings, enabled: true } });
    const toggle = await screen.findByRole('switch', { name: /show the chat/i });
    await waitFor(() => expect(toggle).toBeEnabled());
    await userEvent.click(toggle);
    expect(await screen.findByText(/the chat is on/i)).toBeInTheDocument();
    expect(saved()).toMatchObject({
      path: '/v1/admin/assistant/settings',
      body: { ...settings, enabled: true },
    });
  });

  it('does not let other staff, or a chat without answers, be switched on', async () => {
    role = 'STAFF';
    setup({});
    expect(await screen.findByText(/only an admin/i)).toBeInTheDocument();
    expect(screen.getByRole('switch')).toBeDisabled();
  });

  it('offers the ready set while there are no answers', async () => {
    const saved = setup({ answers: [] }, { body: { count: 31 }, status: 201 });
    expect(await screen.findByText(/add at least one answer first/i)).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Add the first answers' }));
    expect(await screen.findByText(/31 answers added/)).toBeInTheDocument();
    expect(saved().path).toBe('/v1/admin/assistant/starters');
  });

  it('edits an answer, one wording per line, with the version it opened', async () => {
    const saved = setup({}, { body: answer });
    await userEvent.click(await screen.findByRole('button', { name: 'How much is delivery?' }));
    await userEvent.type(
      screen.getByLabelText(/other ways to ask it \(albanian\)/i),
      '{Enter}sa kushton posta{Enter}{Enter}',
    );
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(await screen.findByText(/saved\. the chat uses it/i)).toBeInTheDocument();
    expect(saved()).toEqual({
      path: '/v1/admin/assistant/answers/a1',
      method: 'PUT',
      body: {
        questionEn: answer.questionEn,
        questionSq: answer.questionSq,
        wordingsEn: ['shipping cost'],
        wordingsSq: ['sa eshte posta', 'sa kushton posta'],
        answerEn: answer.answerEn,
        answerSq: answer.answerSq,
        linkHref: '/pages/delivery',
        suggested: true,
        published: true,
        version: 3,
      },
    });
  });

  it('keeps the text on screen when someone else saved first', async () => {
    setup({}, { body: { code: 'STALE_EDIT', message: 'x' }, status: 409 });
    await userEvent.click(await screen.findByRole('button', { name: 'How much is delivery?' }));
    const field = screen.getByLabelText('Answer (English)');
    await userEvent.type(field, ' Mine.');
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(/someone else changed/i);
    expect(field).toHaveValue('Delivery is {deliveryFee}. Mine.');
  });

  it('writes a new answer for a missed question, filled in on its language', async () => {
    const saved = setup({ misses: [miss] }, { body: answer, status: 201 });
    await userEvent.click(
      await screen.findByRole('button', { name: /write an answer for “a keni parking”/i }),
    );
    expect(screen.getByLabelText('Question (Albanian)')).toHaveValue('a keni parking');
    await userEvent.type(screen.getByLabelText('Question (English)'), 'Parking?');
    await userEvent.type(screen.getByLabelText('Answer (Albanian)'), 'Po.');
    await userEvent.type(screen.getByLabelText('Answer (English)'), 'Yes.');
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    await screen.findByText(/saved\. the chat uses it/i);
    expect(saved().body).toMatchObject({ missId: 'm1', questionSq: 'a keni parking' });
  });

  it('teaches a missed question to a saved answer', async () => {
    const saved = setup({ misses: [miss] }, { status: 204 });
    const row = await screen.findByRole('row', { name: /a keni parking/ });
    expect(within(row).getByText('4×')).toBeInTheDocument();
    await userEvent.selectOptions(within(row).getByRole('combobox'), 'a1');
    expect(await screen.findByText(/learned/i)).toBeInTheDocument();
    expect(saved()).toEqual({
      path: '/v1/admin/assistant/misses/m1/teach',
      method: 'POST',
      body: { answerId: 'a1', locale: 'sq' },
    });
  });

  it('switches Gemini on with its limits, and shows how much is used', async () => {
    const saved = setup({}, { body: { ...settings, aiEnabled: true, aiPerMonth: 200 } });
    expect(await screen.findByText(/37 of 500 questions/i)).toBeInTheDocument();
    await userEvent.click(screen.getByRole('checkbox', { name: /let gemini read/i }));
    const month = screen.getByLabelText(/questions a month/i);
    await userEvent.clear(month);
    await userEvent.type(month, '200');
    await userEvent.click(screen.getByRole('button', { name: 'Save Gemini settings' }));
    expect(await screen.findByText('Saved.')).toBeInTheDocument();
    expect(saved()).toMatchObject({
      path: '/v1/admin/assistant/settings',
      body: { ...settings, aiEnabled: true, aiPerMonth: 200 },
    });
  });

  it('says what is missing while there is no Google key', async () => {
    setup({ ai: { hasKey: false, usedThisMonth: 0 } });
    expect(await screen.findByText(/no google key/i)).toBeInTheDocument();
    expect(screen.getByRole('checkbox', { name: /let gemini read/i })).toBeDisabled();
  });

  it('tries a question like a shopper', async () => {
    setup(
      {},
      {
        body: {
          reply: { kind: 'answer', locale: 'sq', text: 'Dërgesa është falas.' },
          ai: 'understood',
        },
      },
    );
    await userEvent.type(await screen.findByLabelText(/ask like a shopper/i), 'sa kushton posta');
    await userEvent.click(screen.getByRole('button', { name: 'Ask' }));
    expect(await screen.findByText('Dërgesa është falas.')).toBeInTheDocument();
    expect(screen.getByText(/gemini worked out/i)).toBeInTheDocument();
  });
});
