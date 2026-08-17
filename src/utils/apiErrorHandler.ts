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
  const abpCode = abpError?.code || data?.code || error?.code;
  const abpMessage = abpError?.message || data?.message;
  const abpDetails = abpError?.details || data?.details;

  const catalogMessage = getApiErrorMessage(abpCode);
  if (catalogMessage) {
    return {
      title: 'İşlem Tamamlanamadı',
      message: catalogMessage,
      statusCode,
      code: abpCode,
      validationErrors: abpError?.validationErrors,
    };
  }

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

  if (
    abpCode === 'DuplicateSupplierCode' ||
    abpCode === 'App:Supplier:DuplicateCode' ||
    (typeof abpCode === 'string' && abpCode.toLowerCase().includes('supplier') && abpCode.toLowerCase().includes('code'))
  ) {
    return {
      title: 'Mükerrer Tedarikçi Kodu',
      message: 'Bu tedarikçi kodu zaten kullanılmaktadır. Lütfen farklı bir kod girin.',
      statusCode,
      code: abpCode,
    };
  }

  if (
    abpCode === 'DuplicateSupplierTaxNumber' ||
    abpCode === 'App:Supplier:DuplicateTaxNumber' ||
    (typeof abpCode === 'string' && abpCode.toLowerCase().includes('taxnumber'))
  ) {
    return {
      title: 'Mükerrer VKN',
      message: 'Bu VKN başka bir tedarikçi tarafından kullanılmaktadır.',
      statusCode,
      code: abpCode,
    };
  }

  if (
    abpCode === 'DuplicateSupplierIdentityNumber' ||
    abpCode === 'App:Supplier:DuplicateIdentityNumber' ||
    (typeof abpCode === 'string' && abpCode.toLowerCase().includes('identitynumber'))
  ) {
    return {
      title: 'Mükerrer TCKN',
      message: 'Bu TCKN başka bir tedarikçi tarafından kullanılmaktadır.',
      statusCode,
      code: abpCode,
    };
  }

  if (
    abpCode === 'Supplier:HasRelatedRecords' ||
    abpCode === 'App:Supplier:CannotDelete' ||
    (typeof abpCode === 'string' && abpCode.toLowerCase().includes('supplier') && abpCode.toLowerCase().includes('delete'))
  ) {
    return {
      title: 'Tedarikçi Silinemez',
      message: abpMessage || 'Bu tedarikçiye bağlı fiyat listesi veya sipariş kaydı bulunmaktadır. Silmeden önce ilgili kayıtları temizleyiniz.',
      statusCode,
      code: abpCode,
    };
  }

  if (
    abpCode === 'SupplierIngredient:OverlappingValidityPeriod' ||
    abpCode === 'App:SupplierIngredient:OverlappingPeriod' ||
    abpCode === 'App:SupplierIngredient:DateOverlap' ||
    (typeof abpCode === 'string' && abpCode.toLowerCase().includes('overlap'))
  ) {
    return {
      title: 'Geçerlilik Tarihi Çakışması',
      message: abpMessage || 'Bu tedarikçi ve malzeme için girilen tarih aralığı mevcut başka bir fiyat tanımıyla çakışmaktadır.',
      statusCode,
      code: abpCode,
    };
  }

  if (
    abpCode === 'SupplierIngredient:InvalidPurchaseUnit' ||
    abpCode === 'App:SupplierIngredient:UnitNotAllowed'
  ) {
    return {
      title: 'Geçersiz Alış Birimi',
      message: abpMessage || 'Seçilen alış birimi malzemenin ana birimi veya satın almada kullanılabilir birim dönüşümü olmalıdır.',
      statusCode,
      code: abpCode,
    };
  }

  if (
    abpCode === 'SupplierIngredient:CurrencyMismatch' ||
    abpCode === 'App:SupplierIngredient:CurrencyMismatch'
  ) {
    return {
      title: 'Para Birimi Uyumsuzluğu',
      message: abpMessage || 'Farklı para birimleri arasında doğrudan karşılaştırma yapılamamaktadır.',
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
        validationErrors: abpError?.validationErrors,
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
