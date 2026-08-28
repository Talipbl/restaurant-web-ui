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

  it('shows the server message unchanged for quota and tenant-domain errors', () => {
    const quota = parseApiError(
      {
        response: {
          status: 403,
          data: {
            error: {
              code: 'Shared:Quota:Exceeded',
              message: 'Maximum user quota has been reached.',
            },
          },
        },
      },
      'Could not save.',
    );
    const duplicateDomain = parseApiError(
      {
        response: {
          status: 409,
          data: {
            error: {
              code: 'Shared:TenantDomain:DuplicateHostname',
              message: 'This hostname is already registered to another tenant.',
            },
          },
        },
      },
      'Could not add domain.',
    );

    expect(quota).toMatchObject({
      code: 'Shared:Quota:Exceeded',
      message: 'Maximum user quota has been reached.',
    });
    expect(duplicateDomain).toMatchObject({
      code: 'Shared:TenantDomain:DuplicateHostname',
      message: 'This hostname is already registered to another tenant.',
    });
  });

  it('localizes connection errors when a localizer is supplied', () => {
    const parsed = parseApiError(
      { code: 'ERR_NETWORK' },
      'Fallback',
      (key, fallback) =>
        key === 'NetworkConnectionError' ? 'Network error' : fallback,
    );

    expect(parsed.title).toBe('Network error');
  });
});
