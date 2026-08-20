import { describe, expect, it } from 'vitest';
import { parseApiError } from '../../utils/apiErrorHandler';

describe('API Error Handler (parseApiError)', () => {
  it('prioritizes backend localized message directly', () => {
    const parsed = parseApiError({
      response: {
        status: 409,
        data: { error: { code: 'Order:RequiredModifierGroupNotSelected', message: 'Lütfen sos seçimi yapınız.' } },
      },
    });

    expect(parsed).toMatchObject({
      code: 'Order:RequiredModifierGroupNotSelected',
      message: 'Lütfen sos seçimi yapınız.',
    });
  });

  it('surfaces backend validation error messages', () => {
    const parsed = parseApiError({
      response: {
        status: 400,
        data: {
          error: {
            code: 'App:ValidationFailed',
            validationErrors: [
              { message: 'Fiyat 0 dan büyük olmalıdır.', members: ['price'] },
            ],
          },
        },
      },
    });

    expect(parsed).toMatchObject({
      message: 'Fiyat 0 dan büyük olmalıdır.',
    });
  });

  it('correctly handles DuplicateSupplierVknTckn with backend localized message', () => {
    const parsed = parseApiError({
      response: {
        status: 403,
        data: {
          error: {
            code: 'Inventory:DuplicateSupplierVknTckn',
            message: "'11111111111' VKN/TCKN'li tedarikçi zaten mevcut",
          },
        },
      },
    });

    expect(parsed).toMatchObject({
      code: 'Inventory:DuplicateSupplierVknTckn',
      message: "'11111111111' VKN/TCKN'li tedarikçi zaten mevcut",
      statusCode: 403,
    });
  });

  it('falls back to status code messages when backend message is missing', () => {
    const forbiddenParsed = parseApiError({
      response: {
        status: 403,
      },
    });
    expect(forbiddenParsed.message).toBe('Bu verileri görüntülemek veya işlemi gerçekleştirmek için yetkiniz bulunmamaktadır.');

    const notFoundParsed = parseApiError({
      response: {
        status: 404,
      },
    });
    expect(notFoundParsed.message).toBe('İstediğiniz kayıt veya kaynak sunucuda bulunamadı.');
  });
});
