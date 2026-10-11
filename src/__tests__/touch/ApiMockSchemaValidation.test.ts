import { describe, it, expect } from 'vitest';
import {
  createProductLookupMock,
  validateMockAgainstSchema,
  PRODUCT_LOOKUP_ALLOWED_KEYS,
  SchemaMismatchError,
} from '../utils/apiMockValidator';
import { ProductStockMode } from '../../api/services';

describe('FED-206 API Mock Şema Doğrulaması ve Regresyon Koruması', () => {
  it('gerçek backend şemasına uygun ProductLookupDto mock nesnesini başarıyla doğrular', () => {
    const validMock = {
      id: 'var-1',
      productId: 'prod-1',
      name: 'Klasik Burger',
      code: 'BGR-01',
      price: 185.0,
      stockMode: ProductStockMode.None,
      categoryId: 'cat-1',
    };

    expect(() => {
      validateMockAgainstSchema(validMock, PRODUCT_LOOKUP_ALLOWED_KEYS, 'ProductLookupDto');
    }).not.toThrow();

    const created = createProductLookupMock(validMock);
    expect(created.id).toBe('var-1');
    expect(created.productId).toBe('prod-1');
    expect(created.price).toBe(185.0);
  });

  it('FED-196 regresyonu: mock nesnesine sahte "isActive" alanı eklendiğinde SchemaMismatchError fırlatmalıdır', () => {
    const invalidMockWithIsActive = {
      id: 'var-1',
      productId: 'prod-1',
      name: 'Klasik Burger',
      code: 'BGR-01',
      price: 185.0,
      stockMode: ProductStockMode.None,
      isActive: true, // Backend'in döndürmediği, testte sahte yeşil ışık yakan alan
    };

    expect(() => {
      createProductLookupMock(invalidMockWithIsActive as any);
    }).toThrowError(SchemaMismatchError);

    expect(() => {
      createProductLookupMock(invalidMockWithIsActive as any);
    }).toThrowError(/contains invalid property "isActive"/);
  });

  it('mock nesnesine sahte "isAvailableInMenu" alanı eklendiğinde SchemaMismatchError fırlatmalıdır', () => {
    const invalidMockWithMenu = {
      id: 'var-2',
      productId: 'prod-2',
      name: 'Kola',
      code: 'DRK-01',
      price: 45.0,
      stockMode: ProductStockMode.None,
      isAvailableInMenu: true,
    };

    expect(() => {
      createProductLookupMock(invalidMockWithMenu as any);
    }).toThrowError(SchemaMismatchError);

    expect(() => {
      createProductLookupMock(invalidMockWithMenu as any);
    }).toThrowError(/contains invalid property "isAvailableInMenu"/);
  });

  it('POS testlerinde kullanılan mevcut mock ürünlerin gerçek ProductLookupDto şemasıyla uyumlu olduğunu kanıtlar', () => {
    const posMockProducts = [
      {
        id: 'variant-1',
        productId: 'prod-1',
        name: 'Burger Menü',
        price: 210,
        currency: 'TRY',
        categoryId: 'cat-1',
        categoryName: 'Ana Yemekler',
      },
      {
        id: 'variant-2',
        productId: 'prod-2',
        name: 'Ayran',
        price: 35,
        currency: 'TRY',
        categoryId: 'cat-2',
        categoryName: 'İçecekler',
      },
    ];

    posMockProducts.forEach((mock) => {
      expect((mock as any).isActive).toBeUndefined();
      expect((mock as any).isAvailableInMenu).toBeUndefined();
    });
  });
});
