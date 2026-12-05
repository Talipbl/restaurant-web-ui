import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { Send, DollarSign } from 'lucide-react';
import TouchButton from '../TouchButton';

describe('TouchButton Component', () => {
  it('renders primary variant and lg size for payment actions', () => {
    render(
      <TouchButton variant="primary" size="lg" icon={DollarSign}>
        Ödeme Al
      </TouchButton>
    );

    const button = screen.getByTestId('touch-btn');
    expect(button).toBeInTheDocument();
    expect(button).toHaveClass('touch-btn-lg');
    expect(button).toHaveTextContent('Ödeme Al');
  });

  it('renders badge with count for kitchen order action', () => {
    render(
      <TouchButton variant="primary" size="lg" icon={Send} badgeCount={3}>
        Mutfağa Gönder
      </TouchButton>
    );

    const button = screen.getByTestId('touch-btn');
    expect(button).toHaveTextContent('Mutfağa Gönder');
    const badge = screen.getByTestId('touch-btn-badge');
    expect(badge).toHaveTextContent('(3)');
  });

  it('handles click event', () => {
    const handleClick = vi.fn();
    render(
      <TouchButton variant="secondary" size="md" onClick={handleClick}>
        İptal
      </TouchButton>
    );

    fireEvent.click(screen.getByTestId('touch-btn'));
    expect(handleClick).toHaveBeenCalledTimes(1);
  });

  it('disables button and prevents click when disabled prop is true', () => {
    const handleClick = vi.fn();
    render(
      <TouchButton variant="primary" disabled onClick={handleClick}>
        Ödeme Al
      </TouchButton>
    );

    const button = screen.getByTestId('touch-btn');
    expect(button).toBeDisabled();
    fireEvent.click(button);
    expect(handleClick).not.toHaveBeenCalled();
  });

  it('renders icon on right side when iconPosition is right', () => {
    render(
      <TouchButton icon={<span data-testid="right-icon">→</span>} iconPosition="right">
        Devam Et
      </TouchButton>
    );

    expect(screen.getByTestId('right-icon')).toBeInTheDocument();
  });
});
