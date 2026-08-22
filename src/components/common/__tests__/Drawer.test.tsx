import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import React from 'react';
import Drawer from '../Drawer';

vi.mock('../../../context/AbpContext', () => ({
  useLocalization: () => ({
    l: (key: string, def?: string) => def || key,
  }),
  useAbp: () => ({ config: {}, isGranted: () => true }),
  usePermission: () => ({ isGranted: () => true }),
}));


describe('Drawer Component', () => {
  it('does not render when isOpen is false', () => {
    render(
      <Drawer isOpen={false} onClose={vi.fn()} title="Detaylar">
        <p>İçerik</p>
      </Drawer>
    );

    expect(screen.queryByText('Detaylar')).not.toBeInTheDocument();
  });

  it('renders title and children when isOpen is true', () => {
    render(
      <Drawer isOpen={true} onClose={vi.fn()} title="Sipariş Detayı">
        <p>Sipariş İçeriği</p>
      </Drawer>
    );

    expect(screen.getByText('Sipariş Detayı')).toBeInTheDocument();
    expect(screen.getByText('Sipariş İçeriği')).toBeInTheDocument();
  });

  it('calls onClose when close button is clicked', () => {
    const handleClose = vi.fn();
    render(
      <Drawer isOpen={true} onClose={handleClose} title="Panel">
        <p>İçerik</p>
      </Drawer>
    );

    const closeBtn = screen.getByTitle('Kapat');
    fireEvent.click(closeBtn);
    expect(handleClose).toHaveBeenCalledTimes(1);
  });
});
