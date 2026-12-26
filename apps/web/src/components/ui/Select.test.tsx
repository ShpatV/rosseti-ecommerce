import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Select } from './Select';

const options = [
  { value: 'a', label: 'First' },
  { value: 'b', label: 'Second' },
  { value: 'c', label: 'Third', disabled: true },
];

describe('Select', () => {
  it('reports the chosen value', async () => {
    const onValueChange = vi.fn();
    render(<Select aria-label="Pick" options={options} value="a" onValueChange={onValueChange} />);
    await userEvent.selectOptions(screen.getByRole('combobox', { name: 'Pick' }), 'Second');
    expect(onValueChange).toHaveBeenCalledWith('b');
  });

  it('works in a plain form with a name and a default', async () => {
    render(
      <form data-testid="form">
        <Select aria-label="Pick" name="pick" options={options} defaultValue="b" />
      </form>,
    );
    const data = () => new FormData(screen.getByTestId<HTMLFormElement>('form')).get('pick');
    expect(data()).toBe('b');
    await userEvent.selectOptions(screen.getByRole('combobox'), 'a');
    expect(data()).toBe('a');
  });

  it('keeps disabled options and a disabled box out of reach', () => {
    render(<Select aria-label="Pick" options={options} defaultValue="a" disabled />);
    expect(screen.getByRole('combobox')).toBeDisabled();
    expect(screen.getByRole('option', { name: 'Third' })).toBeDisabled();
  });

  it('keeps Escape to itself while the list is open', () => {
    const outside = vi.fn();
    document.addEventListener('keydown', outside);
    render(<Select aria-label="Sort" options={[{ value: 'a', label: 'A' }]} />);
    const select = screen.getByRole('combobox');
    const matches = vi.spyOn(select, 'matches').mockReturnValue(true);
    fireEvent.keyDown(select, { key: 'Escape' });
    expect(outside).not.toHaveBeenCalled();
    matches.mockReturnValue(false);
    fireEvent.keyDown(select, { key: 'Escape' });
    expect(outside).toHaveBeenCalledTimes(1);
    document.removeEventListener('keydown', outside);
  });
});
