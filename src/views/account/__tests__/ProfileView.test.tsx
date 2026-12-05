import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import ProfileView from '../ProfileView';

const mocks = vi.hoisted(() => ({
  getProfile: vi.fn(),
  updateProfile: vi.fn(),
  changePassword: vi.fn(),
  changePin: vi.fn(),
  getBranchSecuritySettings: vi.fn(),
  updateBranchSecuritySettings: vi.fn(),
  invalidateQueries: vi.fn(),
  l: (key: string, fallback?: string) => fallback || key,
}));

vi.mock('../../../context/AbpContext', () => ({
  useLocalization: () => ({ l: mocks.l }),
  usePermission: () => ({ can: () => true }),
}));

vi.mock('../../../context/RestaurantContext', () => ({
  useRestaurant: () => ({
    isBranchSelected: true,
    currentOuId: 'ou-123',
    currentOu: { id: 'ou-123', displayName: 'Merkez Şube' },
  }),
}));

vi.mock('../../../api/services', () => ({
  profileService: {
    getProfile: mocks.getProfile,
    updateProfile: mocks.updateProfile,
    changePassword: mocks.changePassword,
  },
  userPinService: {
    changePin: mocks.changePin,
  },
  branchSecuritySettingsService: {
    getSettings: mocks.getBranchSecuritySettings,
    updateSettings: mocks.updateBranchSecuritySettings,
  },
}));

vi.mock('../../../api/queryClient', () => ({
  default: { invalidateQueries: mocks.invalidateQueries },
}));

const baseProfile = {
  userName: 'ayse',
  email: 'ayse@example.com',
  name: 'Ayse',
  surname: 'Yilmaz',
  phoneNumber: '+90 555 000 00 00',
  isExternal: false,
  hasPassword: true,
  concurrencyStamp: 'stamp-1',
};

const typeInto = (element: HTMLElement, value: string) =>
  fireEvent.change(element, { target: { value } });

const labelFor = (text: string) => {
  const escaped = text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp(`^${escaped}\\s*\\*?$`);
};

describe('ProfileView', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.getProfile.mockResolvedValue({ ...baseProfile });
    mocks.updateProfile.mockResolvedValue({
      ...baseProfile,
      concurrencyStamp: 'stamp-2',
    });
    mocks.changePassword.mockResolvedValue(undefined);
    mocks.changePin.mockResolvedValue(undefined);
    mocks.getBranchSecuritySettings.mockResolvedValue({
      organizationUnitId: 'ou-123',
      inactivityLockTimeoutMinutes: 5,
    });
    mocks.updateBranchSecuritySettings.mockResolvedValue({
      organizationUnitId: 'ou-123',
      inactivityLockTimeoutMinutes: 15,
    });
    mocks.invalidateQueries.mockResolvedValue(undefined);
  });

  it('renders tabs and fills the account form from the loaded profile', async () => {
    render(<ProfileView />);

    expect(await screen.findByRole('tab', { name: /Hesap Bilgilerim/i })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: /Parola Değiştir/i })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: /Güvenlik & PIN/i })).toBeInTheDocument();

    expect(screen.getByDisplayValue('ayse')).toBeInTheDocument();
    expect(screen.getByDisplayValue('ayse@example.com')).toBeInTheDocument();
    expect(screen.getByDisplayValue('Yilmaz')).toBeInTheDocument();
  });

  it('sends the concurrency stamp and refreshes the cached current user on save', async () => {
    render(<ProfileView />);

    typeInto(await screen.findByLabelText(labelFor('Ad')), 'Ayse Nur');
    fireEvent.click(screen.getByRole('button', { name: /Değişiklikleri Kaydet/ }));

    await waitFor(() =>
      expect(mocks.updateProfile).toHaveBeenCalledWith(
        expect.objectContaining({ name: 'Ayse Nur', concurrencyStamp: 'stamp-1' }),
      ),
    );
    expect(mocks.invalidateQueries).toHaveBeenCalledWith({
      queryKey: ['currentUser'],
    });
  });

  it('switches to password tab and refuses to submit when two new passwords differ', async () => {
    render(<ProfileView />);

    const passwordTab = await screen.findByRole('tab', { name: /Parola Değiştir/i });
    fireEvent.click(passwordTab);

    typeInto(await screen.findByLabelText(labelFor('Mevcut Parola')), 'Old1!');
    typeInto(screen.getByLabelText(labelFor('Yeni Parola')), 'New1!');
    typeInto(screen.getByLabelText(labelFor('Yeni Parola (Tekrar)')), 'Different1!');
    fireEvent.click(screen.getByRole('button', { name: /Parolayı Güncelle/ }));

    expect(mocks.changePassword).not.toHaveBeenCalled();
    expect(
      (await screen.findAllByText('Girdiğiniz parolalar eşleşmiyor.')).length,
    ).toBeGreaterThan(0);
  });

  it('switches to password tab, changes password and reloads profile', async () => {
    render(<ProfileView />);

    const passwordTab = await screen.findByRole('tab', { name: /Parola Değiştir/i });
    fireEvent.click(passwordTab);

    typeInto(await screen.findByLabelText(labelFor('Mevcut Parola')), 'Old1!');
    typeInto(screen.getByLabelText(labelFor('Yeni Parola')), 'New1!');
    typeInto(screen.getByLabelText(labelFor('Yeni Parola (Tekrar)')), 'New1!');
    fireEvent.click(screen.getByRole('button', { name: /Parolayı Güncelle/ }));

    await waitFor(() =>
      expect(mocks.changePassword).toHaveBeenCalledWith({
        currentPassword: 'Old1!',
        newPassword: 'New1!',
      }),
    );
    await waitFor(() => expect(mocks.getProfile).toHaveBeenCalledTimes(2));
  });

  it('hides the current password field when the account has no password yet', async () => {
    mocks.getProfile.mockResolvedValue({ ...baseProfile, hasPassword: false });
    render(<ProfileView />);

    const passwordTab = await screen.findByRole('tab', { name: /Parola Değiştir/i });
    fireEvent.click(passwordTab);

    await screen.findByLabelText(labelFor('Yeni Parola'));
    expect(screen.queryByLabelText(labelFor('Mevcut Parola'))).not.toBeInTheDocument();

    typeInto(screen.getByLabelText(labelFor('Yeni Parola')), 'New1!');
    typeInto(screen.getByLabelText(labelFor('Yeni Parola (Tekrar)')), 'New1!');
    fireEvent.click(screen.getByRole('button', { name: /Parolayı Güncelle/ }));

    await waitFor(() =>
      expect(mocks.changePassword).toHaveBeenCalledWith({
        currentPassword: undefined,
        newPassword: 'New1!',
      }),
    );
  });

  it('switches to security PIN tab and renders PIN inputs and inactivity lock', async () => {
    render(<ProfileView />);

    const securityTab = await screen.findByRole('tab', { name: /Güvenlik & PIN/i });
    fireEvent.click(securityTab);

    expect(await screen.findByRole('heading', { level: 2, name: /Terminal PIN & Güvenlik/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /PIN Kodunu Güncelle/i })).toBeInTheDocument();

    expect(await screen.findByRole('heading', { level: 2, name: /Hareketsizlik Kilidi/i })).toBeInTheDocument();
    const timeoutInput = screen.getByLabelText('Süre (1–120 dakika)');
    expect(timeoutInput).toHaveValue(5);

    fireEvent.change(timeoutInput, { target: { value: '15' } });
    fireEvent.click(screen.getByRole('button', { name: 'Kaydet' }));

    await waitFor(() =>
      expect(mocks.updateBranchSecuritySettings).toHaveBeenCalledWith({
        inactivityLockTimeoutMinutes: 15,
      }),
    );
  });

  it('disables the identity fields for externally managed accounts', async () => {
    mocks.getProfile.mockResolvedValue({ ...baseProfile, isExternal: true });
    render(<ProfileView />);

    expect(await screen.findByDisplayValue('ayse')).toBeDisabled();
    expect(screen.getByDisplayValue('ayse@example.com')).toBeDisabled();
    expect(screen.getByDisplayValue('Ayse')).not.toBeDisabled();
  });
});
