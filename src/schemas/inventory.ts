import { z } from 'zod';

export const ingredientSchema = z.object({
  name: z.string().min(2, 'Hammadde adı en az 2 karakter olmalıdır.'),
  code: z.string().min(1, 'Hammadde kodu gereklidir.'),
  unit: z.string().min(1, 'Birim seçimi gereklidir (kg, g, litre, ml, adet).'),
  unitCost: z.number().min(0, 'Birim maliyeti 0 veya daha büyük olmalıdır.'),
  currentStock: z.number().default(0),
  reorderPoint: z.number().min(0, 'Kritik stok seviyesi 0 veya daha büyük olmalıdır.'),
});

export type IngredientFormValues = z.infer<typeof ingredientSchema>;

export const stockTransferSchema = z.object({
  sourceOrganizationUnitId: z.string().min(1, 'Kaynak şube gereklidir.'),
  targetOrganizationUnitId: z.string().min(1, 'Hedef şube gereklidir.'),
  notes: z.string().optional(),
  items: z.array(
    z.object({
      ingredientId: z.string().min(1, 'Hammadde seçilmelidir.'),
      quantity: z.number().gt(0, 'Miktar 0\'dan büyük olmalıdır.'),
    })
  ).min(1, 'En az 1 transfer kalemi gereklidir.'),
});

export type StockTransferFormValues = z.infer<typeof stockTransferSchema>;
