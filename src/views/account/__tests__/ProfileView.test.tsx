import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import ProfileView from '../ProfileView';

const mocks = vi.hoisted(() => ({
  getProfile: vi.fn(),
  updateProfile: vi.fn(),
  changePassword: vi.fn(),
  invalidateQueries: vi.fn(),
  l: (key: string, fallback?: string) => fallback || key,
}));

vi.mock('../../../context/AbpContext', () => ({
  useLocalization: () => ({ l: mocks.l }),
}));

vi.mock('../../../api/services', () => ({
  profileService: {
    getProfile: mocks.getProfile,
    updateProfile: mocks.updateProfile,
    changePassword: mocks.changePassword,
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

/**
 * FormField zorunlu alanlarda etiketin İÇİNE bir yıldız işareti basıyor ("Yeni Parola*"),
 * bu yüzden düz metin eşleşmesi tutmaz. Sondaki yıldız isteğe bağlı, ama başı/sonu
 * sabitlenmiş olmalı - aksi halde "Yeni Parola" deseni "Yeni Parola (Tekrar)" ile de eşleşir.
 */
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
    mocks.invalidateQueries.mockResolvedValue(undefined);
  });

  it('fills the account form from the loaded profile', async () => {
    render(<ProfileView />);

    expect(await screen.findByDisplayValue('ayse')).toBeInTheDocument();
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
    // Sidebar'daki isim ["currentUser"] cache'inden besleniyor - düşürülmezse eski ad kalır.
    expect(mocks.invalidateQueries).toHaveBeenCalledWith({
      queryKey: ['currentUser'],
    });
  });

  it('refuses to submit when the two new password fields differ', async () => {
    render(<ProfileView />);

    typeInto(await screen.findByLabelText(labelFor('Mevcut Parola')), 'Old1!');
    typeInto(screen.getByLabelText(labelFor('Yeni Parola')), 'New1!');
    typeInto(screen.getByLabelText(labelFor('Yeni Parola (Tekrar)')), 'Different1!');
    fireEvent.click(screen.getByRole('button', { name: /Parolayı Güncelle/ }));

    expect(mocks.changePassword).not.toHaveBeenCalled();
    // Uyarı iki yerde birden çıkar: alanın altındaki satır içi hata ve toast - findByText
    // "birden fazla eşleşme" ile patlardı, bu yüzden en az bir tanesinin varlığı aranır.
    expect(
      (await screen.findAllByText('Girdiğiniz parolalar eşleşmiyor.')).length,
    ).toBeGreaterThan(0);
  });

  it('changes the password with the current one and reloads the profile afterwards', async () => {
    render(<ProfileView />);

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
    // Parola değişince sunucudaki damga da değişir; bayat damgayla yapılacak bir profil
    // kaydı reddedilirdi - bu yüzden profil yeniden okunmalı.
    await waitFor(() => expect(mocks.getProfile).toHaveBeenCalledTimes(2));
  });

  /** hasPassword=false - ABP mevcut parolayı sormaz, alan da gösterilmemeli. */
  it('hides the current password field when the account has no password yet', async () => {
    mocks.getProfile.mockResolvedValue({ ...baseProfile, hasPassword: false });
    render(<ProfileView />);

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

  it('disables the identity fields for externally managed accounts', async () => {
    mocks.getProfile.mockResolvedValue({ ...baseProfile, isExternal: true });
    render(<ProfileView />);

    expect(await screen.findByDisplayValue('ayse')).toBeDisabled();
    expect(screen.getByDisplayValue('ayse@example.com')).toBeDisabled();
    // Ad/soyad dış sağlayıcıda da düzenlenebilir kalır.
    expect(screen.getByDisplayValue('Ayse')).not.toBeDisabled();
  });
});
