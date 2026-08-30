import apiClient from '../../apiClient';

/** Host yönetici kiracı davet linki API servisi. */
const ENDPOINT = '/app/tenant-invite';

export interface TenantInviteLinkDto {
  /** Ham token içerir; loglanmamalı, ekranda gösterilip kopyalanmak içindir. */
  link: string;
  expiresAt: string;
  /** E-posta denendiyse sonucu. false ise link yine geçerlidir. */
  emailSent: boolean;
}

export const tenantInviteService = {
  /** Yeni link üretir ve admin'e e-postayla gönderir. Önceki link geçersiz olur. */
  async resendInvite(tenantId: string): Promise<TenantInviteLinkDto> {
    const { data } = await apiClient.post<TenantInviteLinkDto>(
      `${ENDPOINT}/resend-invite`,
      null,
      { params: { tenantId } },
    );
    return data;
  },

  /**
   * Yeni link üretip döner, e-posta GÖNDERMEZ. Önceki link geçersiz olur.
   * Backend'de adı bilinçli olarak "Get..." değil - mutasyon yapan bir uç GET olarak
   * yayınlanamaz (tarayıcı ön-getirmesi bekleyen daveti geçersiz kılardı).
   */
  async regenerateInviteLink(tenantId: string): Promise<TenantInviteLinkDto> {
    const { data } = await apiClient.post<TenantInviteLinkDto>(
      `${ENDPOINT}/regenerate-invite-link`,
      null,
      { params: { tenantId } },
    );
    return data;
  },
};

export default tenantInviteService;
