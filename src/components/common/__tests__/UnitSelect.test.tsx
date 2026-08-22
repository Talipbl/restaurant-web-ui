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

    const selectEl = screen.getByRole('combobox') as HTMLSelectElement;
    expect(selectEl.value).toBe('pcs');

    fireEvent.change(selectEl, { target: { value: 'kg' } });
    expect(handleChange).toHaveBeenCalledWith('kg');
  });

  it('normalizes legacy aliases like "adet" to "pcs"', () => {
    render(<UnitSelect id="test-unit" value="adet" onChange={() => {}} />);

    const selectEl = screen.getByRole('combobox') as HTMLSelectElement;
    expect(selectEl.value).toBe('pcs');
  });

  it('renders custom/legacy value when not in default options', () => {
    render(<UnitSelect value="koli" onChange={() => {}} />);

    const selectEl = screen.getByRole('combobox') as HTMLSelectElement;
    expect(selectEl.value).toBe('koli');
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
    const selectEl = screen.getByRole('combobox');
    expect(selectEl).toHaveAttribute('aria-invalid', 'true');
  });

  it('handles disabled state correctly', () => {
    render(<UnitSelect value="adet" disabled={true} onChange={() => {}} />);

    const selectEl = screen.getByRole('combobox');
    expect(selectEl).toBeDisabled();
  });

  it('supports custom options array', () => {
    const customOpts = [
      { value: 'porsiyon', label: 'Porsiyon' },
      { value: 'yarim', label: 'Yarım Porsiyon' },
    ];
    render(<UnitSelect value="porsiyon" options={customOpts} onChange={() => {}} />);

    expect(screen.getByText('Porsiyon')).toBeInTheDocument();
    expect(screen.getByText('Yarım Porsiyon')).toBeInTheDocument();
  });
});
