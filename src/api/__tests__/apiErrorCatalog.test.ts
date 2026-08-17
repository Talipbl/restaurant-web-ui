import { describe, expect, it } from 'vitest';
import { getApiErrorMessage } from '../apiErrorCatalog';
import { parseApiError } from '../../utils/apiErrorHandler';

describe('API error message catalog', () => {
  it('maps backend business codes to a stable user message', () => {
    expect(getApiErrorMessage('Product:CannotDeleteLastVariant')).toBe('Ürünün son varyantı silinemez.');
  });

  it('parseApiError uses the catalog before the raw backend message', () => {
    const parsed = parseApiError({
      response: {
        status: 409,
        data: { error: { code: 'Order:RequiredModifierGroupNotSelected', message: 'raw backend message' } },
      },
    });

    expect(parsed).toMatchObject({
      code: 'Order:RequiredModifierGroupNotSelected',
      message: 'Zorunlu modifier grubundan seçim yapın.',
    });
  });
});
