import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import { describe, it, expect, vi } from 'vitest';
import { UnitSelect } from '../UnitSelect';

vi.mock('../../../context/AbpContext', () => ({
  useLocalization: () => ({
    l: (key: string, def?: string) => def || key,
  }),
  useAbp: () => ({ config: {}, isGranted: () => true }),
  usePermission: () => ({ isGranted: () => true }),
}));

describe('UnitSelect Component', () => {
  it('renders with standard unit options and handles selection change', () => {
    const handleChange = vi.fn();
    render(<UnitSelect id="test-unit" value="pcs" onChange={handleChange} />);

    expect(screen.getByText('Adet')).toBeInTheDocument();

    const trigger = screen.getByRole('combobox');
    fireEvent.click(trigger);

    fireEvent.click(screen.getByText('Kilogram'));
    expect(handleChange).toHaveBeenCalledWith('kg');
  });

  it('normalizes legacy aliases like "adet" to "pcs"', () => {
    render(<UnitSelect id="test-unit" value="adet" onChange={() => {}} />);
    expect(screen.getByText('Adet')).toBeInTheDocument();
  });

  it('renders custom/legacy value when not in default options', () => {
    render(<UnitSelect value="koli" onChange={() => {}} />);
    expect(screen.getByText('koli (Özel)')).toBeInTheDocument();
  });

  it('displays error message when error string is passed', () => {
    render(
      <UnitSelect
        value="adet"
        onChange={() => {}}
        error="Lütfen geçerli bir birim seçiniz."
      />
    );

    expect(screen.getByText('Lütfen geçerli bir birim seçiniz.')).toBeInTheDocument();
  });

  it('handles disabled state correctly', () => {
    render(<UnitSelect value="adet" disabled={true} onChange={() => {}} />);

    const trigger = screen.getByRole('combobox');
    expect(trigger).toHaveAttribute('aria-disabled', 'true');
  });

  it('supports custom options array', () => {
    const customOpts = [
      { value: 'custom_porsiyon', label: 'Porsiyon' },
      { value: 'yarim', label: 'Yarım Porsiyon' },
    ];
    render(<UnitSelect value="custom_porsiyon" options={customOpts} onChange={() => {}} />);

    expect(screen.getByText('Porsiyon')).toBeInTheDocument();
  });
});
