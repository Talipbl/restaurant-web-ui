import apiClient from '../../apiClient';

export enum CashSessionStatus { Open = 1, Closed = 2 }
export enum CashMovementType { ExpensePayment = 1, StaffAdvance = 2, CashWithdrawal = 3, CashTopUp = 4 }

export interface CashSessionPaymentBreakdownDto {
  cashAmount: number; cardAmount: number; mealCardAmount: number; otherAmount: number;
  cashTipTotal: number; cashInMovementsTotal: number; cashOutMovementsTotal: number;
}
export interface CashSessionDto {
  id: string; organizationUnitId: string; cashierUserId: string; cashierUserName?: string | null;
  status: CashSessionStatus; openingFloat: number; openedAt: string; openedByUserId: string; openedByUserName?: string | null;
  closedAt?: string | null; closedByUserId?: string | null; closedByUserName?: string | null;
  countedCash?: number | null; expectedCash?: number | null; difference?: number | null;
  paymentBreakdown?: CashSessionPaymentBreakdownDto | null;
}
export interface CashMovementDto { id: string; cashSessionId: string; type: CashMovementType; amount: number; description: string; creationTime: string; creatorId?: string | null; }
export interface GetCashSessionReportInput { fromBusinessDate: string; toBusinessDate: string; organizationUnitId?: string; cashierUserId?: string; skipCount?: number; maxResultCount?: number; }
export interface CashSessionReportItemDto { id: string; organizationUnitId: string; cashierUserId: string; cashierDisplayName?: string | null; openingFloat: number; openedAt: string; closedAt?: string | null; closedByUserId?: string | null; countedCash: number; expectedCash: number; difference: number; paymentBreakdown: CashSessionPaymentBreakdownDto; }
export interface CashierComparisonDto { cashierUserId: string; cashierDisplayName?: string | null; sessionCount: number; totalDifference: number; averageDifference: number; negativeSessionCount: number; isSystematicShortfall: boolean; }

const ENDPOINT = '/shared/cash-sessions';
export const cashSessionService = {
  async getCurrent(): Promise<CashSessionDto | null> { const { data } = await apiClient.get<CashSessionDto | null>(`${ENDPOINT}/current`); return data; },
  async getOpen(): Promise<CashSessionDto[]> { const { data } = await apiClient.get<CashSessionDto[]>(`${ENDPOINT}/open`); return data; },
  async getMovements(id: string): Promise<CashMovementDto[]> { const { data } = await apiClient.get<CashMovementDto[]>(`${ENDPOINT}/${id}/movements`); return data; },
  async open(openingFloat: number): Promise<CashSessionDto> { const { data } = await apiClient.post<CashSessionDto>(`${ENDPOINT}/open`, { openingFloat }); return data; },
  async close(id: string, countedCash: number): Promise<CashSessionDto> { const { data } = await apiClient.post<CashSessionDto>(`${ENDPOINT}/${id}/close`, { countedCash }); return data; },
  async addMovement(id: string, input: { type: CashMovementType; amount: number; description: string }): Promise<CashMovementDto> { const { data } = await apiClient.post<CashMovementDto>(`${ENDPOINT}/${id}/movements`, input); return data; },
  async getReport(input: GetCashSessionReportInput): Promise<{ totalCount: number; items: CashSessionReportItemDto[] }> { const { data } = await apiClient.get(`${ENDPOINT}/report`, { params: input }); return data; },
  async getCashierComparison(input: GetCashSessionReportInput): Promise<CashierComparisonDto[]> { const { data } = await apiClient.get<CashierComparisonDto[]>(`${ENDPOINT}/report/cashier-comparison`, { params: input }); return data; },
  async exportReport(input: GetCashSessionReportInput): Promise<Blob> { const { data } = await apiClient.get<Blob>(`${ENDPOINT}/report/export`, { params: input, responseType: 'blob' }); return data; },
};
export default cashSessionService;
