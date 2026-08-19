/**
 * GustoERP Ortak Birim Tanımları ve Tipleri
 * Hammadde, Stok, Reçete ve Satın Alma modüllerinde ortak kullanılır.
 */

export enum UnitType {
  Weight = 1,
  Volume = 2,
  Count = 3,
}

export type UnitCode =
  | 'kg'
  | 'g'
  | 'lt'
  | 'ml'
  | 'pcs'
  | 'package'
  | 'btl'
  | 'can'
  | 'portion'
  | string;

export interface UnitOption {
  value: UnitCode;
  label: string;
  unitType: UnitType;
  category: 'weight' | 'volume' | 'count';
}

export const UNIT_OPTIONS: UnitOption[] = [
  { value: 'kg', label: 'Kilogram', unitType: UnitType.Weight, category: 'weight' },
  { value: 'g', label: 'Gram', unitType: UnitType.Weight, category: 'weight' },
  { value: 'lt', label: 'Litre', unitType: UnitType.Volume, category: 'volume' },
  { value: 'ml', label: 'Mililitre', unitType: UnitType.Volume, category: 'volume' },
  { value: 'pcs', label: 'Adet', unitType: UnitType.Count, category: 'count' },
  { value: 'package', label: 'Paket', unitType: UnitType.Count, category: 'count' },
  { value: 'btl', label: 'Şişe', unitType: UnitType.Count, category: 'count' },
  { value: 'can', label: 'Kutu', unitType: UnitType.Count, category: 'count' },
  { value: 'portion', label: 'Porsiyon', unitType: UnitType.Count, category: 'count' },
];

export const UNIT_CODE_ALIASES: Record<string, UnitCode> = {
  adet: 'pcs',
  piece: 'pcs',
  porsiyon: 'portion',
  paket: 'package',
  sise: 'btl',
  şişe: 'btl',
  bottle: 'btl',
  kutu: 'can',
  litre: 'lt',
  liter: 'lt',
  milliliter: 'ml',
  mililitre: 'ml',
  gram: 'g',
  kilogram: 'kg',
};

export function normalizeUnitCode(code?: string): string {
  if (!code) return '';
  const lower = code.trim().toLowerCase();
  return UNIT_CODE_ALIASES[lower] || code.trim();
}

export const UNITS = UNIT_OPTIONS.map((u) => ({
  code: u.value,
  name: u.label,
  unitType: u.unitType,
  category: u.category,
}));

export function getUnitLabel(unitCode?: string): string {
  if (!unitCode) return '';
  const normalized = normalizeUnitCode(unitCode);
  const found = UNIT_OPTIONS.find((u) => u.value.toLowerCase() === normalized.toLowerCase());
  return found ? found.label : unitCode.trim();
}
