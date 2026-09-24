import { describe, it, expect, vi, beforeEach } from 'vitest';
import apiClient from '../../../apiClient';
import { hostSettingsService } from '../hostSettingsService';

vi.mock('../../../apiClient', () => ({
  default: {
    get: vi.fn(),
    post: vi.fn(),
    put: vi.fn(),
  },
}));

describe('hostSettingsService', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('getEmailSettings', () => {
    it('fetches email settings from /setting-management/emailing', async () => {
      const mockEmailData = {
        smtpHost: 'smtp.example.com',
        smtpPort: 587,
        smtpUserName: 'user',
        smtpPassword: 'password',
        smtpDomain: 'domain',
        smtpEnableSsl: true,
        smtpUseDefaultCredentials: false,
        defaultFromAddress: 'noreply@example.com',
        defaultFromDisplayName: 'Example',
      };
      vi.mocked(apiClient.get).mockResolvedValueOnce({ data: mockEmailData });

      const result = await hostSettingsService.getEmailSettings();
      expect(apiClient.get).toHaveBeenCalledWith('/setting-management/emailing');
      expect(result).toEqual(mockEmailData);
    });
  });

  describe('updateEmailSettings', () => {
    it('posts email settings to /setting-management/emailing', async () => {
      const updateData = {
        smtpHost: 'smtp.new.com',
        smtpPort: 465,
        smtpUserName: 'admin',
        smtpPassword: 'secret',
        smtpDomain: '',
        smtpEnableSsl: true,
        smtpUseDefaultCredentials: false,
        defaultFromAddress: 'admin@new.com',
        defaultFromDisplayName: 'Admin',
      };
      vi.mocked(apiClient.post).mockResolvedValueOnce({ data: {} });

      await hostSettingsService.updateEmailSettings(updateData);
      expect(apiClient.post).toHaveBeenCalledWith('/setting-management/emailing', updateData);
    });
  });

  describe('sendTestEmail', () => {
    it('posts to /setting-management/emailing/send-test-email', async () => {
      const testEmailData = {
        targetEmailAddress: 'target@example.com',
        subject: 'Test Subject',
        body: 'Test Body',
      };
      vi.mocked(apiClient.post).mockResolvedValueOnce({ data: {} });

      await hostSettingsService.sendTestEmail(testEmailData);
      expect(apiClient.post).toHaveBeenCalledWith(
        '/setting-management/emailing/send-test-email',
        testEmailData,
      );
    });
  });

  describe('getTimeZone', () => {
    it('fetches timezone string from /setting-management/timezone', async () => {
      vi.mocked(apiClient.get).mockResolvedValueOnce({ data: 'Europe/Istanbul' });

      const result = await hostSettingsService.getTimeZone();
      expect(apiClient.get).toHaveBeenCalledWith('/setting-management/timezone');
      expect(result).toBe('Europe/Istanbul');
    });
  });

  describe('updateTimeZone', () => {
    it('posts timezone update to /setting-management/timezone with param', async () => {
      vi.mocked(apiClient.post).mockResolvedValueOnce({ data: {} });

      await hostSettingsService.updateTimeZone('UTC');
      expect(apiClient.post).toHaveBeenCalledWith('/setting-management/timezone', null, {
        params: { timezone: 'UTC' },
      });
    });
  });

  describe('getTimeZones', () => {
    it('fetches timezones array from /setting-management/timezone/timezones', async () => {
      const mockTimezones = [
        { name: 'UTC', value: 'UTC' },
        { name: 'Turkey Standard Time', value: 'Europe/Istanbul' },
      ];
      vi.mocked(apiClient.get).mockResolvedValueOnce({ data: mockTimezones });

      const result = await hostSettingsService.getTimeZones();
      expect(apiClient.get).toHaveBeenCalledWith('/setting-management/timezone/timezones');
      expect(result).toEqual(mockTimezones);
    });
  });

  describe('getAllHostSettings', () => {
    it('fetches all settings values from /abp/application-configuration', async () => {
      const mockConfig = {
        auth: { grantedPolicies: {} },
        localization: { currentCulture: {} as any, languages: [], values: {} },
        currentUser: { isAuthenticated: true },
        setting: {
          values: {
            'Abp.Localization.DefaultLanguage': 'tr',
            'Product.MinimumProfitMarginPercentage': '20',
          },
        },
      };
      vi.mocked(apiClient.get).mockResolvedValueOnce({ data: mockConfig });

      const result = await hostSettingsService.getAllHostSettings();
      expect(apiClient.get).toHaveBeenCalledWith('/abp/application-configuration');
      expect(result).toEqual({
        'Abp.Localization.DefaultLanguage': 'tr',
        'Product.MinimumProfitMarginPercentage': '20',
      });
    });

    it('returns empty object if setting.values is undefined', async () => {
      vi.mocked(apiClient.get).mockResolvedValueOnce({ data: {} });

      const result = await hostSettingsService.getAllHostSettings();
      expect(result).toEqual({});
    });
  });

  describe('updateHostSetting', () => {
    it('updates product setting via PUT /products/settings', async () => {
      vi.mocked(apiClient.get).mockResolvedValueOnce({
        data: {
          minimumProfitMarginPercentage: 20,
          defaultCurrency: 'TRY',
          defaultTaxRatePercentage: 10,
        },
      });
      vi.mocked(apiClient.put).mockResolvedValueOnce({ data: {} });

      await hostSettingsService.updateHostSetting('Product.DefaultCurrency', 'USD');

      expect(apiClient.get).toHaveBeenCalledWith('/products/settings');
      expect(apiClient.put).toHaveBeenCalledWith('/products/settings', {
        minimumProfitMarginPercentage: 20,
        defaultCurrency: 'USD',
        defaultTaxRatePercentage: 10,
      });
    });

    it('updates inventory setting via PUT /inventory/settings', async () => {
      vi.mocked(apiClient.get).mockResolvedValueOnce({
        data: {
          allowNegativeStock: false,
          defaultWasteRate: 0,
          rejectSaleWithoutRecipe: false,
          priceDeviationWarningThreshold: 10,
          consumptionLookbackDays: 30,
          safetyStockDays: 3,
          defaultLeadTimeDays: 7,
          expirationWarningDays: 7,
        },
      });
      vi.mocked(apiClient.put).mockResolvedValueOnce({ data: {} });

      await hostSettingsService.updateHostSetting('Inventory.AllowNegativeStock', 'true');

      expect(apiClient.get).toHaveBeenCalledWith('/inventory/settings');
      expect(apiClient.put).toHaveBeenCalledWith('/inventory/settings', expect.objectContaining({
        allowNegativeStock: true,
      }));
    });

    it('updates timezone setting via POST /setting-management/timezone', async () => {
      vi.mocked(apiClient.post).mockResolvedValueOnce({ data: {} });

      await hostSettingsService.updateHostSetting('Abp.Timing.TimeZone', 'UTC');

      expect(apiClient.post).toHaveBeenCalledWith('/setting-management/timezone', null, {
        params: { timezone: 'UTC' },
      });
    });

    it('throws error for setting without dedicated endpoint', async () => {
      await expect(
        hostSettingsService.updateHostSetting('Uneditable.Setting.Key', 'val')
      ).rejects.toThrow('Ayar (Uneditable.Setting.Key) için doğrudan bağımsız güncelleme uç noktası bulunmuyor.');
    });
  });
});
