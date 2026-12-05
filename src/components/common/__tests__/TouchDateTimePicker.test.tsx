import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import { describe, it, expect, vi } from 'vitest';
import TouchDateTimePicker, { TouchDatePicker, TouchTimePicker } from '../TouchDateTimePicker';

describe('TouchDateTimePicker Component', () => {
  it('renders label and formatted display string for date mode', () => {
    render(
      <TouchDateTimePicker
        label="Teslimat Tarihi"
        value="2026-08-24"
        mode="date"
      />
    );

    expect(screen.getByText('Teslimat Tarihi')).toBeInTheDocument();
    expect(screen.getByText('24 Ağustos 2026')).toBeInTheDocument();
  });

  it('renders formatted time for time mode', () => {
    render(
      <TouchDateTimePicker
        label="Servis Saati"
        value="14:30"
        mode="time"
      />
    );

    expect(screen.getByText('Servis Saati')).toBeInTheDocument();
    expect(screen.getByText('14:30')).toBeInTheDocument();
  });

  it('renders placeholder when value is empty', () => {
    render(
      <TouchDateTimePicker
        placeholder="Tarih seçin..."
        mode="datetime"
      />
    );

    expect(screen.getByText('Tarih seçin...')).toBeInTheDocument();
  });

  it('opens popover on trigger click and shows picker UI', () => {
    render(
      <TouchDateTimePicker
        label="Başlangıç"
        value="2026-08-24T10:00"
        mode="datetime"
      />
    );

    const trigger = screen.getByRole('button', { name: 'Başlangıç' });
    fireEvent.click(trigger);

    expect(screen.getByRole('button', { name: /Tarih/i })).toBeInTheDocument();
    expect(screen.getByText('Ağustos 2026')).toBeInTheDocument();
  });

  it('changes day selection and calls onChange upon selecting a date', () => {
    const handleChange = vi.fn();
    render(
      <TouchDateTimePicker
        label="Tarih Seç"
        value="2026-08-24"
        mode="date"
        onChange={handleChange}
      />
    );

    const trigger = screen.getByRole('button', { name: 'Tarih Seç' });
    fireEvent.click(trigger);

    // Select 25th day of month
    const dayButton = screen.getByRole('button', { name: '25' });
    fireEvent.click(dayButton);

    // Click Tamam button
    const confirmBtn = screen.getByRole('button', { name: 'Tamam' });
    fireEvent.click(confirmBtn);

    expect(handleChange).toHaveBeenCalledWith('2026-08-25');
  });

  it('switches tabs between Tarih and Saat in datetime mode', () => {
    render(
      <TouchDateTimePicker
        label="Etkinlik Zamanı"
        value="2026-08-24T14:30"
        mode="datetime"
      />
    );

    const trigger = screen.getByRole('button', { name: 'Etkinlik Zamanı' });
    fireEvent.click(trigger);

    // Initially on Tarih tab
    expect(screen.getByText('Ağustos 2026')).toBeInTheDocument();

    // Click Saat tab
    const timeTab = screen.getByRole('button', { name: /Saat/i });
    fireEvent.click(timeTab);

    // Saat & dakikast eklentileri görünür olmalı
    expect(screen.getByText(/dakika/i)).toBeInTheDocument();
    expect(screen.getAllByText('14').length).toBeGreaterThan(0);
    expect(screen.getAllByText('30').length).toBeGreaterThan(0);
  });

  it('clears value when clear button is clicked', () => {
    const handleChange = vi.fn();
    render(
      <TouchDateTimePicker
        value="2026-08-24"
        mode="date"
        clearable={true}
        onChange={handleChange}
      />
    );

    const clearButton = screen.getByTitle('Temizle');
    fireEvent.click(clearButton);

    expect(handleChange).toHaveBeenCalledWith('');
  });

  it('supports standalone modal mode in time mode with onConfirm', () => {
    const handleConfirm = vi.fn();
    const handleClose = vi.fn();

    render(
      <TouchDateTimePicker
        isOpen={true}
        value="14:30"
        mode="time"
        title="Dokunmatik Saat Seç"
        onConfirm={handleConfirm}
        onClose={handleClose}
      />
    );

    expect(screen.getByText('Dokunmatik Saat Seç')).toBeInTheDocument();

    const confirmBtn = screen.getByRole('button', { name: /Tamam/i });
    fireEvent.click(confirmBtn);

    expect(handleConfirm).toHaveBeenCalledWith('14:30');
  });

  it('TouchDatePicker wrapper renders correctly with date mode', () => {
    render(<TouchDatePicker label="Başlangıç Tarihi" value="2026-08-24" />);
    expect(screen.getByText('Başlangıç Tarihi')).toBeInTheDocument();
    expect(screen.getByText('24 Ağustos 2026')).toBeInTheDocument();
  });

  it('TouchTimePicker wrapper renders correctly with time mode', () => {
    render(<TouchTimePicker label="Başlangıç Saati" value="09:15" />);
    expect(screen.getByText('Başlangıç Saati')).toBeInTheDocument();
    expect(screen.getByText('09:15')).toBeInTheDocument();
  });
});
