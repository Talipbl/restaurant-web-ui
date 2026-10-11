import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { TouchOptionSheet } from '../TouchOptionSheet';

const options = [
  { value: 't1', label: 'Masa 1', description: 'Bahçe', badge: 'Boş', badgeTone: 'success' as const },
  { value: 't2', label: 'Masa 2', badge: 'Dolu', badgeTone: 'warning' as const },
];

describe('TouchOptionSheet', () => {
  it('shows the placeholder until a value is selected', () => {
    render(<TouchOptionSheet title="Masa seçin" options={options} onChange={vi.fn()} placeholder="Masa seçiniz" data-testid="picker" />);

    expect(screen.getByTestId('picker')).toHaveTextContent('Masa seçiniz');
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
  });

  it('opens the options in a sheet and reports the chosen value', () => {
    const onChange = vi.fn();
    render(<TouchOptionSheet title="Masa seçin" options={options} onChange={onChange} data-testid="picker" />);

    fireEvent.click(screen.getByTestId('picker'));
    expect(screen.getByRole('listbox')).toBeInTheDocument();
    expect(screen.getByText('Bahçe')).toBeInTheDocument();

    fireEvent.click(screen.getByTestId('picker-option-t2'));

    expect(onChange).toHaveBeenCalledWith('t2');
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
  });

  it('marks the current value as selected', () => {
    render(<TouchOptionSheet title="Masa seçin" options={options} value="t1" onChange={vi.fn()} data-testid="picker" />);

    expect(screen.getByTestId('picker')).toHaveTextContent('Masa 1');
    fireEvent.click(screen.getByTestId('picker'));
    expect(screen.getByTestId('picker-option-t1')).toHaveAttribute('aria-selected', 'true');
  });

  it('does not open when disabled', () => {
    render(<TouchOptionSheet title="Kanal" options={options} onChange={vi.fn()} disabled data-testid="picker" />);

    fireEvent.click(screen.getByTestId('picker'));

    expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
  });
});
