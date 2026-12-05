import { z } from 'zod';

export const supplierIngredientSchema = z
  .object({
    supplierId: z.string().min(1, 'Lütfen tedarikçi seçiniz.'),
    ingredientDefinitionId: z.string().min(1, 'Lütfen malzeme seçiniz.'),
    purchaseUnitCode: z.string().min(1, 'Lütfen alış birimi seçiniz.'),
    unitPrice: z.number({ invalid_type_error: 'Geçerli bir birim fiyat giriniz.' }).min(0, 'Birim fiyat 0 veya daha büyük olmalıdır.'),
    taxRate: z
      .number({ invalid_type_error: 'Geçerli bir KDV oranı giriniz.' })
      .min(0, 'KDV oranı en az %0 olabilir.')
      .max(100, 'KDV oranı en fazla %100 olabilir.'),
    currency: z.string().min(1, 'Lütfen para birimi seçiniz.').default('TRY'),
    validFrom: z.string().min(1, 'Geçerlilik başlangıç tarihi zorunludur.'),
    validTo: z.string().optional().nullable().or(z.literal('')),
    minimumOrderQuantity: z
      .number({ invalid_type_error: 'Minimum sipariş miktarı sayı olmalıdır.' })
      .min(0, 'Minimum sipariş miktarı 0 veya daha büyük olmalıdır.')
      .optional()
      .nullable(),
    leadTimeDays: z
      .number({ invalid_type_error: 'Teslim süresi sayı olmalıdır.' })
      .int('Teslim süresi tam sayı gün olmalıdır.')
      .min(0, 'Teslim süresi 0 veya daha büyük olmalıdır.')
      .optional()
      .nullable(),
    supplierProductCode: z.string().max(100, 'Ürün kodu en fazla 100 karakter olabilir.').optional().nullable().or(z.literal('')),
    isActive: z.boolean().default(true),
  })
  .refine(
    (data) => {
      if (data.validFrom && data.validTo && data.validTo.trim() !== '') {
        return new Date(data.validTo) >= new Date(data.validFrom);
      }
      return true;
    },
    {
      message: 'Geçerlilik bitiş tarihi, başlangıç tarihinden önce olamaz.',
      path: ['validTo'],
    }
  );

export type SupplierIngredientFormValues = z.infer<typeof supplierIngredientSchema>;
