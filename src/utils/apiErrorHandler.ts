export interface ParsedApiError {
  title: string;
  message: string;
  statusCode?: number;
  code?: string;
  validationErrors?: Array<{ message: string; members: string[] }>;
}

export type ApiErrorLocalizer = (key: string, fallback: string) => string;

export function parseApiError(
  error: any,
  fallbackMessage = 'İşlem gerçekleştirilirken beklenmeyen bir sorun oluştu.',
  localize?: ApiErrorLocalizer,
): ParsedApiError {
  const t = (key: string, fallback: string) => localize?.(key, fallback) ?? fallback;

  if (!error) {
    return {
      title: t('ErrorOccurred', 'Hata Oluştu'),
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
      title: t('NetworkConnectionError', 'Ağ Bağlantı Hatası'),
      message: t(
        'NetworkConnectionErrorDescription',
        'Sunucuya ulaşılamıyor. Lütfen internet bağlantınızı kontrol edip tekrar deneyin.',
      ),
    };
  }

  // Timeout Error
  if (error.code === 'ECONNABORTED' || (error.message && error.message.includes('timeout'))) {
    return {
      title: t('RequestTimedOut', 'İstek Zaman Aşımına Uğradı'),
      message: t(
        'RequestTimedOutDescription',
        'Sunucudan yanıt alınamadı. Lütfen birkaç saniye sonra tekrar deneyin.',
      ),
    };
  }

  const statusCode = error?.response?.status || error?.status;
  const data = error?.response?.data || error?.data;

  // Extract ABP Error details if present
  const abpError = data?.error;
  const abpCode = abpError?.code || data?.code || error?.code;
  const rawMessage =
    abpError?.message ||
    data?.message ||
    (typeof data === 'string' ? data : undefined) ||
    (error?.message && error.message !== 'Error' && error.message !== '[object Object]' ? error.message : undefined);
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

  // Determine title based on status code
  const getTitle = (defaultTitle: string): string => {
    if (statusCode === 401) return t('SessionExpired', 'Oturum Süresi Doldu');
    if (statusCode === 403) return t('UnauthorizedAccess', 'Yetkisiz Erişim');
    if (statusCode === 404) return t('RecordNotFound', 'Kayıt Bulunamadı');
    if (statusCode === 400 || statusCode === 422) return t('InvalidRequest', 'Geçersiz İstek');
    if (statusCode === 409) return t('ConflictError', 'Çakışma Hatası');
    if (typeof statusCode === 'number' && statusCode >= 500) {
      return t('ServerError', 'Sunucu Hatası (5xx)');
    }
    return defaultTitle;
  };

  // 1. Prioritize backend-provided localized error messages
  const backendMessage =
    validationMessage ||
    (rawMessage && typeof rawMessage === 'string' && rawMessage.trim() ? rawMessage.trim() : undefined) ||
    (rawDetails && typeof rawDetails === 'string' && rawDetails.trim() ? rawDetails.trim() : undefined);

  if (backendMessage) {
    return {
      title: getTitle(t('OperationCouldNotBeCompleted', 'İşlem Tamamlanamadı')),
      message: backendMessage,
      statusCode,
      code: abpCode,
      validationErrors: abpError?.validationErrors,
    };
  }

  // 2. Fallback by HTTP status code
  switch (statusCode) {
    case 401:
      return {
        title: t('SessionExpired', 'Oturum Süresi Doldu'),
        message: t('SessionExpiredDescription', 'Oturumunuzun süresi dolmuş. Lütfen sayfayı yenileyin veya tekrar giriş yapın.'),
        statusCode: 401,
      };

    case 403:
      return {
        title: t('UnauthorizedAccess', 'Yetkisiz Erişim'),
        message: t('UnauthorizedAccessDescription', 'Bu verileri görüntülemek veya işlemi gerçekleştirmek için yetkiniz bulunmamaktadır.'),
        statusCode: 403,
      };

    case 404:
      return {
        title: t('RecordNotFound', 'Kayıt Bulunamadı'),
        message: t('RecordNotFoundDescription', 'İstediğiniz kayıt veya kaynak sunucuda bulunamadı.'),
        statusCode: 404,
      };

    case 400:
    case 422:
      return {
        title: t('InvalidRequest', 'Geçersiz İstek'),
        message: t('InvalidRequestDescription', 'Gönderilen veriler doğrulanamadı. Lütfen alanları kontrol edin.'),
        statusCode,
        code: abpCode,
        validationErrors: abpError?.validationErrors,
      };

    case 409:
      return {
        title: t('ConflictError', 'Çakışma Hatası'),
        message: t('ConflictErrorDescription', 'Bu işlem başka bir kayıtla çakışmaktadır.'),
        statusCode: 409,
        code: abpCode,
      };

    default:
      if (typeof statusCode === 'number' && statusCode >= 500) {
        return {
          title: t('ServerError', 'Sunucu Hatası (5xx)'),
          message: t('ServerErrorDescription', 'Sunucu tarafında bir hata oluştu. Lütfen bir süre sonra tekrar deneyin veya sistem yöneticisine başvurun.'),
          statusCode,
          code: abpCode,
        };
      }
      break;
  }

  return {
    title: getTitle(t('ErrorOccurred', 'Hata Oluştu')),
    message: error?.message || fallbackMessage,
    statusCode,
    code: abpCode,
  };
}

export default parseApiError;
