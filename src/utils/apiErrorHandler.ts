import { getApiErrorMessage } from '../api/apiErrorCatalog';

export interface ParsedApiError {
  title: string;
  message: string;
  statusCode?: number;
  code?: string;
  validationErrors?: Array<{ message: string; members: string[] }>;
}

export function parseApiError(
  error: any,
  fallbackMessage = 'İşlem gerçekleştirilirken beklenmeyen bir sorun oluştu.'
): ParsedApiError {
  if (!error) {
    return {
      title: 'Hata Oluştu',
      message: fallbackMessage,
    };
  }

  // Network / Connection Error
  if (
    error.code === 'ERR_NETWORK' ||
    error.message === 'Network Error' ||
    (error.name === 'AxiosError' && !error.response)
  ) {
    return {
      title: 'Ağ Bağlantı Hatası',
      message: 'Sunucuya ulaşılamıyor. Lütfen internet bağlantınızı kontrol edip tekrar deneyin.',
    };
  }

  // Timeout Error
  if (error.code === 'ECONNABORTED' || (error.message && error.message.includes('timeout'))) {
    return {
      title: 'İstek Zaman Aşımına Uğradı',
      message: 'Sunucudan yanıt alınamadı. Lütfen birkaç saniye sonra tekrar deneyin.',
    };
  }

  const statusCode = error?.response?.status || error?.status;
  const data = error?.response?.data || error?.data;

  // Extract ABP Error details if present
  const abpError = data?.error;
  const abpCode = abpError?.code || data?.code || error?.code;
  const rawMessage = abpError?.message || data?.message || (typeof data === 'string' ? data : undefined);
  const rawDetails = abpError?.details || data?.details;

  // Extract validation errors from backend if present
  let validationMessage: string | undefined;
  if (abpError?.validationErrors && Array.isArray(abpError.validationErrors) && abpError.validationErrors.length > 0) {
    const fieldErrors = abpError.validationErrors
      .map((v: any) => v.message || (Array.isArray(v.members) ? v.members.join(', ') : ''))
      .filter(Boolean);
    if (fieldErrors.length > 0) {
      validationMessage = fieldErrors.join(' • ');
    }
  }

  // Determine title based on error code or status code
  const getTitle = (defaultTitle: string): string => {
    if (abpCode === 'DuplicateProductCode' || abpCode === 'App:Product:DuplicateCode') {
      return 'Mükerrer Ürün Kodu';
    }
    if (abpCode === 'DuplicateCategoryCode' || abpCode === 'App:Category:DuplicateCode') {
      return 'Mükerrer Kategori Kodu';
    }
    if (abpCode === 'DuplicateSupplierCode' || abpCode === 'App:Supplier:DuplicateCode') {
      return 'Mükerrer Tedarikçi Kodu';
    }
    if (abpCode === 'DuplicateSupplierTaxNumber' || abpCode === 'App:Supplier:DuplicateTaxNumber') {
      return 'Mükerrer VKN';
    }
    if (abpCode === 'DuplicateSupplierIdentityNumber' || abpCode === 'App:Supplier:DuplicateIdentityNumber') {
      return 'Mükerrer TCKN';
    }
    if (statusCode === 401) return 'Oturum Süresi Doldu';
    if (statusCode === 403) return 'Yetkisiz Erişim';
    if (statusCode === 404) return 'Kayıt Bulunamadı';
    if (statusCode === 400 || statusCode === 422) return 'Geçersiz İstek';
    if (statusCode === 409) return 'Çakışma Hatası';
    if (typeof statusCode === 'number' && statusCode >= 500) return 'Sunucu Hatası (5xx)';
    return defaultTitle;
  };

  // 1. Prioritize backend-provided localized error messages
  const backendMessage =
    validationMessage ||
    (rawMessage && typeof rawMessage === 'string' && rawMessage.trim() ? rawMessage.trim() : undefined) ||
    (rawDetails && typeof rawDetails === 'string' && rawDetails.trim() ? rawDetails.trim() : undefined);

  if (backendMessage) {
    return {
      title: getTitle('İşlem Tamamlanamadı'),
      message: backendMessage,
      statusCode,
      code: abpCode,
      validationErrors: abpError?.validationErrors,
    };
  }

  // 2. Fallback to known business codes when backend did not send a specific localized message
  if (abpCode === 'DuplicateProductCode' || abpCode === 'App:Product:DuplicateCode') {
    return {
      title: 'Mükerrer Ürün Kodu',
      message: 'Bu ürün kodu başka bir ürün tarafından kullanılmaktadır. Lütfen farklı bir kod girin.',
      statusCode,
      code: abpCode,
    };
  }

  if (abpCode === 'DuplicateCategoryCode' || abpCode === 'App:Category:DuplicateCode') {
    return {
      title: 'Mükerrer Kategori Kodu',
      message: 'Bu kategori kodu başka bir kategori tarafından kullanılmaktadır. Lütfen farklı bir kod girin.',
      statusCode,
      code: abpCode,
    };
  }

  // 3. Fallback to catalog error message if code exists in catalog
  const catalogMessage = getApiErrorMessage(abpCode);
  if (catalogMessage) {
    return {
      title: getTitle('İşlem Tamamlanamadı'),
      message: catalogMessage,
      statusCode,
      code: abpCode,
      validationErrors: abpError?.validationErrors,
    };
  }

  // 4. Fallback by HTTP status code
  switch (statusCode) {
    case 401:
      return {
        title: 'Oturum Süresi Doldu',
        message: 'Oturumunuzun süresi dolmuş. Lütfen sayfayı yenileyin veya tekrar giriş yapın.',
        statusCode: 401,
      };

    case 403:
      return {
        title: 'Yetkisiz Erişim',
        message: 'Bu verileri görüntülemek veya işlemi gerçekleştirmek için yetkiniz bulunmamaktadır.',
        statusCode: 403,
      };

    case 404:
      return {
        title: 'Kayıt Bulunamadı',
        message: 'İstediğiniz kayıt veya kaynak sunucuda bulunamadı.',
        statusCode: 404,
      };

    case 400:
    case 422:
      return {
        title: 'Geçersiz İstek',
        message: 'Gönderilen veriler doğrulanamadı. Lütfen alanları kontrol edin.',
        statusCode,
        code: abpCode,
        validationErrors: abpError?.validationErrors,
      };

    case 409:
      return {
        title: 'Çakışma Hatası',
        message: 'Bu işlem başka bir kayıtla çakışmaktadır.',
        statusCode: 409,
        code: abpCode,
      };

    default:
      if (typeof statusCode === 'number' && statusCode >= 500) {
        return {
          title: 'Sunucu Hatası (5xx)',
          message: 'Sunucu tarafında bir hata oluştu. Lütfen bir süre sonra tekrar deneyin veya sistem yöneticisine başvurun.',
          statusCode,
          code: abpCode,
        };
      }
      break;
  }

  return {
    title: getTitle('Hata Oluştu'),
    message: error?.message || fallbackMessage,
    statusCode,
    code: abpCode,
  };
}

export default parseApiError;
