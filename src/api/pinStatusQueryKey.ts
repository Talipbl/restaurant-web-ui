/**
 * bkz. REST-230 - PIN durumu için paylaşılan react-query anahtarı. Ayrı bir modülde tutulur:
 * hem router.tsx (guard) hem apiClient.ts (428 yakalandığında cache'i geçersiz kılmak için)
 * buna ihtiyaç duyuyor - apiClient.ts'in router.tsx'i içe aktarması döngüsel bağımlılık
 * yaratırdı (router.tsx -> userPinService -> apiClient.ts).
 */
export const USER_PIN_STATUS_QUERY_KEY = ['user-pin-status'] as const;
