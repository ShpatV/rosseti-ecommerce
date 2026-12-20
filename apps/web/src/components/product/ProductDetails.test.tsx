import { render, screen } from '@testing-library/react';
import { ProductDetails } from './ProductDetails';

describe('ProductDetails', () => {
  it('folds description, fabric & care, size guide and delivery into sections', () => {
    render(
      <ProductDetails
        description="A sharp navy suit."
        details={'- 100% wool\n- Dry clean only'}
        sizeGuide={'## Jackets\n- 50: chest 100 cm'}
      />,
    );
    const sections = screen.getAllByRole('group');
    expect(sections.map((s) => s.querySelector('summary')!.textContent)).toEqual([
      'Description',
      'Fabric & care',
      'Size guide',
      'Delivery & returns',
    ]);
    expect(sections[0]).toHaveAttribute('open');
    expect(screen.getByText('100% wool')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Open the full size guide' })).toHaveAttribute(
      'href',
      '/pages/size-guide',
    );
    expect(screen.getByRole('link', { name: 'Returns & exchanges' })).toHaveAttribute(
      'href',
      '/pages/returns',
    );
  });

  it('leaves out sections it has nothing for and localizes links', () => {
    render(<ProductDetails description={null} details={null} sizeGuide={null} locale="sq" />);
    const titles = screen.getAllByRole('group').map((s) => s.querySelector('summary')!.textContent);
    expect(titles).toEqual(['Udhëzuesi i masave', 'Dërgesa dhe kthimet']);
    expect(
      screen.getByRole('link', { name: 'Hapni udhëzuesin e plotë të masave' }),
    ).toHaveAttribute('href', '/sq/pages/size-guide');
  });
});
