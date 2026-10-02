import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import HostSettingsView from '../HostSettingsView';

const mocks = vi.hoisted(() => ({
  getAllHostSettings: vi.fn(),
  getEmailSettings: vi.fn(),
  updateEmailSettings: vi.fn(),
  sendTestEmail: vi.fn(),
  getTimeZone: vi.fn(),
  updateTimeZone: vi.fn(),
  getTimeZones: vi.fn(),
  updateHostSetting: vi.fn(),
  isGranted: vi.fn(),
  l: (key: string, fallback?: string) => fallback || key,
}));

vi.mock('../../../context/AbpContext', () => ({
  useLocalization: () => ({ l: mocks.l }),
  usePermission: () => ({ isGranted: mocks.isGranted }),
}));

vi.mock('../../../api/services/host/hostSettingsService', () => ({
  hostSettingsService: {
    getAllHostSettings: mocks.getAllHostSettings,
    getEmailSettings: mocks.getEmailSettings,
    updateEmailSettings: mocks.updateEmailSettings,
    sendTestEmail: mocks.sendTestEmail,
    getTimeZone: mocks.getTimeZone,
    updateTimeZone: mocks.updateTimeZone,
    getTimeZones: mocks.getTimeZones,
    updateHostSetting: mocks.updateHostSetting,
  },
}));

describe('HostSettingsView', () => {
  const mockAllSettings = {
    'Abp.Localization.DefaultLanguage': 'tr',
    'Abp.Timing.TimeZone': 'Europe/Istanbul',
    'Abp.Identity.Password.RequiredLength': '6',
    'Shared.SessionLock.MaxPinUnlockAttempts': '5',
    'Shared.KitchenPrepTimeThresholdMinutes': '20',
    'Product.MinimumProfitMarginPercentage': '20',
    'Product.DefaultCurrency': 'TRY',
    'Inventory.AllowNegativeStock': 'false',
    'Order.LongOpenOrderThresholdMinutes': '120',
  };

  const mockEmailSettings = {
    smtpHost: 'smtp.example.com',
    smtpPort: 587,
    smtpUserName: 'hostuser',
    smtpPassword: 'password123',
    smtpDomain: '',
    smtpEnableSsl: true,
    smtpUseDefaultCredentials: false,
    defaultFromAddress: 'noreply@gustoerp.com',
    defaultFromDisplayName: 'GustoERP Host',
  };

  const mockTimeZones = [
    { name: 'UTC', value: 'UTC' },
    { name: 'Turkey Standard Time', value: 'Europe/Istanbul' },
  ];

  beforeEach(() => {
    vi.clearAllMocks();
    mocks.isGranted.mockReturnValue(true);
    mocks.getAllHostSettings.mockResolvedValue(mockAllSettings);
    mocks.getEmailSettings.mockResolvedValue(mockEmailSettings);
    mocks.updateEmailSettings.mockResolvedValue(undefined);
    mocks.sendTestEmail.mockResolvedValue(undefined);
    mocks.getTimeZone.mockResolvedValue('Europe/Istanbul');
    mocks.updateTimeZone.mockResolvedValue(undefined);
    mocks.getTimeZones.mockResolvedValue(mockTimeZones);
    mocks.updateHostSetting.mockResolvedValue(undefined);

    Object.assign(navigator, {
      clipboard: {
        writeText: vi.fn().mockImplementation(() => Promise.resolve()),
      },
    });
  });

  it('renders page header and stat summary cards', async () => {
    render(<HostSettingsView />);

    expect(await screen.findByText('Host Ayarları')).toBeInTheDocument();
    expect(screen.getByText('Toplam Host Ayarı')).toBeInTheDocument();
    expect(screen.getByText('smtp.example.com')).toBeInTheDocument();
    expect(screen.getAllByText('Europe/Istanbul')[0]).toBeInTheDocument();
  });

  it('lists host settings and filters by search query and category', async () => {
    render(<HostSettingsView />);

    expect(await screen.findByText('Product.MinimumProfitMarginPercentage')).toBeInTheDocument();
    expect(screen.getByText('Inventory.AllowNegativeStock')).toBeInTheDocument();

    // Filter by search query
    const searchInput = screen.getByPlaceholderText(/Ayar anahtarı, açıklama veya sağlayıcı ara/i);
    fireEvent.change(searchInput, { target: { value: 'MinimumProfit' } });

    expect(screen.getByText('Product.MinimumProfitMarginPercentage')).toBeInTheDocument();
    expect(screen.queryByText('Inventory.AllowNegativeStock')).not.toBeInTheDocument();

    // Clear search
    fireEvent.change(searchInput, { target: { value: '' } });
    expect(screen.getByText('Inventory.AllowNegativeStock')).toBeInTheDocument();

    // Filter by category
    const productCategoryBtn = screen.getByRole('button', { name: /Ürün Yönetimi/i });
    fireEvent.click(productCategoryBtn);

    expect(screen.getByText('Product.MinimumProfitMarginPercentage')).toBeInTheDocument();
    expect(screen.queryByText('Inventory.AllowNegativeStock')).not.toBeInTheDocument();
  });

  it('copies setting key to clipboard', async () => {
    render(<HostSettingsView />);

    expect(await screen.findByText('Product.MinimumProfitMarginPercentage')).toBeInTheDocument();
    const copyButtons = screen.getAllByTitle('Anahtarı Kopyala');
    fireEvent.click(copyButtons[0]);

    expect(navigator.clipboard.writeText).toHaveBeenCalled();
  });

  it('opens edit setting modal and updates setting', async () => {
    render(<HostSettingsView />);

    expect(await screen.findByText('Product.MinimumProfitMarginPercentage')).toBeInTheDocument();

    // Click edit on the first editable setting
    const editButtons = screen.getAllByRole('button', { name: /Düzenle/i });
    fireEvent.click(editButtons[0]);

    expect(await screen.findByText('Host Ayarını Düzenle')).toBeInTheDocument();

    // Click save in the modal
    const saveButton = screen.getByRole('button', { name: /^Kaydet$/i });
    fireEvent.click(saveButton);

    await waitFor(() => {
      expect(mocks.updateHostSetting).toHaveBeenCalled();
    });
  });

  it('switches to context groups tab and displays setting groups', async () => {
    render(<HostSettingsView />);

    expect(await screen.findByText('Host Ayarları')).toBeInTheDocument();

    // Switch to context groups tab
    fireEvent.click(screen.getByTestId('tab-context-groups'));

    expect(await screen.findByText('SettingDefinitionProvider & Settings Sınıf Mimarisi:')).toBeInTheDocument();
    expect(screen.getAllByText('Ürün Yönetimi').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Stok & Envanter').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Cihazlar & BranchBox Filo').length).toBeGreaterThan(0);
  });

  it('switches to email tab, edits settings, and submits form', async () => {
    render(<HostSettingsView />);

    expect(await screen.findByText('Host Ayarları')).toBeInTheDocument();

    // Switch to Email tab
    fireEvent.click(screen.getByTestId('tab-email'));

    const hostInput = screen.getByPlaceholderText('smtp.example.com');
    expect(hostInput).toHaveValue('smtp.example.com');

    fireEvent.change(hostInput, { target: { value: 'smtp.mailgun.org' } });

    const saveButton = screen.getByRole('button', { name: /Ayarları Kaydet/i });
    fireEvent.click(saveButton);

    await waitFor(() => {
      expect(mocks.updateEmailSettings).toHaveBeenCalledWith(
        expect.objectContaining({
          smtpHost: 'smtp.mailgun.org',
        })
      );
    });
  });

  it('opens live test email modal and sends test email', async () => {
    render(<HostSettingsView />);

    expect(await screen.findByText('Host Ayarları')).toBeInTheDocument();

    // Switch to Email tab
    fireEvent.click(screen.getByTestId('tab-email'));

    // Open test email modal
    fireEvent.click(screen.getByRole('button', { name: /Test E-postası Gönder/i }));

    expect(screen.getByText('Canlı E-posta Gönderim Testi')).toBeInTheDocument();

    const recipientInput = screen.getByPlaceholderText('test@example.com');
    fireEvent.change(recipientInput, { target: { value: 'admin@company.com' } });

    const sendBtn = screen.getByRole('button', { name: /^Gönder$/i });
    fireEvent.click(sendBtn);

    await waitFor(() => {
      expect(mocks.sendTestEmail).toHaveBeenCalledWith(
        expect.objectContaining({
          targetEmailAddress: 'admin@company.com',
        })
      );
    });
  });

  it('switches to timezone tab and updates system timezone', async () => {
    render(<HostSettingsView />);

    expect(await screen.findByText('Host Ayarları')).toBeInTheDocument();

    // Switch to Timezone tab
    fireEvent.click(screen.getByTestId('tab-timezone'));

    expect(screen.getByText('Sistem Zaman Dilimi & Saat')).toBeInTheDocument();

    const select = screen.getByRole('combobox');
    fireEvent.change(select, { target: { value: 'UTC' } });

    const saveTzBtn = screen.getByRole('button', { name: /Zaman Dilimini Kaydet/i });
    fireEvent.click(saveTzBtn);

    await waitFor(() => {
      expect(mocks.updateTimeZone).toHaveBeenCalledWith('UTC');
    });
  });
});
