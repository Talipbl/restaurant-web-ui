import React from 'react';
import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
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
});
