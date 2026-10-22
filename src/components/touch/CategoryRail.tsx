import React from 'react';

export interface CategoryRailItem {
  id: string;
  name: string;
  count?: number;
  color?: string;
  colorIndex?: number; // 1 .. 6 (var(--cat-1) .. var(--cat-6))
  icon?: React.ReactNode;
}

export type CategoryRailOrientation = 'auto' | 'vertical' | 'horizontal';

export interface CategoryRailProps {
  categories: CategoryRailItem[];
  selectedId: string | null;
  onSelect: (id: string) => void;
  orientation?: CategoryRailOrientation;
  className?: string;
  showAllOption?: boolean;
  allOptionLabel?: string;
  itemTestIdPrefix?: string;
}

const getCategoryColor = (item: CategoryRailItem, index: number): string => {
  if (item.color) return item.color;
  const colorNum = item.colorIndex || (index % 6) + 1;
  return `var(--cat-${colorNum}, #0284C7)`;
};

export const CategoryRail: React.FC<CategoryRailProps> = ({
  categories,
  selectedId,
  onSelect,
  orientation = 'auto',
  className = '',
  showAllOption = false,
  allOptionLabel = 'Tümü',
  itemTestIdPrefix,
}) => {
  const allItems: CategoryRailItem[] = showAllOption
    ? [{ id: 'ALL', name: allOptionLabel, color: 'var(--cat-1, #0284C7)' }, ...categories]
    : categories;

  const getItemTestId = (id: string) => {
    if (itemTestIdPrefix) {
      return id === 'ALL' ? `${itemTestIdPrefix}all` : `${itemTestIdPrefix}${id}`;
    }
    return `category-rail-item-${id}`;
  };

  const renderVerticalList = () => (
    <nav className="category-rail-vertical" aria-label="Kategoriler (Dikey)">
      {allItems.map((cat, idx) => {
        const isSelected = selectedId === cat.id || (showAllOption && cat.id === 'ALL' && selectedId === null);
        const catColor = getCategoryColor(cat, idx);

        return (
          <button
            key={cat.id}
            type="button"
            className={`category-rail-item-vertical ${isSelected ? 'active' : ''}`}
            onClick={() => onSelect(cat.id)}
            data-testid={getItemTestId(cat.id)}
            aria-current={isSelected ? 'true' : undefined}
          >
            <div className="flex items-center gap-3 truncate">
              {/* Solda Kategori Rengi Noktası */}
              <span
                className="w-3.5 h-3.5 rounded-full shrink-0 shadow-xs"
                style={{ backgroundColor: catColor }}
                data-testid="category-color-dot"
              />
              <span className="truncate">{cat.name}</span>
            </div>

            {/* İsteğe Bağlı Sayaç */}
            {typeof cat.count === 'number' && (
              <span
                className={`text-xs px-2 py-0.5 rounded-full font-bold shrink-0 ${
                  isSelected
                    ? 'bg-white/20 text-white'
                    : 'bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-300'
                }`}
              >
                {cat.count}
              </span>
            )}
          </button>
        );
      })}
    </nav>
  );

  const renderHorizontalStrip = () => (
    <nav className="category-rail-horizontal" aria-label="Kategoriler (Yatay)">
      {allItems.map((cat, idx) => {
        const isSelected = selectedId === cat.id || (showAllOption && cat.id === 'ALL' && selectedId === null);
        const catColor = getCategoryColor(cat, idx);

        return (
          <button
            key={cat.id}
            type="button"
            className={`category-rail-item-horizontal ${isSelected ? 'active' : ''}`}
            onClick={() => onSelect(cat.id)}
            data-testid={`category-rail-chip-${cat.id}`}
            aria-current={isSelected ? 'true' : undefined}
          >
            <span
              className="w-3 h-3 rounded-full shrink-0"
              style={{ backgroundColor: catColor }}
            />
            <span>{cat.name}</span>
            {typeof cat.count === 'number' && (
              <span
                className={`text-xs px-1.5 py-0.2 rounded-full font-bold ml-1 ${
                  isSelected
                    ? 'bg-white/20 text-white'
                    : 'bg-slate-200 dark:bg-slate-700 text-slate-600 dark:text-slate-300'
                }`}
              >
                {cat.count}
              </span>
            )}
          </button>
        );
      })}
    </nav>
  );

  if (orientation === 'vertical') {
    return (
      <div className={`category-rail-container ${className}`} data-testid="category-rail-vertical">
        {renderVerticalList()}
      </div>
    );
  }

  if (orientation === 'horizontal') {
    return (
      <div className={`category-rail-container ${className}`} data-testid="category-rail-horizontal">
        {renderHorizontalStrip()}
      </div>
    );
  }

  // Auto Orientation: Mobil/tablette yatay, terminal/geniş ekranda dikey
  return (
    <div className={`category-rail-container ${className}`} data-testid="category-rail-auto">
      <div className="lg:hidden block">{renderHorizontalStrip()}</div>
      <div className="hidden lg:block">{renderVerticalList()}</div>
    </div>
  );
};

export default CategoryRail;
