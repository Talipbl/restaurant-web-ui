import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import BottomSheet from '../BottomSheet';

describe('BottomSheet Component', () => {
  it('does not render when isOpen is false', () => {
    render(
      <BottomSheet isOpen={false} onClose={vi.fn()} title="Sipariş Detayı">
        <div>İçerik</div>
      </BottomSheet>
    );

    expect(screen.queryByTestId('bottom-sheet-panel')).not.toBeInTheDocument();
  });

  it('renders content, title, handle and close button when isOpen is true', () => {
    render(
      <BottomSheet isOpen={true} onClose={vi.fn()} title="Adisyon Özeti">
        <div data-testid="sheet-content">Adisyon İçeriği</div>
      </BottomSheet>
    );

    expect(screen.getByTestId('bottom-sheet-panel')).toBeInTheDocument();
    expect(screen.getByText('Adisyon Özeti')).toBeInTheDocument();
    expect(screen.getByTestId('sheet-content')).toBeInTheDocument();
    expect(screen.getByTestId('bottom-sheet-handle')).toBeInTheDocument();
    expect(screen.getByTestId('bottom-sheet-close')).toBeInTheDocument();
  });

  it('calls onClose when close button is clicked', () => {
    const handleClose = vi.fn();
    render(
      <BottomSheet isOpen={true} onClose={handleClose} title="Panel">
        <div>İçerik</div>
      </BottomSheet>
    );

    fireEvent.click(screen.getByTestId('bottom-sheet-close'));
    expect(handleClose).toHaveBeenCalledTimes(1);
  });

  it('calls onClose when clicking the background overlay', () => {
    const handleClose = vi.fn();
    render(
      <BottomSheet isOpen={true} onClose={handleClose} title="Panel">
        <div>İçerik</div>
      </BottomSheet>
    );

    fireEvent.click(screen.getByTestId('bottom-sheet-overlay'));
    expect(handleClose).toHaveBeenCalledTimes(1);
  });

  it('does not call onClose when clicking inside the panel', () => {
    const handleClose = vi.fn();
    render(
      <BottomSheet isOpen={true} onClose={handleClose} title="Panel">
        <button type="button" data-testid="inner-btn">İç Buton</button>
      </BottomSheet>
    );

    fireEvent.click(screen.getByTestId('inner-btn'));
    expect(handleClose).not.toHaveBeenCalled();
  });

  it('calls onClose when pressing Escape key', () => {
    const handleClose = vi.fn();
    render(
      <BottomSheet isOpen={true} onClose={handleClose} title="Panel">
        <div>İçerik</div>
      </BottomSheet>
    );

    fireEvent.keyDown(document, { key: 'Escape' });
    expect(handleClose).toHaveBeenCalledTimes(1);
  });
});
