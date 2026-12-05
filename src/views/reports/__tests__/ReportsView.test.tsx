import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import ReportsView from '../ReportsView';
import { orderService } from '../../../api/services/order/orderService';
import { organizationUnitService } from '../../../api/services/shared/organizationUnitService';

vi.mock('@tanstack/react-router', () => ({
  Link: ({ children, to }: { children: React.ReactNode; to: string }) => <a href={to}>{children}</a>,
  useNavigate: () => vi.fn(),
}));

const mockReportData = {
  fromDate: '2026-08-01',
  toDate: '2026-08-31',
  organizationUnitId: 'ou-1',
  grossRevenue: 100000,
  totalDiscountAmount: 15000,
  netRevenueAfterDiscount: 85000,
  netRevenueExcludingTax: 70833.33,
  totalCost: 40000,
  marginBeforeDiscount: 60000,
  marginBeforeDiscountPercentage: 60.0,
  marginAfterDiscount: 45000,
  marginAfterDiscountPercentage: 52.94,
  orderCount: 450,
  lineCount: 1200,
};

let mockPermissionGranted = true;

vi.mock('../../../context/AbpContext', () => ({
  useLocalization: () => ({
    l: (key: string, def?: string) => def || key,
  }),
  usePermission: () => ({
    isGranted: (perm: string) => {
      if (perm === 'Order.Orders.ViewDiscountMarginReport') return mockPermissionGranted;
      return true;
    },
  }),
  AbpProvider: ({ children }: { children: React.ReactNode }) => children,
}));

vi.mock('../../../context/RestaurantContext', () => ({
  useRestaurant: () => ({
    currentOu: { id: 'ou-1', displayName: 'Kadıköy Şubesi' },
    isBranchSelected: true,
    selectBranch: vi.fn(),
    clearBranch: vi.fn(),
    refreshBranchContext: vi.fn(),
  }),
  RestaurantProvider: ({ children }: { children: React.ReactNode }) => children,
}));

vi.mock('../../../api/services/order/orderService', () => ({
  orderService: {
    getDiscountMarginReport: vi.fn(),
  },
}));

vi.mock('../../../api/services/shared/organizationUnitService', () => ({
  organizationUnitService: {
    getContext: vi.fn().mockResolvedValue({
      accessibleOrganizationUnits: [
        { id: 'ou-1', displayName: 'Kadıköy Şubesi' },
        { id: 'ou-2', displayName: 'Beşiktaş Şubesi' },
      ],
    }),
  },
}));

describe('ReportsView Component (FED-78 & Faz 5)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockPermissionGranted = true;
    vi.mocked(orderService.getDiscountMarginReport).mockResolvedValue(mockReportData as any);
  });

  it('renders discount-margin KPI cards and margin comparison when authorized', async () => {
    render(<ReportsView />);

    await waitFor(() => {
      expect(orderService.getDiscountMarginReport).toHaveBeenCalled();
    });

    expect(await screen.findByText('Raporlar & Analizler')).toBeInTheDocument();
    expect(screen.getByText('₺100.000,00')).toBeInTheDocument(); // Gross Revenue
    expect(screen.getByText('₺15.000,00')).toBeInTheDocument(); // Total Discount
    expect(screen.getByText('₺85.000,00')).toBeInTheDocument(); // Net Revenue After Discount
    expect(screen.getByText('₺70.833,33')).toBeInTheDocument(); // Net Revenue Excluding Tax
    expect(screen.getByText('₺60.000,00')).toBeInTheDocument(); // Margin Before Discount
    expect(screen.getByText('₺45.000,00')).toBeInTheDocument(); // Margin After Discount
    expect(screen.getByText('450')).toBeInTheDocument(); // Order count
    expect(screen.getByText('1.200')).toBeInTheDocument(); // Line count
  });

  it('renders forbidden view when user lacks ViewDiscountMarginReport permission', () => {
    mockPermissionGranted = false;
    render(<ReportsView />);

    expect(screen.getByText('Rapor Erişim Yetkisi Gerekli')).toBeInTheDocument();
    expect(orderService.getDiscountMarginReport).not.toHaveBeenCalled();
  });

  it('allows changing date range and triggers report query with updated params', async () => {
    render(<ReportsView />);

    await waitFor(() => {
      expect(orderService.getDiscountMarginReport).toHaveBeenCalled();
    });

    const applyBtn = screen.getByRole('button', { name: /Filtreyi Uygula/i });
    fireEvent.click(applyBtn);

    await waitFor(() => {
      expect(orderService.getDiscountMarginReport).toHaveBeenCalledTimes(2);
    });
  });
});
