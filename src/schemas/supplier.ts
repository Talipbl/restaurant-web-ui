import { z } from 'zod';

/**
 * Tedarikçi oluşturma ve düzenleme formları için Zod şeması.
 *
 * Kısıtlamalar:
 * - Firma Ünvanı: zorunlu, min 2 max 200 karakter.
 * - Tedarikçi Kodu: zorunlu oluşturmada; alfanümerik, max 50 karakter.
 * - identityNumber: 10 haneli VKN veya 11 haneli TCKN; API'nin zorunlu tek kimlik alanı.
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

  identityNumber: z
    .string()
    .regex(/^\d{10}(\d)?$/, 'VKN 10, TCKN 11 haneli rakamdan oluşmalıdır.'),

  taxOffice: z
    .string()
    .max(100, 'Vergi dairesi en fazla 100 karakter olabilir.')
    .optional()
    .nullable()
    .or(z.literal('')),

  contactPerson: z
    .string()
    .max(150, 'Yetkili kişi adı en fazla 150 karakter olabilir.')
    .optional()
    .nullable()
    .or(z.literal('')),

  phoneNumber: z
    .string()
    .max(30, 'Telefon en fazla 30 karakter olabilir.')
    .optional()
    .nullable()
    .or(z.literal('')),

  email: z
    .union([
      z.string().email('Geçerli bir e-posta adresi giriniz.').max(256, 'E-posta en fazla 256 karakter olabilir.'),
      z.literal(''),
    ])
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
