/**
 * Ortak Yetkilendirme (Permissions) Yardımcı Fonksiyonları
 */

export interface CanOptions {
  requireAll?: boolean;
}

/**
 * Belirtilen politikaların / izinlerin kullanıcı tarafından karşılanıp karşılanmadığını denetler.
 *
 * @param grantedPolicies Kullanıcının sahip olduğu ABP izin haritası
 * @param permission Tekil izin veya izinler dizisi (Örn: 'Product.Products.Create' veya ['Order.Create', 'Order.Update'])
 * @param options requireAll: true ise tüm izinler gereklidir (AND), false ise en az biri yeterlidir (OR). Varsayılan: false.
 */
export function can(
  grantedPolicies: Record<string, boolean> | undefined | null,
  permission: string | string[],
  options: CanOptions = {}
): boolean {
  if (!grantedPolicies) {
    return false;
  }

  const { requireAll = false } = options;
  const permissions = Array.isArray(permission) ? permission : [permission];

  if (permissions.length === 0) {
    return true;
  }

  if (requireAll) {
    return permissions.every((p) => !!grantedPolicies[p]);
  }

  return permissions.some((p) => !!grantedPolicies[p]);
}

/**
 * can() fonksiyonunun tekil veya çoklu izinler için kısa takma adı (alias).
 */
export function hasPermission(
  grantedPolicies: Record<string, boolean> | undefined | null,
  permission: string | string[]
): boolean {
  return can(grantedPolicies, permission, { requireAll: false });
}

export default {
  can,
  hasPermission,
};
