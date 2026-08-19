export const ALLERGEN_OPTIONS = [
  { value: 'Gluten', label: 'Gluten' },
  { value: 'Crustaceans', label: 'Kabuklular (Karides, Yengeç vb.)' },
  { value: 'Eggs', label: 'Yumurta' },
  { value: 'Fish', label: 'Balık' },
  { value: 'Peanuts', label: 'Fıstık / Yer Fıstığı' },
  { value: 'Soybeans', label: 'Soya' },
  { value: 'Milk', label: 'Süt ve Süt Ürünleri (Laktoz)' },
  { value: 'Nuts', label: 'Ağaç Fıstıkları (Ceviz, Fındık, Badem vb.)' },
  { value: 'Celery', label: 'Kereviz' },
  { value: 'Mustard', label: 'Hardal' },
  { value: 'Sesame', label: 'Susam' },
  { value: 'Sulphites', label: 'Kükürt Dioksit / Sülfitler' },
  { value: 'Lupin', label: 'Acı Bakla' },
  { value: 'Molluscs', label: 'Yumuşakçalar (Ahtapot, Kalamar vb.)' },
] as const;

export type AllergenCode = (typeof ALLERGEN_OPTIONS)[number]['value'];

export function getAllergenLabel(value: string): string {
  return ALLERGEN_OPTIONS.find((allergen) => allergen.value === value)?.label ?? value;
}
