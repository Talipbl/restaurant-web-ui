import { z } from 'zod';

export const ingredientSchema = z.object({
  name: z
    .string()
    .min(2, 'Hammadde adı en az 2 karakter olmalıdır.')
    .max(200, 'Hammadde adı en fazla 200 karakter olabilir.'),
  code: z
    .string()
    .max(50, 'Hammadde kodu en fazla 50 karakter olabilir.')
    .regex(/^[A-Za-z0-9_-]*$/, 'Kod yalnızca harf, rakam, alt çizgi (_) ve tire (-) içerebilir.')
    .optional()
    .nullable()
    .or(z.literal('')),
  baseUnitCode: z
    .string()
    .min(1, 'Ana birim seçimi gereklidir.')
    .max(10, 'Birim kodu en fazla 10 karakter olabilir.'),
  unitCost: z
    .number({ invalid_type_error: 'Birim maliyeti sayısal olmalıdır.' })
    .min(0, 'Birim maliyeti negatif olamaz.'),
  currency: z.string().default('TRY'),
  currentStock: z.number().optional().default(0),
  reorderPoint: z
    .number({ invalid_type_error: 'Yeniden sipariş noktası sayısal olmalıdır.' })
    .min(0, 'Yeniden sipariş noktası negatif olamaz.'),
  targetStockLevel: z
    .number({ invalid_type_error: 'Hedef stok sayısal olmalıdır.' })
    .min(0, 'Hedef stok negatif olamaz.')
    .optional()
    .nullable(),
  leadTimeDays: z
    .number({ invalid_type_error: 'Tedarik süresi sayısal olmalıdır.' })
    .min(0, 'Tedarik süresi negatif olamaz.')
    .optional()
    .nullable(),
  wastePercentage: z
    .number({ invalid_type_error: 'Fire oranı sayısal olmalıdır.' })
    .min(0, 'Fire oranı en az %0 olabilir.')
    .max(100, 'Fire oranı en fazla %100 olabilir.')
    .optional()
    .nullable(),
  description: z
    .string()
    .max(1000, 'Açıklama en fazla 1000 karakter olabilir.')
    .optional()
    .nullable(),
  preferredSupplierId: z.string().optional().nullable(),
  allergenNames: z.array(z.string()).optional().default([]),
  caloriesPerBaseUnit: z.number().min(0, 'Kalori negatif olamaz.').optional().nullable(),
  proteinPerBaseUnit: z.number().min(0, 'Protein negatif olamaz.').optional().nullable(),
  carbsPerBaseUnit: z.number().min(0, 'Karbonhidrat negatif olamaz.').optional().nullable(),
  fatPerBaseUnit: z.number().min(0, 'Yağ negatif olamaz.').optional().nullable(),
  allergens: z.array(z.string()).optional().default([]),
  calories: z.number().min(0, 'Kalori negatif olamaz.').optional().nullable(),
  protein: z.number().min(0, 'Protein negatif olamaz.').optional().nullable(),
  carbohydrates: z.number().min(0, 'Karbonhidrat negatif olamaz.').optional().nullable(),
  fat: z.number().min(0, 'Yağ negatif olamaz.').optional().nullable(),
  organizationUnitIds: z.array(z.string()).optional().default([]),
});

export type IngredientFormValues = z.infer<typeof ingredientSchema>;

export const ingredientUnitConversionSchema = z
  .object({
    fromUnitCode: z.string().min(1, 'Kaynak birim gereklidir.').max(10, 'Kaynak birim en fazla 10 karakter olabilir.'),
    toUnitCode: z.string().min(1, 'Hedef birim gereklidir.').max(10, 'Hedef birim en fazla 10 karakter olabilir.'),
    conversionFactor: z
      .number({ invalid_type_error: 'Dönüşüm çarpanı sayısal olmalıdır.' })
      .gt(0, 'Dönüşüm çarpanı 0\'dan büyük olmalıdır.'),
    isForPurchase: z.boolean().optional().default(true),
    isForRecipe: z.boolean().optional().default(true),
  })
  .refine((data) => data.fromUnitCode.trim().toLowerCase() !== data.toUnitCode.trim().toLowerCase(), {
    message: 'Alternatif birim ana birimle aynı olamaz.',
    path: ['fromUnitCode'],
  });

export type IngredientUnitConversionFormValues = z.infer<typeof ingredientUnitConversionSchema>;

export const stockTransferSchema = z.object({
  sourceOrganizationUnitId: z.string().min(1, 'Kaynak şube gereklidir.'),
  targetOrganizationUnitId: z.string().min(1, 'Hedef şube gereklidir.'),
  notes: z.string().max(500, 'Not en fazla 500 karakter olabilir.').optional(),
  items: z
    .array(
      z.object({
        ingredientId: z.string().min(1, 'Hammadde seçilmelidir.'),
        quantity: z.number().gt(0, 'Miktar 0\'dan büyük olmalıdır.'),
      })
    )
    .min(1, 'En az 1 transfer kalemi gereklidir.'),
});

export type StockTransferFormValues = z.infer<typeof stockTransferSchema>;

export const stockTransactionFormSchema = z
  .object({
    ingredientDefinitionId: z.string().min(1, 'Hammadde seçimi zorunludur.'),
    type: z.number({ required_error: 'İşlem tipi seçilmelidir.' }),
    quantity: z
      .number({ invalid_type_error: 'Miktar sayısal bir değer olmalıdır.' })
      .refine((val) => val !== 0, 'Miktar sıfır olamaz.'),
    unitCode: z.string().min(1, 'Birim seçimi zorunludur.'),
    unitCost: z
      .number({ invalid_type_error: 'Birim maliyeti sayısal olmalıdır.' })
      .min(0, 'Birim maliyeti 0 veya daha büyük olmalıdır.')
      .optional()
      .nullable(),
    referenceType: z.string().max(100, 'Referans türü en fazla 100 karakter olabilir.').optional().nullable(),
    referenceNumber: z.string().max(100, 'Referans numarası en fazla 100 karakter olabilir.').optional().nullable(),
    batchNumber: z.string().max(100, 'Parti numarası en fazla 100 karakter olabilir.').optional().nullable(),
    expirationDate: z.string().optional().nullable(),
    note: z.string().max(500, 'Not en fazla 500 karakter olabilir.').optional().nullable(),
    adjustmentDirection: z.enum(['increase', 'decrease']).optional().default('increase'),
  })
  .refine(
    (data) => {
      // If expirationDate is provided and not empty, batchNumber must be provided
      if (data.expirationDate && data.expirationDate.trim() !== '') {
        return Boolean(data.batchNumber && data.batchNumber.trim() !== '');
      }
      return true;
    },
    {
      message: 'SKT girildiğinde Parti (Lot) Numarası zorunludur.',
      path: ['batchNumber'],
    }
  );

export type StockTransactionFormValues = z.infer<typeof stockTransactionFormSchema>;
