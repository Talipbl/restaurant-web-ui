import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { Utensils } from 'lucide-react';
import TouchTile from '../TouchTile';

describe('TouchTile Component', () => {
  it('renders title and subtitle correctly', () => {
    render(
      <TouchTile
        title="Masalar"
        subtitle="18 / 32 masa dolu"
        icon={Utensils}
        variant="primary"
      />
    );

    expect(screen.getByText('Masalar')).toBeInTheDocument();
    expect(screen.getByText('18 / 32 masa dolu')).toBeInTheDocument();
    expect(screen.getByTestId('touch-tile-icon-box')).toBeInTheDocument();
  });

  it('renders badge count when provided (> 0)', () => {
    render(
      <TouchTile
        title="Paket Sipariş"
        subtitle="3 sipariş bekliyor"
        badgeCount={3}
        variant="warning"
      />
    );

    const badge = screen.getByTestId('touch-tile-badge');
    expect(badge).toBeInTheDocument();
    expect(badge).toHaveTextContent('3');
  });

  it('does not render badge when badgeCount is 0 or undefined', () => {
    render(
      <TouchTile
        title="Rezervasyonlar"
        subtitle="Bugün rezervasyon yok"
        badgeCount={0}
      />
    );

    expect(screen.queryByTestId('touch-tile-badge')).not.toBeInTheDocument();
  });

  it('handles click events when enabled', () => {
    const handleClick = vi.fn();
    render(
      <TouchTile
        title="Kasa"
        subtitle="Açık Oturum"
        onClick={handleClick}
      />
    );

    fireEvent.click(screen.getByTestId('touch-tile'));
    expect(handleClick).toHaveBeenCalledTimes(1);
  });

  it('prevents click events when disabled', () => {
    const handleClick = vi.fn();
    render(
      <TouchTile
        title="Kasa"
        subtitle="Kilitli"
        disabled
        onClick={handleClick}
      />
    );

    const tile = screen.getByTestId('touch-tile');
    expect(tile).toBeDisabled();
    fireEvent.click(tile);
    expect(handleClick).not.toHaveBeenCalled();
  });
});
