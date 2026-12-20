import { render, screen } from '@testing-library/react';
import { InfoText } from './InfoText';

describe('InfoText', () => {
  it('turns "## " lines into headings, "- " lines into lists and the rest into paragraphs', () => {
    render(<InfoText text={'Intro line\n\n## Kosovo\n- One\n- Two\n\nLast words.'} />);
    expect(screen.getByRole('heading', { level: 2, name: 'Kosovo' })).toBeInTheDocument();
    expect(screen.getAllByRole('listitem').map((li) => li.textContent)).toEqual(['One', 'Two']);
    expect(screen.getByText('Intro line')).toBeInTheDocument();
    expect(screen.getByText('Last words.')).toBeInTheDocument();
  });

  it('shows markup as text, never as HTML', () => {
    const { container } = render(<InfoText text={'<img src=x onerror=alert(1)>'} />);
    expect(container.querySelector('img')).toBeNull();
    expect(container.textContent).toContain('<img');
  });
});
