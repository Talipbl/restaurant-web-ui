import type { QuotaUsageItemDto } from "../api/services/tenant";

/** Bir kotanın "dolmaya yaklaştı" sayıldığı eşik (yüzde). */
export const QUOTA_NEAR_LIMIT_THRESHOLD = 80;

/**
 * Kota doluluk yüzdesi. Sınırsız (limit === -1) kotalarda doluluk kavramı yoktur → 0.
 * bkz. QuotaFeatures.Unlimited (backend) - "sınırsız" yorumu tek yerde tutulur.
 */
export function quotaUsagePercentage(quota: QuotaUsageItemDto): number {
  if (quota.isUnlimited || quota.limit <= 0) return 0;
  return Math.min(100, Math.round((quota.currentCount / quota.limit) * 100));
}

/** Limite ulaşılmamış ama eşiği geçmiş - host için "yakında upsell" sinyali. */
export function isQuotaNearLimit(quota: QuotaUsageItemDto): boolean {
  return (
    !quota.isUnlimited &&
    !quota.isAtLimit &&
    quotaUsagePercentage(quota) >= QUOTA_NEAR_LIMIT_THRESHOLD
  );
}

export type QuotaSeverity = "at-limit" | "near-limit" | "normal";

export function quotaSeverity(quota: QuotaUsageItemDto): QuotaSeverity {
  if (quota.isAtLimit) return "at-limit";
  if (isQuotaNearLimit(quota)) return "near-limit";
  return "normal";
}
