import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import DataTable from '../DataTable';
import { AbpProvider } from '../../../context/AbpContext';

describe('DataTable resilience', () => {
  it('renders safely when data is an array', () => {
    const data = [
      { id: 1, name: 'Item 1' },
      { id: 2, name: 'Item 2' },
    ];
    render(
      <AbpProvider>
        <DataTable
          data={data}
          columns={[{ key: 'name', title: 'Ad' }]}
          keyExtractor={(item) => item.id}
        />
      </AbpProvider>
    );
    expect(screen.getByText('Item 1')).toBeInTheDocument();
  });

  it('renders safely without throwing when data is undefined or non-array', () => {
    render(
      <AbpProvider>
        <DataTable
          data={undefined as any}
          columns={[{ key: 'name', title: 'Ad' }]}
          keyExtractor={(item: any) => item.id}
        />
      </AbpProvider>
    );
    expect(screen.getByText('Kayıt Bulunamadı')).toBeInTheDocument();
  });

  it('renders safely when data is a paged object { items: [...] }', () => {
    const pagedData = {
      totalCount: 1,
      items: [{ id: 10, name: 'Paged Item' }],
    };
    render(
      <AbpProvider>
        <DataTable
          data={pagedData as any}
          columns={[{ key: 'name', title: 'Ad' }]}
          keyExtractor={(item: any) => item.id}
        />
      </AbpProvider>
    );
    expect(screen.getByText('Paged Item')).toBeInTheDocument();
  });

  it('uses API-provided total count and delegates page changes in server-side mode', () => {
    const onPageChange = vi.fn();
    render(
      <AbpProvider>
        <DataTable
          data={[{ id: 51, name: 'Sunucudan gelen kayıt' }]}
          columns={[{ key: 'name', title: 'Ad' }]}
          keyExtractor={(item) => item.id}
          serverSide={{
            totalCount: 125,
            currentPage: 2,
            pageSize: 50,
            onPageChange,
            onPageSizeChange: vi.fn(),
          }}
        />
      </AbpProvider>
    );

    expect(screen.getByText(/51-100 \/ toplam 125 kayıt/)).toBeInTheDocument();
    fireEvent.click(screen.getByTitle('Sonraki Sayfa'));
    expect(onPageChange).toHaveBeenCalledWith(3);
  });

  it('exposes sortable headers as keyboard-native buttons with sort state', () => {
    render(
      <AbpProvider>
        <DataTable
          data={[
            { id: 1, name: 'B' },
            { id: 2, name: 'A' },
          ]}
          columns={[{ key: 'name', title: 'Ad', sortable: true }]}
          keyExtractor={(item) => item.id}
        />
      </AbpProvider>,
    );

    const sortButton = screen.getByRole('button', { name: 'Ad' });
    expect(sortButton.closest('th')).toHaveAttribute('aria-sort', 'none');
    fireEvent.click(sortButton);
    expect(sortButton.closest('th')).toHaveAttribute('aria-sort', 'ascending');
    expect(screen.getAllByRole('row')[1]).toHaveTextContent('A');
  });
});
