import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import LogoutModal from '../LogoutModal';

vi.mock('../../../context/AbpContext', () => ({
  useLocalization: () => ({
    l: (_key: string, defaultValue?: string) => defaultValue || '',
  }),
}));

vi.mock('../../../context/RestaurantContext', () => ({
  useRestaurant: () => ({
    currentOu: { id: 'ou-1', displayName: 'Kadıköy Şubesi' },
    isBranchSelected: true,
  }),
}));

describe('LogoutModal', () => {
  it('does not render when isOpen is false', () => {
    const { container } = render(
      <LogoutModal
        isOpen={false}
        onClose={vi.fn()}
        onConfirmLogout={vi.fn()}
      />
    );
    expect(container).toBeEmptyDOMElement();
  });

  it('renders modal content and user profile when open', () => {
    render(
      <LogoutModal
        isOpen={true}
        onClose={vi.fn()}
        onConfirmLogout={vi.fn()}
        user={{ profile: { name: 'Ahmet Yılmaz', email: 'ahmet@example.com' } }}
        roleName="Baş Kasadar"
      />
    );

    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(screen.getByText('Oturumu Kapat')).toBeInTheDocument();
    expect(screen.getByText('Ahmet Yılmaz')).toBeInTheDocument();
    expect(screen.getByText('Baş Kasadar')).toBeInTheDocument();
    expect(screen.getByText('Kadıköy Şubesi')).toBeInTheDocument();
  });

  it('calls onClose when cancel button is clicked', () => {
    const handleClose = vi.fn();
    render(
      <LogoutModal
        isOpen={true}
        onClose={handleClose}
        onConfirmLogout={vi.fn()}
      />
    );

    const cancelButton = screen.getByTestId('logout-cancel-btn');
    fireEvent.click(cancelButton);
    expect(handleClose).toHaveBeenCalledTimes(1);
  });

  it('calls onConfirmLogout when logout action is selected and confirmed', () => {
    const handleLogout = vi.fn();
    render(
      <LogoutModal
        isOpen={true}
        onClose={vi.fn()}
        onConfirmLogout={handleLogout}
      />
    );

    const submitButton = screen.getByTestId('logout-submit-btn');
    fireEvent.click(submitButton);
    expect(handleLogout).toHaveBeenCalledTimes(1);
  });

  it('calls onConfirmLockShift when lock shift action is selected and confirmed', () => {
    const handleLock = vi.fn();
    render(
      <LogoutModal
        isOpen={true}
        onClose={vi.fn()}
        onConfirmLogout={vi.fn()}
        onConfirmLockShift={handleLock}
      />
    );

    const lockActionCard = screen.getByTestId('logout-action-lock');
    fireEvent.click(lockActionCard);

    const submitButton = screen.getByTestId('logout-submit-btn');
    fireEvent.click(submitButton);
    expect(handleLock).toHaveBeenCalledTimes(1);
  });

  it('disables buttons and shows loading spinner when isLoggingOut is true', () => {
    render(
      <LogoutModal
        isOpen={true}
        onClose={vi.fn()}
        onConfirmLogout={vi.fn()}
        isLoggingOut={true}
      />
    );

    expect(screen.getByText('Çıkış Yapılıyor...')).toBeInTheDocument();
    const cancelButton = screen.getByTestId('logout-cancel-btn');
    expect(cancelButton).toBeDisabled();
  });
});
