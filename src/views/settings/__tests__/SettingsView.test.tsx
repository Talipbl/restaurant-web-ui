import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import React from 'react';
import SettingsView from '../SettingsView';

const productSettings = {
  defaultCurrency: 'TRY',
  minimumMarginPercentage: 30,
  defaultTaxRatePercentage: 10,
};
const inventorySettings = {
  autoCreatePurchaseOrdersOnLowStock: false,
  defaultLeadTimeDays: 2,
  lowStockAlertEmailEnabled: true,
  allowNegativeStock: false,
};

const { settingsService } = vi.hoisted(() => ({ settingsService: {
  getProductSettings: vi.fn(),
  updateProductSettings: vi.fn(),
  getInventorySettings: vi.fn(),
  updateInventorySettings: vi.fn(),
} }));

vi.mock('../../../api/services', () => ({ settingsService }));
vi.mock('../../../context/AbpContext', () => ({
  useLocalization: () => ({ l: (_key: string, fallback?: string) => fallback ?? _key }),
}));

describe('SettingsView product settings', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    settingsService.getProductSettings.mockResolvedValue(productSettings);
    settingsService.getInventorySettings.mockResolvedValue(inventorySettings);
    settingsService.updateProductSettings.mockImplementation(async (input) => input);
  });

  it('shows a before/after confirmation and submits the migrated settings DTO', async () => {
    render(<SettingsView />);
    await screen.findByRole('combobox', { name: 'Varsayılan Para Birimi' });

    fireEvent.change(screen.getByLabelText('Minimum Kâr Marjı (%)'), { target: { value: '35' } });
    fireEvent.click(screen.getByRole('button', { name: 'Kaydet' }));

    expect(await screen.findByText('Ürün ayarlarını kaydet')).toBeInTheDocument();
    const confirmation = screen.getByRole('dialog');
    expect(confirmation).toHaveTextContent('Minimum marj: %30 → %35');
    fireEvent.click(within(confirmation).getByRole('button', { name: 'Kaydet' }));

    await waitFor(() => expect(settingsService.updateProductSettings).toHaveBeenCalledWith({
      defaultCurrency: 'TRY',
      minimumMarginPercentage: 35,
      defaultTaxRatePercentage: 10,
    }));
  });
});
