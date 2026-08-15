import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import CreateStockTransferDrawer from '../components/CreateStockTransferDrawer';
import { stockTransferService } from '../../../api/services';
import { AbpProvider } from '../../../context/AbpContext';

const mockOus = [
  { id: 'ou-1', displayName: 'Kadıköy Şubesi' },
  { id: 'ou-2', displayName: 'Beşiktaş Şubesi' },
  { id: 'ou-3', displayName: 'Merkez Depo' },
];

const mockIngredients = [
  { id: 'ing-1', name: 'Un (Baklavalık)', code: 'ING-UN', baseUnitCode: 'kg' },
  { id: 'ing-2', name: 'Zeytinyağı', code: 'ING-ZYT', baseUnitCode: 'lt' },
];

describe('CreateStockTransferDrawer Component', () => {
  const handleSuccess = vi.fn();
  const handleClose = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
  });

  const renderComponent = () =>
    render(
      <AbpProvider>
        <CreateStockTransferDrawer
          isOpen={true}
          onClose={handleClose}
          sourceOuId="ou-1"
          sourceOuName="Kadıköy Şubesi"
          availableOus={mockOus}
          ingredients={mockIngredients as any}
          onSuccess={handleSuccess}
        />
      </AbpProvider>
    );

  it('renders source branch locked and excludes source branch from target dropdown', () => {
    renderComponent();

    expect(screen.getByText('Kadıköy Şubesi')).toBeInTheDocument();
    expect(screen.getByText('Yeni Stok Transferi')).toBeInTheDocument();

    const targetSelect = screen.getByLabelText(/Varış Şubesi \(Hedef\)/i);
    // Should contain Beşiktaş and Merkez Depo, but NOT Kadıköy as an option
    const options = Array.from(targetSelect.querySelectorAll('option')).map((o) => o.textContent);
    expect(options).toContain('Beşiktaş Şubesi');
    expect(options).toContain('Merkez Depo');
    expect(options).not.toContain('Kadıköy Şubesi');
  });

  it('adds ingredient line items and creates transfer draft', async () => {
    vi.spyOn(stockTransferService, 'create').mockResolvedValue({
      id: 'tr-101',
      transferNumber: 'TR-2026-001',
      sourceOrganizationUnitId: 'ou-1',
      targetOrganizationUnitId: 'ou-2',
      status: 1,
      creationTime: '2026-08-15',
      lines: [],
    } as any);

    renderComponent();

    // Select target branch
    const targetSelect = screen.getByLabelText(/Varış Şubesi \(Hedef\)/i);
    fireEvent.change(targetSelect, { target: { value: 'ou-2' } });

    // Select ingredient
    const ingSelect = screen.getByLabelText(/Malzeme Seçimi/i);
    fireEvent.change(ingSelect, { target: { value: 'ing-1' } });

    // Add line button
    const addBtn = screen.getByTitle('Listeye Ekle');
    fireEvent.click(addBtn);

    expect(await screen.findByText('Un (Baklavalık)')).toBeInTheDocument();

    // Submit form
    const submitBtn = screen.getByRole('button', { name: /Taslak Transferi Oluştur/i });
    fireEvent.click(submitBtn);

    await waitFor(() => {
      expect(stockTransferService.create).toHaveBeenCalledWith({
        sourceOrganizationUnitId: 'ou-1',
        destinationOrganizationUnitId: 'ou-2',
        notes: undefined,
        lines: [
          {
            ingredientDefinitionId: 'ing-1',
            sentQuantity: 1,
            unitCode: 'kg',
          },
        ],
      });
      expect(handleSuccess).toHaveBeenCalled();
    });
  });
});
