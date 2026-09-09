import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor, act } from '@testing-library/react';
import BusinessProfileView from '../BusinessProfileView';
import { tenantProfileService } from '../../../api/services';

vi.mock('../../../context/AbpContext', () => ({
  useLocalization: () => ({
    l: (key: string, def?: string) => def || key,
  }),
  usePermission: () => ({
    hasPermission: () => true,
    can: () => true,
  }),
}));

const mockProfile = {
  id: 'tenant-123',
  contactFullName: 'Mehmet Usta',
  contactTitle: 'Firma Sahibi',
  contactEmail: 'admin@cigerci.com',
  contactPhone: '05321112233',
  isContactComplete: true,
  legalName: 'Ciğerci Mehmet Ltd.',
  legalEntityType: 2,
  taxOffice: 'Kadıköy',
  taxNumber: '1234567890',
  mersisNo: '0123456789000001',
  isCompanyComplete: true,
  businessType: 1,
  serviceTypes: 7,
  seatCapacity: 80,
  branchCount: 2,
  employeeRange: 3,
  isBusinessComplete: true,
  billingEmail: 'fatura@cigerci.com',
  isEInvoiceTaxpayer: true,
  isBillingComplete: true,
  website: 'https://cigerci.com',
  instagramHandle: '@cigercimehmet',
  profileCompletionPercentage: 100,
  completionPercentage: 100,
  marketingConsent: false,
  businessAddress: {
    country: 'Türkiye',
    city: 'İstanbul',
    district: 'Kadıköy',
    line: 'Moda Cad. No: 12',
    postalCode: '34710',
  },
  billingAddress: null as any,
};

describe('BusinessProfileView Component', () => {
  beforeEach(() => {
    vi.spyOn(tenantProfileService, 'get').mockResolvedValue(mockProfile);
  });

  it('renders all 5 tabs and defaults to "Yetkili kişi" tab', async () => {
    render(<BusinessProfileView />);

    await waitFor(() => {
      expect(screen.getByRole('heading', { level: 1, name: 'İşletme Profili' })).toBeInTheDocument();
    });

    expect(screen.getByRole('tab', { name: /Yetkili kişi/i })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: /Firma bilgileri/i })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: /İşletmeniz/i })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: /Fatura bilgileri/i })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: /Kanallar/i })).toBeInTheDocument();

    expect(screen.getByLabelText('Ad soyad')).toHaveValue('Mehmet Usta');
    expect(screen.getByLabelText('Görev / ünvan')).toHaveValue('Firma Sahibi');
  });

  it('switches between tabs on click', async () => {
    render(<BusinessProfileView />);

    const companyTab = await screen.findByRole('tab', { name: /Firma bilgileri/i });
    fireEvent.click(companyTab);

    expect(await screen.findByLabelText('Ticari ünvan')).toHaveValue('Ciğerci Mehmet Ltd.');

    const channelsTab = await screen.findByRole('tab', { name: /Kanallar/i });
    fireEvent.click(channelsTab);

    expect(await screen.findByLabelText('Web sitesi')).toHaveValue('https://cigerci.com');
  });
});
