import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import CreateStockTransferDrawer from '../components/CreateStockTransferDrawer';
import { stockTransferService, ingredientService } from '../../../api/services';
import { AbpProvider } from '../../../context/AbpContext';

const mockIngredients = [
  {
    id: 'ing-1',
    ingredientDefinitionId: 'ing-1',
    name: 'Un (Baklavalık)',
    code: 'ING-UN',
    baseUnitCode: 'kg',
  },
  {
    id: 'ing-2',
    ingredientDefinitionId: 'ing-2',
    name: 'Zeytinyağı',
    code: 'ING-ZYT',
    baseUnitCode: 'lt',
  },
];

const mockAvailableOus = [
  { id: 'ou-1', name: 'Kadıköy Şubesi', displayName: 'Kadıköy Şubesi' },
  { id: 'ou-2', name: 'Beşiktaş Şubesi', displayName: 'Beşiktaş Şubesi' },
  { id: 'ou-3', name: 'Merkez Depo', displayName: 'Merkez Depo' },
];

describe('CreateStockTransferDrawer Component', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders source branch locked and excludes source branch from target dropdown', () => {
    render(
      <AbpProvider>
        <CreateStockTransferDrawer
          isOpen={true}
          onClose={vi.fn()}
          sourceOuId="ou-1"
          sourceOuName="Kadıköy Şubesi"
          availableOus={mockAvailableOus as any}
          onSuccess={vi.fn()}
        />
      </AbpProvider>
    );

    expect(screen.getByText('Yeni Stok Transferi')).toBeInTheDocument();
    expect(screen.getByText('Kadıköy Şubesi')).toBeInTheDocument();
    expect(screen.getByText('Kilitli')).toBeInTheDocument();

    const targetSelect = screen.getByLabelText(/Varış Şubesi/i);
    expect(targetSelect).toBeInTheDocument();

    // Kadıköy Şubesi should NOT be an option in target select
    const options = Array.from(targetSelect.querySelectorAll('option')).map((o) => o.textContent);
    expect(options).not.toContain('Kadıköy Şubesi');
    expect(options).toContain('Beşiktaş Şubesi');
    expect(options).toContain('Merkez Depo');
  });

  it('handles undefined availableOus safely without throwing', () => {
    render(
      <AbpProvider>
        <CreateStockTransferDrawer
          isOpen={true}
          onClose={vi.fn()}
          sourceOuId="ou-1"
          sourceOuName="Kadıköy Şubesi"
          availableOus={undefined as any}
          onSuccess={vi.fn()}
        />
      </AbpProvider>
    );

    expect(screen.getByText('Yeni Stok Transferi')).toBeInTheDocument();
    expect(screen.getByText('Kadıköy Şubesi')).toBeInTheDocument();
  });

  it('adds ingredient line items and creates transfer draft', async () => {
    const handleSuccess = vi.fn();
    vi.spyOn(stockTransferService, 'create').mockResolvedValue({
      id: 'tr-new',
      transferNumber: 'TR-2026-999',
    } as any);
    vi.spyOn(ingredientService, 'getList').mockResolvedValue({
      totalCount: 2,
      items: mockIngredients as any,
    });

    render(
      <AbpProvider>
        <CreateStockTransferDrawer
          isOpen={true}
          onClose={vi.fn()}
          sourceOuId="ou-1"
          sourceOuName="Kadıköy Şubesi"
          availableOus={mockAvailableOus as any}
          onSuccess={handleSuccess}
        />
      </AbpProvider>
    );

    // Select Target Branch
    const targetSelect = screen.getByLabelText(/Varış Şubesi/i);
    fireEvent.change(targetSelect, { target: { value: 'ou-2' } });

    // Search and select ingredient
    fireEvent.click(screen.getByRole('button', { name: /Malzeme Seçiniz/i }));
    fireEvent.change(screen.getByPlaceholderText('Ara...'), { target: { value: 'Un' } });
    fireEvent.click(await screen.findByText('Un (Baklavalık) (ING-UN) — [kg]'));

    // Click Add Line Button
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
