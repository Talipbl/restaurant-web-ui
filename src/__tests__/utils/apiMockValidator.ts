/**
 * API Mock Şema Doğrulayıcısı ve Güvenli Mock Fabrikaları (FED-206)
 * 
 * Testlerde kullanılan sahte verilerin (mock) gerçek backend API DTO şemalarıyla
 * %100 uyumlu olduğunu garanti eder. FED-196'da yaşanan "gerçek API'de olmayan
 * isActive/isAvailableInMenu alanının mock'a eklenip frontend bug'ının testte
 * gizlenmesi" gibi regresyonları engeller.
 */

import { ProductStockMode, type ProductLookupDto } from '../../api/services';

export class SchemaMismatchError extends Error {
  constructor(entityName: string, invalidKey: string, allowedKeys: readonly string[]) {
    super(
      `[SchemaMismatchError] Mock object for "${entityName}" contains invalid property "${invalidKey}" which does not exist in backend API schema!\nAllowed keys: [${allowedKeys.join(', ')}]`
    );
    this.name = 'SchemaMismatchError';
  }
}

/**
 * Verilen mock nesnesinin backend DTO'sunda bulunmayan yabancı alanlar taşıyıp taşımadığını doğrular.
 */
export function validateMockAgainstSchema<T extends Record<string, any>>(
  mock: T,
  allowedKeys: readonly (keyof T | string)[],
  entityName: string
): void {
  const allowedSet = new Set(allowedKeys as string[]);

  for (const key of Object.keys(mock)) {
    if (!allowedSet.has(key)) {
      throw new SchemaMismatchError(entityName, key, allowedKeys as string[]);
    }
  }
}

/**
 * ProductLookupDto için resmi backend API yanıt alanları sözleşmesi
 * (Backend: /api/products/available - şubede satışa açık ürün lookup)
 */
export const PRODUCT_LOOKUP_ALLOWED_KEYS: readonly (keyof ProductLookupDto | string)[] = [
  'id',
  'productId',
  'name',
  'code',
  'price',
  'stockMode',
  'categoryId',
] as const;

/**
 * Şema denetimli ProductLookupDto mock üreticisi
 */
export function createProductLookupMock(data: ProductLookupDto & Record<string, any>): ProductLookupDto {
  validateMockAgainstSchema(data, PRODUCT_LOOKUP_ALLOWED_KEYS, 'ProductLookupDto');
  return {
    id: data.id,
    productId: data.productId,
    name: data.name,
    code: data.code,
    price: data.price,
    stockMode: data.stockMode ?? ProductStockMode.None,
    categoryId: data.categoryId,
  };
}
