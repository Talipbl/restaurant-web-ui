import { z } from 'zod';

export const productSchema = z
  .object({
    name: z
      .string()
      .min(1, 'Ürün adı boş olamaz.')
      .max(200, 'Ürün adı en fazla 200 karakter olabilir.'),
    code: z
      .string()
      .min(1, 'Ürün kodu boş olamaz.')
      .max(50, 'Ürün kodu en fazla 50 karakter olabilir.')
      .regex(/^[A-Z0-9_-]+$/, 'Ürün kodu yalnızca büyük harf, rakam, alt çizgi (_) ve tire (-) içerebilir.'),
    categoryId: z.string().min(1, 'Lütfen geçerli ve aktif bir kategori seçin.'),
    price: z
      .number({ invalid_type_error: 'Satış fiyatı geçerli bir sayı olmalıdır.' })
      .min(0, 'Satış fiyatı 0 veya daha büyük bir değer olmalıdır.'),
    currency: z.string().max(3, 'Para birimi en fazla 3 karakter olabilir.').default('TRY'),
    unit: z
      .string()
      .min(1, 'Birim boş olamaz.')
      .max(20, 'Birim en fazla 20 karakter olabilir.')
      .default('adet'),
    description: z.string().max(2000, 'Açıklama en fazla 2.000 karakter olabilir.').optional().nullable(),
    imageUrl: z.string().max(500, 'Görsel URL en fazla 500 karakter olabilir.').optional().nullable(),
    isAvailableInMenu: z.boolean().default(true),
    displayOrder: z.number().default(0),
    stockMode: z.number().min(0).max(3).default(0),
    stockIngredientDefinitionId: z.string().optional().nullable(),
    stockQuantity: z.number().optional().nullable(),
    stockUnitCode: z.string().optional().nullable(),
    organizationUnitIds: z.array(z.string()).default([]),
  })
  .superRefine((data, ctx) => {
    if (data.stockMode === 1) {
      if (!data.stockIngredientDefinitionId) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['stockIngredientDefinitionId'],
          message: 'Doğrudan stoktan tüketim için stok malzemesi seçilmesi zorunludur.',
        });
      }
      if (typeof data.stockQuantity !== 'number' || data.stockQuantity <= 0) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['stockQuantity'],
          message: 'Stok tüketim miktarı 0’dan büyük bir sayı olmalıdır.',
        });
      }
      if (!data.stockUnitCode || !data.stockUnitCode.trim()) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['stockUnitCode'],
          message: 'Tüketim birimi seçilmesi zorunludur.',
        });
      }
    }
  });

export type ProductFormValues = z.infer<typeof productSchema>;

export const categorySchema = z.object({
  name: z.string().min(2, 'Kategori adı en az 2 karakter olmalıdır.'),
  code: z.string().min(1, 'Kategori kodu gereklidir.'),
  sortOrder: z.number().default(0),
  icon: z.string().optional(),
});

export type CategoryFormValues = z.infer<typeof categorySchema>;
