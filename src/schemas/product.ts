import { z } from 'zod';

export const productSchema = z.object({
  name: z.string().min(2, 'Ürün adı en az 2 karakter olmalıdır.'),
  code: z.string().min(1, 'Ürün kodu gereklidir.'),
  price: z.number().min(0, 'Fiyat 0 veya daha büyük olmalıdır.'),
  categoryId: z.string().min(1, 'Kategori seçimi gereklidir.'),
  description: z.string().optional(),
  imageUrl: z.string().optional(),
  isAvailable: z.boolean().default(true),
});

export type ProductFormValues = z.infer<typeof productSchema>;

export const categorySchema = z.object({
  name: z.string().min(2, 'Kategori adı en az 2 karakter olmalıdır.'),
  code: z.string().min(1, 'Kategori kodu gereklidir.'),
  sortOrder: z.number().default(0),
  icon: z.string().optional(),
});

export type CategoryFormValues = z.infer<typeof categorySchema>;
