import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { I18nProvider } from '@/components/i18n/I18nProvider';
import { DRAFT_KEY, newDraft } from '@/lib/custom-made';
import { customOptions } from '@/test/custom-options';
import { CustomBuilder } from './CustomBuilder';

const push = vi.fn();
vi.mock('next/navigation', () => ({ useRouter: () => ({ push }) }));

const fetch = vi.fn((_url: string, _init: RequestInit) =>
  Promise.resolve(
    new Response(JSON.stringify({ requestNumber: 'RKM-1001', accessKey: 'key1' }), {
      status: 201,
    }),
  ),
);

const png = (name = 'logo.png') => new File(['x'], name, { type: 'image/png' });
const next = () => userEvent.click(screen.getByRole('button', { name: 'Continue' }));
const heading = (name: string) => screen.findByRole('heading', { level: 2, name });

async function toPersonal() {
  await next();
  await next();
  await next();
  await heading('Make it yours');
}

// jsdom has no modal dialogs.
HTMLDialogElement.prototype.showModal = function () {
  this.open = true;
};
HTMLDialogElement.prototype.close = function () {
  this.open = false;
  this.dispatchEvent(new Event('close'));
};

beforeEach(() => {
  sessionStorage.clear();
  window.history.replaceState(null, '', '/custom');
  push.mockClear();
  fetch.mockClear();
  vi.stubGlobal('fetch', fetch);
});
afterEach(() => vi.unstubAllGlobals());

describe('CustomBuilder', () => {
  it('goes from garment to sent request', async () => {
    const user = userEvent.setup();
    render(<CustomBuilder options={customOptions} />);

    await user.click(screen.getByRole('radio', { name: /Jacket/ }));
    await next();
    expect(await heading('Choose the fabric')).toHaveFocus();
    await user.click(screen.getByRole('radio', { name: /Grey check/ }));
    expect(screen.getByTestId('estimate')).toHaveTextContent('279,00 €');
    await next();
    await user.click(screen.getByRole('radio', { name: /Peak/ }));
    await next();

    await user.type(screen.getByLabelText('Initials (optional)'), 'AK');
    await user.upload(screen.getByLabelText('Add a logo'), png());
    expect(await screen.findByTestId('logo-mark')).toBeInTheDocument();
    expect(screen.getByTestId('estimate')).toHaveTextContent('319,00 €');
    // Not without confirming the rights to the logo.
    await next();
    const rights = screen.getByRole('checkbox', { name: /right to use this logo/ });
    expect(rights).toHaveAccessibleDescription('Confirm that you may use this logo.');
    expect(rights).toHaveFocus();
    await user.click(rights);
    await next();

    await user.click(screen.getByRole('radio', { name: /measure at home/ }));
    await user.type(screen.getByLabelText('Chest'), '101,5');
    await user.type(screen.getByLabelText('Sleeve length'), '20');
    await next();
    expect(screen.getByLabelText('Sleeve length')).toHaveAccessibleDescription(/between 40 and 90/);
    await user.clear(screen.getByLabelText('Sleeve length'));
    await user.type(screen.getByLabelText('Sleeve length'), '64');
    await next();

    await heading('Check and send');
    await user.type(screen.getByLabelText('Full name'), 'Arben Krasniqi');
    await user.type(screen.getByLabelText(/^Phone/), '+383 44 123 456');
    await user.click(screen.getByRole('checkbox', { name: /cannot be returned/ }));
    await user.click(screen.getByRole('button', { name: 'Send to the tailor' }));

    await waitFor(() => expect(push).toHaveBeenCalledWith('/custom/request/key1?new=1'));
    const form = fetch.mock.calls[0]![1].body as FormData;
    expect(JSON.parse(form.get('data') as string)).toMatchObject({
      garment: 'JACKET',
      fabricId: 'grey-check',
      styles: { lapel: 'peak' },
      initials: 'AK',
      logo: { place: 'chest', size: 'small' },
      logoRights: true,
      measureMethod: 'SELF',
      measurements: { values: { chest: 101.5, sleeve: 64 } },
      noReturnsAccepted: true,
    });
    expect((form.get('logo') as File).name).toBe('logo.png');
    expect(sessionStorage.getItem(DRAFT_KEY)).toBeNull();
  });

  it('keeps the design after a reload and says that the logo must be added again', async () => {
    const { unmount } = render(<CustomBuilder options={customOptions} />);
    await toPersonal();
    await userEvent.type(screen.getByLabelText('Initials (optional)'), 'AK');
    await userEvent.upload(screen.getByLabelText('Add a logo'), png());
    await screen.findByTestId('logo-mark');
    unmount();

    render(<CustomBuilder options={customOptions} />);
    await heading('Make it yours');
    expect(screen.getByLabelText('Initials (optional)')).toHaveValue('AK');
    expect(screen.getByText(/Add your logo again/)).toBeInTheDocument();
  });

  it('follows the browser back button one step at a time', async () => {
    render(<CustomBuilder options={customOptions} />);
    await next();
    await heading('Choose the fabric');
    window.history.replaceState(null, '', '/custom');
    fireEvent(window, new PopStateEvent('popstate'));
    expect(await heading('What shall we make?')).toBeInTheDocument();
  });

  it('refuses files that are too large or of another type', async () => {
    render(<CustomBuilder options={customOptions} />);
    await toPersonal();
    const input = screen.getByLabelText('Add a logo');
    fireEvent.change(input, { target: { files: [new File(['x'], 'logo.exe')] } });
    expect(await screen.findByRole('alert')).toHaveTextContent('logo.exe is not a file type');
    const big = png('big.png');
    Object.defineProperty(big, 'size', { value: 11 * 1024 * 1024 });
    fireEvent.change(input, { target: { files: [big] } });
    expect(await screen.findByRole('alert')).toHaveTextContent('big.png is larger than 10 MB');
  });

  it('takes three photos at most', async () => {
    render(<CustomBuilder options={customOptions} />);
    await toPersonal();
    const files = ['a.jpg', 'b.jpg', 'c.heic', 'd.jpg'].map((n) => new File(['x'], n));
    fireEvent.change(screen.getByLabelText('Add photos'), { target: { files } });
    expect(await screen.findByRole('alert')).toHaveTextContent('up to 3 photos');
    const list = screen.getByRole('list', { name: /Inspiration photos/ });
    expect(within(list).getAllByRole('listitem')).toHaveLength(3);
    await userEvent.click(screen.getByRole('button', { name: 'Remove b.jpg' }));
    expect(within(list).getAllByRole('listitem')).toHaveLength(2);
  });

  it('keeps everything when sending fails', async () => {
    fetch.mockImplementationOnce(() => Promise.reject(new TypeError('offline')));
    sessionStorage.setItem(
      DRAFT_KEY,
      JSON.stringify({
        ...newDraft(customOptions),
        name: 'Arben',
        phone: '044 123 456',
        noReturns: true,
        reached: 5,
      }),
    );
    window.history.replaceState(null, '', '/custom?step=review');
    render(<CustomBuilder options={customOptions} />);
    await heading('Check and send');
    await userEvent.click(screen.getByRole('button', { name: 'Send to the tailor' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('No connection');
    expect(screen.getByLabelText('Full name')).toHaveValue('Arben');
    expect(push).not.toHaveBeenCalled();
  });

  it('skips fabric and style for something else, and asks what to make', async () => {
    render(<CustomBuilder options={customOptions} />);
    await userEvent.click(screen.getByRole('radio', { name: /Something else/ }));
    expect(screen.getByTestId('estimate')).toHaveTextContent('Price on request');
    await next();
    await heading('Make it yours');
    await next();
    await next();
    await userEvent.click(screen.getByRole('button', { name: 'Send to the tailor' }));
    expect(screen.getByLabelText('What would you like us to make?')).toHaveFocus();
    expect(fetch).not.toHaveBeenCalled();
  });

  it('starts from a ready look and lets the customer change it', async () => {
    render(<CustomBuilder options={customOptions} />);
    await userEvent.click(screen.getByRole('button', { name: /Business/ }));
    await heading('Choose the fabric');
    expect(screen.getByRole('radio', { name: /Grey check/ })).toBeChecked();
    expect(screen.getByTestId('estimate')).toHaveTextContent('294,00 €');
    await userEvent.click(screen.getByRole('button', { name: 'Logo & initials' }));
    await heading('Make it yours');
    await userEvent.click(screen.getByRole('button', { name: 'Style' }));
    expect(screen.getByRole('radio', { name: /Peak/ })).toBeChecked();
    expect(screen.getAllByText(/Points up to the shoulder/).length).toBeGreaterThan(0);
    await userEvent.click(screen.getByRole('radio', { name: /Notch/ }));
    expect(screen.getByTestId('estimate')).toHaveTextContent('279,00 €');
  });

  it('opens a fabric large and chooses it there', async () => {
    const fabrics = customOptions.fabrics.map((f) =>
      f.id === 'grey-check' ? { ...f, imageUrl: '/media/products/check.webp' } : f,
    );
    render(<CustomBuilder options={{ ...customOptions, fabrics }} />);
    await next();
    await userEvent.click(screen.getByRole('button', { name: 'Look closer: Grey check' }));
    const dialog = screen.getByRole('dialog', { name: 'Grey check' });
    expect(dialog.querySelector('img')).toHaveAttribute('src', expect.stringContaining('check'));
    await userEvent.click(within(dialog).getByRole('button', { name: 'Choose this fabric' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.getByRole('radio', { name: /Grey check/ })).toBeChecked();
  });

  async function atStep(step: string, draft: object) {
    sessionStorage.setItem(
      DRAFT_KEY,
      JSON.stringify({
        ...newDraft(customOptions),
        name: 'Arben',
        phone: '044 123 456',
        noReturns: true,
        reached: 5,
        ...draft,
      }),
    );
    window.history.replaceState(null, '', `/custom?step=${step}`);
  }
  const sentData = () =>
    JSON.parse((fetch.mock.calls[0]![1].body as FormData).get('data') as string);

  it('takes a day for the visit when the shop copies a suit', async () => {
    await atStep('measure', {});
    render(<CustomBuilder options={customOptions} />);
    await userEvent.click(await screen.findByRole('radio', { name: /Copy a suit/ }));
    const days = within(screen.getByRole('group', { name: /When would you like/ }));
    await userEvent.click(days.getAllByRole('radio')[1]!);
    await userEvent.click(screen.getByRole('radio', { name: 'Afternoon' }));
    await next();
    await heading('Check and send');
    expect(screen.getByText(/, afternoon$/)).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Send to the tailor' }));
    await waitFor(() => expect(fetch).toHaveBeenCalled());
    expect(sentData()).toMatchObject({
      measureMethod: 'COPY',
      visit: { on: expect.stringMatching(/^\d{4}-\d\d-\d\d$/), time: 'afternoon' },
    });
  });

  it('takes a team as rows and as a pasted list, and counts the pieces', async () => {
    await atStep('measure', {});
    render(<CustomBuilder options={customOptions} />);
    await userEvent.click(await screen.findByRole('radio', { name: /Company or team/ }));
    await next();
    expect(screen.getByLabelText('Person 1: Name')).toHaveAccessibleDescription(
      'Add at least one person.',
    );
    await userEvent.type(screen.getByLabelText('Person 1: Name'), 'Arta');
    await next();
    expect(screen.getByLabelText('Person 1: Name')).toHaveAccessibleDescription(/a size/);
    await userEvent.type(screen.getByLabelText('Person 1: Size'), 'M');
    fireEvent.change(screen.getByLabelText('Paste a list'), {
      target: { value: 'Ilir\tXL\t2\n\nBesa, S' },
    });
    await userEvent.click(screen.getByRole('button', { name: 'Add these people' }));
    expect(screen.getByText('3 people, 4 pieces')).toBeInTheDocument();
    expect(screen.getByTestId('estimate')).toHaveTextContent('996,00 €');
    await next();
    await heading('Check and send');
    expect(screen.queryByLabelText('How many?')).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Send to the tailor' }));
    await waitFor(() => expect(fetch).toHaveBeenCalled());
    expect(sentData()).toMatchObject({
      measureMethod: 'TEAM',
      quantity: 4,
      people: [
        { name: 'Arta', size: 'M', quantity: 1 },
        { name: 'Ilir', size: 'XL', quantity: 2 },
        { name: 'Besa', size: 'S', quantity: 1 },
      ],
    });
  });

  it('is the first version again when the shop chooses Classic', async () => {
    await atStep('measure', { method: 'TEAM', visitOn: '2030-01-01' });
    const { unmount } = render(
      <CustomBuilder options={{ ...customOptions, builder: 'CLASSIC' }} />,
    );
    expect(await screen.findByRole('radio', { name: /Measure me in the shop/ })).toBeChecked();
    expect(screen.queryByRole('radio', { name: /Copy|Company/ })).not.toBeInTheDocument();
    expect(screen.queryByText('When would you like to come?')).not.toBeInTheDocument();
    unmount();
    sessionStorage.clear();
    window.history.replaceState(null, '', '/custom');
    render(<CustomBuilder options={{ ...customOptions, builder: 'CLASSIC' }} />);
    expect(screen.queryByText('Start from a ready look')).not.toBeInTheDocument();
    await next();
    expect(screen.queryByRole('button', { name: /Look closer/ })).not.toBeInTheDocument();
  });

  it('speaks Albanian', async () => {
    render(
      <I18nProvider locale="sq">
        <CustomBuilder options={customOptions} />
      </I18nProvider>,
    );
    expect(screen.getByRole('radio', { name: /Xhaketë|Sako/ })).toBeInTheDocument();
  });
});
