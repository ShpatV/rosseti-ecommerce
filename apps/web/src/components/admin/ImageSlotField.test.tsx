import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { IMAGE_SLOTS } from '@/lib/image-slots';
import { ImageSlotField } from './ImageSlotField';

const upload = vi.fn();
vi.mock('@/lib/admin-api', () => ({ uploadProductImage: (f: File) => upload(f) }));

describe('ImageSlotField', () => {
  beforeEach(() => upload.mockReset());

  it('tells staff what size and shape to upload', () => {
    render(<ImageSlotField slot={IMAGE_SLOTS.heroDesktop} value={null} onChange={vi.fn()} />);
    expect(screen.getByText(/2400×1200 px \(2:1\)/)).toBeInTheDocument();
    expect(screen.getByText(/keep the subject centre or right/i)).toBeInTheDocument();
  });

  it('uploads a photo and warns when it is too small', async () => {
    upload.mockResolvedValue({ url: '/media/products/a.webp', width: 1000, height: 500 });
    const onChange = vi.fn();
    render(<ImageSlotField slot={IMAGE_SLOTS.heroDesktop} value={null} onChange={onChange} />);
    await userEvent.upload(
      screen.getByLabelText(/upload hero, desktop/i),
      new File(['x'], 'eid.jpg', { type: 'image/jpeg' }),
    );
    expect(onChange).toHaveBeenCalledWith('/media/products/a.webp');
    expect(await screen.findByRole('status')).toHaveTextContent(/use at least 1800×900/i);
  });

  it('shows desktop and phone crops and moves the focus point with the keyboard', async () => {
    const onFocus = vi.fn();
    render(
      <ImageSlotField
        slot={IMAGE_SLOTS.promo}
        value="/media/products/a.webp"
        onChange={vi.fn()}
        focus={{ x: 50, y: 50 }}
        onFocusChange={onFocus}
      />,
    );
    expect(screen.getByRole('img', { name: /desktop crop/i })).toBeInTheDocument();
    expect(screen.getByRole('img', { name: /phone crop/i })).toBeInTheDocument();
    const picker = screen.getByRole('slider', { name: /focus point/i });
    fireEvent.keyDown(picker, { key: 'ArrowLeft' });
    expect(onFocus).toHaveBeenLastCalledWith({ x: 45, y: 50 });
    fireEvent.keyDown(picker, { key: 'ArrowDown' });
    expect(onFocus).toHaveBeenLastCalledWith({ x: 50, y: 55 });
  });
});
