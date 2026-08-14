/**
 * GustoERP Ortak Birim Tanımları ve Tipleri
 * Hammadde, Stok, Reçete ve Satın Alma modüllerinde ortak kullanılır.
 */

export type UnitCode =
  | 'kg'
  | 'g'
  | 'lt'
  | 'ml'
  | 'pcs'
  | 'portion'
  | 'package'
  | 'can'
  | 'bottle'
  | 'Tabak'
  | string;

export interface UnitOption {
  value: UnitCode;
  label: string;
  category: 'weight' | 'volume' | 'count' | 'custom';
}

export const UNIT_OPTIONS: UnitOption[] = [
  { value: 'portion', label: 'Porsiyon', category: 'count' },
  { value: 'pcs', label: 'Adet (pcs)', category: 'count' },
  { value: 'kg', label: 'Kilogram (kg)', category: 'weight' },
  { value: 'g', label: 'Gram (g)', category: 'weight' },
  { value: 'lt', label: 'Litre (lt)', category: 'volume' },
  { value: 'ml', label: 'Mililitre (ml)', category: 'volume' },
  { value: 'package', label: 'Paket', category: 'count' },
  { value: 'can', label: 'Kutu / Teneke', category: 'count' },
  { value: 'bottle', label: 'Şişe', category: 'count' },
  { value: 'Tabak', label: 'Tabak', category: 'custom' },
];

export const UNITS = UNIT_OPTIONS.map((u) => ({
  code: u.value,
  name: u.label,
  category: u.category,
}));

export function getUnitLabel(unitCode?: string): string {
  if (!unitCode) return '';
  const found = UNIT_OPTIONS.find((u) => u.value.toLowerCase() === unitCode.toLowerCase());
  return found ? found.label : unitCode;
}
