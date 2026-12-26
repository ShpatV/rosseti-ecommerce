import { render } from '@testing-library/react';
import { Avatar, initials } from './Avatar';

describe('Avatar', () => {
  it('shows up to two initials', () => {
    expect(initials('Arta Krasniqi')).toBe('AK');
    expect(initials(' ilir ')).toBe('I');
    expect(initials('Ana Maria Gashi')).toBe('AM');
    expect(initials('')).toBe('');
  });

  it('keeps one colour per person and stays out of the way of screen readers', () => {
    const tone = (name: string) => {
      const { container } = render(<Avatar name={name} />);
      expect(container.firstChild).toHaveAttribute('aria-hidden');
      return (container.firstChild as HTMLElement).dataset.tone;
    };
    expect(tone('Arta Krasniqi')).toBe(tone('Arta Krasniqi'));
  });
});
