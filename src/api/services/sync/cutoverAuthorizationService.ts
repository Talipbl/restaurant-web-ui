import apiClient from '../../apiClient';

export interface CutoverAuthorizationDto {
  id: string;
  organizationUnitId: string;
  branchBoxId: string;
  approvedByUserId: string;
  approvedAt: string;
  expiresAt: string;
  boundPackageId?: string | null;
  boundAt?: string | null;
  consumedAt?: string | null;
  revokedAt?: string | null;
  revokeReason?: string | null;
  isOpen: boolean;
}

export interface ApproveCutoverDto {
  boxId: string;
}

export interface RevokeCutoverApprovalDto {
  reason: string;
}

export interface AbortCutoverDto {
  boxId: string;
  reason: string;
}

/** Hazırlık kartının engel kodları; arka uçtaki BootstrapCutoverBlockers ile aynı. */
export type CutoverReadinessBlocker =
  | 'BoxNotEnrolled'
  | 'OpenOrders'
  | 'OpenCashSessions'
  | 'BusinessDayOpen'
  | 'NoSaleEnabledProducts';

export interface BootstrapCutoverReadinessDto {
  openOrderCount: number;
  openCashSessionCount: number;
  isBusinessDayOpen: boolean;
  boxStatus: string;
  saleEnabledProductCount: number;
  /** Eksi stok ayarı açıkken null: uyarı gösterilmez. */
  insufficientStockProductCount?: number | null;
  blockers: CutoverReadinessBlocker[];
  isSatisfied: boolean;
}

const CUTOVER_AUTH_ENDPOINT = '/sync/cutover-authorizations';
const BOOTSTRAP_ENDPOINT = '/sync/bootstrap';

export const cutoverAuthorizationService = {
  async approve(input: ApproveCutoverDto): Promise<CutoverAuthorizationDto> {
    const { data } = await apiClient.post<CutoverAuthorizationDto>(CUTOVER_AUTH_ENDPOINT, input);
    return data;
  },

  async revoke(id: string, input: RevokeCutoverApprovalDto): Promise<CutoverAuthorizationDto> {
    const { data } = await apiClient.post<CutoverAuthorizationDto>(`${CUTOVER_AUTH_ENDPOINT}/${id}/revoke`, input);
    return data;
  },

  async getOpenForBox(boxId: string): Promise<CutoverAuthorizationDto | null> {
    const { data } = await apiClient.get<CutoverAuthorizationDto | null>(`${CUTOVER_AUTH_ENDPOINT}/by-box/${boxId}/open`);
    return data;
  },

  async getListForBox(boxId: string): Promise<CutoverAuthorizationDto[]> {
    const { data } = await apiClient.get<CutoverAuthorizationDto[]>(`${CUTOVER_AUTH_ENDPOINT}/by-box/${boxId}`);
    return data;
  },

  async abortCutover(input: AbortCutoverDto): Promise<void> {
    await apiClient.post(`${BOOTSTRAP_ENDPOINT}/abort-cutover`, input);
  },

  async getReadiness(boxId: string): Promise<BootstrapCutoverReadinessDto> {
    const { data } = await apiClient.get<BootstrapCutoverReadinessDto>(`${BOOTSTRAP_ENDPOINT}/readiness/${boxId}`);
    return data;
  },
};

export default cutoverAuthorizationService;
