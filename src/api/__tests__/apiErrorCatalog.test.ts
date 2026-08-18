import { describe, expect, it } from 'vitest';
import { getApiErrorMessage } from '../apiErrorCatalog';
import { parseApiError } from '../../utils/apiErrorHandler';

describe('API error message catalog and handler', () => {
  it('maps backend business codes to a stable fallback user message', () => {
    expect(getApiErrorMessage('Product:CannotDeleteLastVariant')).toBe('Ürünün son varyantı silinemez.');
  });

  it('maps forbidden responses to the standard permission message', () => {
    expect(getApiErrorMessage('AUTH_FORBIDDEN')).toBe('Bu işlem için yetkiniz bulunmamaktadır.');
  });

  it('parseApiError prioritizes backend localized message directly', () => {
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

  it('parseApiError falls back to catalog when backend message is omitted', () => {
    const parsed = parseApiError({
      response: {
        status: 409,
        data: { error: { code: 'Product:CannotDeleteLastVariant' } },
      },
    });

    expect(parsed).toMatchObject({
      code: 'Product:CannotDeleteLastVariant',
      message: 'Ürünün son varyantı silinemez.',
    });
  });

  it('parseApiError surfaces backend validation error messages', () => {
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
});
