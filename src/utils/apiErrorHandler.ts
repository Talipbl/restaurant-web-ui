export interface ParsedApiError {
  title: string;
  message: string;
  statusCode?: number;
  code?: string;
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
    error.name === 'AxiosError' && !error.response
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
  const abpCode = abpError?.code || data?.code;
  const abpMessage = abpError?.message || data?.message;
  const abpDetails = abpError?.details || data?.details;

  // Known ABP Business error codes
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

  // Map by HTTP status code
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
        message: abpMessage || 'İstediğiniz kayıt veya kaynak sunucuda bulunamadı.',
        statusCode: 404,
      };

    case 400:
    case 422: {
      let validationMsg = abpDetails || abpMessage;
      if (abpError?.validationErrors && Array.isArray(abpError.validationErrors)) {
        const fieldErrors = abpError.validationErrors
          .map((v: any) => v.message || v.members?.join(', '))
          .filter(Boolean);
        if (fieldErrors.length > 0) {
          validationMsg = fieldErrors.join(' • ');
        }
      }
      return {
        title: 'Geçersiz İstek',
        message: validationMsg || 'Gönderilen veriler doğrulanamadı. Lütfen alanları kontrol edin.',
        statusCode,
        code: abpCode,
      };
    }

    case 409:
      return {
        title: 'Çakışma Hatası',
        message: abpMessage || 'Bu işlem başka bir kayıtla çakışmaktadır.',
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
    title: 'Hata Oluştu',
    message: abpMessage || error?.message || fallbackMessage,
    statusCode,
    code: abpCode,
  };
}

export default parseApiError;
