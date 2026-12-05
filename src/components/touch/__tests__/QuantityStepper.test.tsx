import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import QuantityStepper from '../QuantityStepper';

describe('QuantityStepper Component', () => {
  it('renders current numeric value', () => {
    render(<QuantityStepper value={3} onChange={vi.fn()} />);

    expect(screen.getByTestId('quantity-stepper-value')).toHaveTextContent('3');
  });

  it('increments value on plus button click', () => {
    const handleChange = vi.fn();
    render(<QuantityStepper value={2} onChange={handleChange} />);

    fireEvent.click(screen.getByTestId('quantity-stepper-increase'));
    expect(handleChange).toHaveBeenCalledWith(3);
  });

  it('decrements value on minus button click', () => {
    const handleChange = vi.fn();
    render(<QuantityStepper value={4} onChange={handleChange} min={1} />);

    fireEvent.click(screen.getByTestId('quantity-stepper-decrease'));
    expect(handleChange).toHaveBeenCalledWith(3);
  });

  it('disables decrease button when value reaches min', () => {
    const handleChange = vi.fn();
    render(<QuantityStepper value={1} onChange={handleChange} min={1} />);

    const decreaseBtn = screen.getByTestId('quantity-stepper-decrease');
    expect(decreaseBtn).toBeDisabled();
    fireEvent.click(decreaseBtn);
    expect(handleChange).not.toHaveBeenCalled();
  });

  it('disables increase button when value reaches max', () => {
    const handleChange = vi.fn();
    render(<QuantityStepper value={10} onChange={handleChange} max={10} />);

    const increaseBtn = screen.getByTestId('quantity-stepper-increase');
    expect(increaseBtn).toBeDisabled();
    fireEvent.click(increaseBtn);
    expect(handleChange).not.toHaveBeenCalled();
  });

  it('disables both buttons when disabled prop is true', () => {
    const handleChange = vi.fn();
    render(<QuantityStepper value={5} onChange={handleChange} disabled />);

    expect(screen.getByTestId('quantity-stepper-decrease')).toBeDisabled();
    expect(screen.getByTestId('quantity-stepper-increase')).toBeDisabled();
  });
});
