import apiClient from '../../apiClient';
import type { AbpApplicationConfigurationResponse } from '../../../types/abp';

export interface EmailSettingsDto {
  smtpHost?: string;
  smtpPort: number;
  smtpUserName?: string;
  smtpPassword?: string;
  smtpDomain?: string;
  smtpEnableSsl: boolean;
  smtpUseDefaultCredentials: boolean;
  defaultFromAddress?: string;
  defaultFromDisplayName?: string;
}

export interface UpdateEmailSettingsDto {
  smtpHost?: string;
  smtpPort: number;
  smtpUserName?: string;
  smtpPassword?: string;
  smtpDomain?: string;
  smtpEnableSsl: boolean;
  smtpUseDefaultCredentials: boolean;
  defaultFromAddress?: string;
  defaultFromDisplayName?: string;
}

export interface SendTestEmailInput {
  senderEmailAddress?: string;
  targetEmailAddress: string;
  subject: string;
  body?: string;
}

export interface TimeZoneNameValueDto {
  name: string;
  value: string;
}

export const hostSettingsService = {
  /**
   * Host SMTP / E-posta ayarlarını getirir.
   */
  async getEmailSettings(): Promise<EmailSettingsDto> {
    const { data } = await apiClient.get<EmailSettingsDto>('/setting-management/emailing');
    return data;
  },

  /**
   * Host SMTP / E-posta ayarlarını günceller.
   */
  async updateEmailSettings(input: UpdateEmailSettingsDto): Promise<void> {
    await apiClient.post('/setting-management/emailing', input);
  },

  /**
   * Canlı test e-postası gönderir.
   */
  async sendTestEmail(input: SendTestEmailInput): Promise<void> {
    await apiClient.post('/setting-management/emailing/send-test-email', input);
  },

  /**
   * Geçerli sistem zaman dilimini getirir.
   */
  async getTimeZone(): Promise<string> {
    const { data } = await apiClient.get<string>('/setting-management/timezone');
    return data;
  },

  /**
   * Sistem zaman dilimini günceller.
   */
  async updateTimeZone(timezone: string): Promise<void> {
    await apiClient.post('/setting-management/timezone', null, {
      params: { timezone },
    });
  },

  /**
   * Kullanılabilir Windows ve IANA zaman dilimleri listesini getirir.
   */
  async getTimeZones(): Promise<TimeZoneNameValueDto[]> {
    const { data } = await apiClient.get<TimeZoneNameValueDto[]>('/setting-management/timezone/timezones');
    return data;
  },

  /**
   * Host seviyesindeki tüm aktif ve istemciye açık sistem ayarlarını backend yapılandırmasından çeker.
   */
  async getAllHostSettings(): Promise<Record<string, string>> {
    const { data } = await apiClient.get<AbpApplicationConfigurationResponse>('/abp/application-configuration');
    return data.setting?.values ?? {};
  },

  /**
   * Belirli bir ayarı ilgili backend uç noktasına yönlendirerek günceller.
   */
  async updateHostSetting(key: string, value: string): Promise<void> {
    if (key.startsWith('Product.')) {
      const { data: current } = await apiClient.get<{
        minimumProfitMarginPercentage: number;
        defaultCurrency: string;
        defaultTaxRatePercentage: number;
      }>('/products/settings');

      const payload = { ...current };
      if (key === 'Product.MinimumProfitMarginPercentage') payload.minimumProfitMarginPercentage = parseFloat(value) || 0;
      if (key === 'Product.DefaultCurrency') payload.defaultCurrency = value;
      if (key === 'Product.DefaultTaxRatePercentage') payload.defaultTaxRatePercentage = parseFloat(value) || 0;

      await apiClient.put('/products/settings', payload);
      return;
    }

    if (key.startsWith('Inventory.')) {
      const { data: current } = await apiClient.get<{
        allowNegativeStock: boolean;
        defaultWasteRate: number;
        rejectSaleWithoutRecipe: boolean;
        priceDeviationWarningThreshold: number;
        consumptionLookbackDays: number;
        safetyStockDays: number;
        defaultLeadTimeDays: number;
        expirationWarningDays: number;
      }>('/inventory/settings');

      const payload = { ...current };
      if (key === 'Inventory.AllowNegativeStock') payload.allowNegativeStock = value === 'true';
      if (key === 'Inventory.DefaultWasteRate') payload.defaultWasteRate = parseFloat(value) || 0;
      if (key === 'Inventory.RejectSaleWithoutRecipe') payload.rejectSaleWithoutRecipe = value === 'true';
      if (key === 'Inventory.PriceDeviationWarningThreshold') payload.priceDeviationWarningThreshold = parseFloat(value) || 0;
      if (key === 'Inventory.ConsumptionLookbackDays') payload.consumptionLookbackDays = parseInt(value, 10) || 1;
      if (key === 'Inventory.SafetyStockDays') payload.safetyStockDays = parseInt(value, 10) || 0;
      if (key === 'Inventory.DefaultLeadTimeDays') payload.defaultLeadTimeDays = parseInt(value, 10) || 1;
      if (key === 'Inventory.ExpirationWarningDays') payload.expirationWarningDays = parseInt(value, 10) || 0;

      await apiClient.put('/inventory/settings', payload);
      return;
    }

    if (key === 'Abp.Timing.TimeZone') {
      await this.updateTimeZone(value);
      return;
    }

    if (key.startsWith('Abp.Mailing.')) {
      const current = await this.getEmailSettings();
      const payload: UpdateEmailSettingsDto = { ...current };

      if (key === 'Abp.Mailing.Smtp.Host') payload.smtpHost = value;
      if (key === 'Abp.Mailing.Smtp.Port') payload.smtpPort = parseInt(value, 10) || 587;
      if (key === 'Abp.Mailing.Smtp.EnableSsl') payload.smtpEnableSsl = value === 'true';
      if (key === 'Abp.Mailing.Smtp.UseDefaultCredentials') payload.smtpUseDefaultCredentials = value === 'true';
      if (key === 'Abp.Mailing.DefaultFromAddress') payload.defaultFromAddress = value;
      if (key === 'Abp.Mailing.DefaultFromDisplayName') payload.defaultFromDisplayName = value;

      await this.updateEmailSettings(payload);
      return;
    }

    // Doğrudan generic güncelleme uç noktası olmayan diğer ayarlar için mock/sahte istek yapılmaz
    throw new Error(`Ayar (${key}) için doğrudan bağımsız güncelleme uç noktası bulunmuyor. İlgili modül üzerinden yönetiniz.`);
  },
};

export default hostSettingsService;
