import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import { describe, it, expect, vi } from 'vitest';
import { Select } from '../Select';

vi.mock('../../../context/AbpContext', () => ({
  useLocalization: () => ({
    l: (_key: string, defaultValue?: string) => defaultValue || '',
  }),
}));

describe('Select Component (Portal Dropdown)', () => {
  const options = [
    { value: '1', label: 'Seçenek 1' },
    { value: '2', label: 'Seçenek 2' },
    { value: '3', label: 'Seçenek 3' },
  ];

  it('renders placeholder when no value is selected', () => {
    render(<Select options={options} placeholder="Kategori Seçiniz" />);
    expect(screen.getByText('Kategori Seçiniz')).toBeInTheDocument();
  });

  it('renders selected option label when value is passed', () => {
    render(<Select value="2" options={options} placeholder="Kategori Seçiniz" />);
    expect(screen.getByText('Seçenek 2')).toBeInTheDocument();
  });

  it('opens portal dropdown on click and triggers onChange when an option is clicked', () => {
    const handleChange = vi.fn();
    render(<Select options={options} placeholder="Seçiniz" onChange={handleChange} />);

    // Click trigger button
    fireEvent.click(screen.getByRole('combobox'));

    // Dropdown portal options should render
    expect(screen.getByText('Seçenek 1')).toBeInTheDocument();
    expect(screen.getByText('Seçenek 2')).toBeInTheDocument();

    // Select second option
    fireEvent.click(screen.getByText('Seçenek 2'));
    expect(handleChange).toHaveBeenCalledWith('2');
  });

  it('clears selection when clear button is clicked if isClearable is true', () => {
    const handleChange = vi.fn();
    render(<Select value="1" options={options} onChange={handleChange} isClearable />);

    const clearBtn = screen.getByTitle('Seçimi Temizle');
    fireEvent.click(clearBtn);

    expect(handleChange).toHaveBeenCalledWith('');
  });
});
