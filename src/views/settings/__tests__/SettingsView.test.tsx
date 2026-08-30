import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import React from 'react';
import SettingsView from '../SettingsView';

const productSettings = { defaultCurrency: 'TRY', minimumProfitMarginPercentage: 20, defaultTaxRatePercentage: 10 };
const inventorySettings = {
  allowNegativeStock: false,
  defaultWasteRate: 0,
  rejectSaleWithoutRecipe: false,
  priceDeviationWarningThreshold: 10,
  consumptionLookbackDays: 30,
  safetyStockDays: 3,
  defaultLeadTimeDays: 7,
  expirationWarningDays: 7,
};

const { settingsService } = vi.hoisted(() => ({
  settingsService: {
    getProductSettings: vi.fn(),
    updateProductSettings: vi.fn(),
    getInventorySettings: vi.fn(),
    updateInventorySettings: vi.fn(),
  },
}));

vi.mock('../../../api/services', () => ({
  settingsService,
}));
vi.mock('../../../context/AbpContext', () => ({
  useLocalization: () => ({ l: (_key: string, fallback?: string) => fallback ?? _key }),
  usePermission: () => ({ can: () => true }),
}));

describe('SettingsView', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    settingsService.getProductSettings.mockResolvedValue(productSettings);
    settingsService.getInventorySettings.mockResolvedValue(inventorySettings);
    settingsService.updateProductSettings.mockResolvedValue(undefined);
    settingsService.updateInventorySettings.mockResolvedValue(undefined);
  });

  it('sends the backend product DTO and refreshes after a 204 update', async () => {
    render(<SettingsView />);
    await screen.findByRole('combobox', { name: 'Varsayılan para birimi' });

    fireEvent.change(screen.getByLabelText('Asgari kâr marjı (%)'), { target: { value: '35' } });
    fireEvent.click(screen.getByRole('button', { name: 'Kaydet' }));

    const confirmation = await screen.findByRole('dialog');
    expect(confirmation).toHaveTextContent('Asgari kâr marjı: %20 → %35');
    fireEvent.click(within(confirmation).getByRole('button', { name: 'Kaydet' }));

    await waitFor(() => expect(settingsService.updateProductSettings).toHaveBeenCalledWith({
      defaultCurrency: 'TRY', minimumProfitMarginPercentage: 35, defaultTaxRatePercentage: 10,
    }));
    await waitFor(() => expect(settingsService.getProductSettings).toHaveBeenCalledTimes(2));
  });

  it('renders and saves all inventory settings', async () => {
    render(<SettingsView />);
    await screen.findByRole('combobox', { name: 'Varsayılan para birimi' });
    fireEvent.click(screen.getByRole('button', { name: 'Envanter Ayarları' }));

    fireEvent.click(screen.getByLabelText('Negatif stoğa izin ver'));
    fireEvent.change(screen.getByLabelText('Tüketim hızı hesap penceresi (gün)'), { target: { value: '45' } });
    fireEvent.click(screen.getByRole('button', { name: 'Kaydet' }));
    fireEvent.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Kaydet' }));

    await waitFor(() => expect(settingsService.updateInventorySettings).toHaveBeenCalledWith({
      ...inventorySettings, allowNegativeStock: true, consumptionLookbackDays: 45,
    }));
    await waitFor(() => expect(settingsService.getInventorySettings).toHaveBeenCalledTimes(2));
  });
});
