import { z } from 'zod';

/**
 * Tedarikçi oluşturma ve düzenleme formları için Zod şeması.
 *
 * Kısıtlamalar:
 * - Firma Ünvanı: zorunlu, min 2 max 200 karakter.
 * - Tedarikçi Kodu: zorunlu oluşturmada; alfanümerik, max 50 karakter.
 * - taxNumber (VKN): 10 hane rakam (şirket mükellef).
 * - identityNumber (TCKN): 11 hane rakam (bireysel mükellef).
 * - İkisi birden girilmişse her biri kendi validasyonuna tabidir.
 * - E-posta: opsiyonel, geçerli format.
 */
export const supplierSchema = z.object({
  title: z
    .string()
    .min(2, 'Firma ünvanı en az 2 karakter olmalıdır.')
    .max(200, 'Firma ünvanı en fazla 200 karakter olabilir.'),

  code: z
    .string()
    .min(1, 'Tedarikçi kodu zorunludur.')
    .max(50, 'Tedarikçi kodu en fazla 50 karakter olabilir.')
    .regex(/^[A-Za-z0-9_-]+$/, 'Kod yalnızca harf, rakam, alt çizgi ve tire içerebilir.'),

  taxNumber: z
    .string()
    .regex(/^\d{10}$/, 'VKN 10 haneli rakamdan oluşmalıdır.')
    .optional()
    .nullable()
    .or(z.literal('')),

  identityNumber: z
    .string()
    .regex(/^\d{11}$/, 'TCKN 11 haneli rakamdan oluşmalıdır.')
    .optional()
    .nullable()
    .or(z.literal('')),

  taxOffice: z
    .string()
    .max(100, 'Vergi dairesi en fazla 100 karakter olabilir.')
    .optional()
    .nullable()
    .or(z.literal('')),

  contactName: z
    .string()
    .max(150, 'Yetkili kişi adı en fazla 150 karakter olabilir.')
    .optional()
    .nullable()
    .or(z.literal('')),

  phone: z
    .string()
    .max(30, 'Telefon en fazla 30 karakter olabilir.')
    .optional()
    .nullable()
    .or(z.literal('')),

  email: z
    .union([z.string().email('Geçerli bir e-posta adresi giriniz.'), z.literal('')])
    .optional()
    .nullable(),

  address: z
    .string()
    .max(500, 'Adres en fazla 500 karakter olabilir.')
    .optional()
    .nullable()
    .or(z.literal('')),

  description: z
    .string()
    .max(1000, 'Açıklama en fazla 1000 karakter olabilir.')
    .optional()
    .nullable()
    .or(z.literal('')),
});

/** Düzenleme formunda kod alanı salt-okunurdur; mevcut kod gönderilebilir veya opsiyonel kalabilir. */
export const supplierUpdateSchema = supplierSchema.extend({
  code: z.string().optional().nullable().or(z.literal('')),
});

export type SupplierFormValues = z.infer<typeof supplierSchema>;
export type SupplierUpdateFormValues = z.infer<typeof supplierUpdateSchema>;
