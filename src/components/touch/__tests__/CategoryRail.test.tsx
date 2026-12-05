import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import CategoryRail, { type CategoryRailItem } from '../CategoryRail';

const mockCategories: CategoryRailItem[] = [
  { id: 'cat-1', name: 'İçecekler', count: 12, colorIndex: 1 },
  { id: 'cat-2', name: 'Burgerler', count: 8, colorIndex: 4 },
  { id: 'cat-3', name: 'Tatlılar', count: 5, colorIndex: 5 },
];

describe('CategoryRail Component', () => {
  it('renders vertical list with category dots and item counts', () => {
    render(
      <CategoryRail
        categories={mockCategories}
        selectedId="cat-1"
        onSelect={vi.fn()}
        orientation="vertical"
      />
    );

    expect(screen.getByText('İçecekler')).toBeInTheDocument();
    expect(screen.getByText('Burgerler')).toBeInTheDocument();
    expect(screen.getByText('Tatlılar')).toBeInTheDocument();
    expect(screen.getByText('12')).toBeInTheDocument();

    const selectedItem = screen.getByTestId('category-rail-item-cat-1');
    expect(selectedItem).toHaveClass('active');
  });

  it('renders horizontal chip strip with category chips', () => {
    render(
      <CategoryRail
        categories={mockCategories}
        selectedId="cat-2"
        onSelect={vi.fn()}
        orientation="horizontal"
      />
    );

    const chip = screen.getByTestId('category-rail-chip-cat-2');
    expect(chip).toBeInTheDocument();
    expect(chip).toHaveClass('active');
  });

  it('calls onSelect when an item is clicked in vertical mode', () => {
    const handleSelect = vi.fn();
    render(
      <CategoryRail
        categories={mockCategories}
        selectedId="cat-1"
        onSelect={handleSelect}
        orientation="vertical"
      />
    );

    fireEvent.click(screen.getByTestId('category-rail-item-cat-2'));
    expect(handleSelect).toHaveBeenCalledWith('cat-2');
  });

  it('renders "all" option when showAllOption is enabled', () => {
    const handleSelect = vi.fn();
    render(
      <CategoryRail
        categories={mockCategories}
        selectedId={null}
        onSelect={handleSelect}
        orientation="vertical"
        showAllOption={true}
        allOptionLabel="Tüm Ürünler"
      />
    );

    const allBtn = screen.getByTestId('category-rail-item-ALL');
    expect(allBtn).toBeInTheDocument();
    expect(allBtn).toHaveClass('active');
    fireEvent.click(allBtn);
    expect(handleSelect).toHaveBeenCalledWith('ALL');
  });
});
