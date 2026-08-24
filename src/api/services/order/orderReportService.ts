import apiClient from '../../apiClient';
import type { PagedResultDto } from '../shared/pagedResultDto';

export interface GetOrderReportListInput { fromBusinessDate: string; toBusinessDate: string; organizationUnitId?: string; tableId?: string; openedByUserId?: string; serviceType?: number; salesChannel?: number; status?: number; hour?: number; businessDayOfWeek?: number; skipCount?: number; maxResultCount?: number; }
export interface OrderReportListItemDto { id: string; orderNumber: string; tableId?: string | null; tableNumber?: string | null; serviceType: number; salesChannel: number; status: number; openedAt: string; closedAt?: string | null; openedByUserId?: string | null; lineCount: number; grossAmount: number; discountAmount: number; netAmount: number; paymentBreakdown: Record<number, number>; }
export interface OpenOrderDto { id: string; orderNumber: string; tableId?: string | null; tableNumber?: string | null; serviceType: number; salesChannel: number; openedAt: string; openedByUserId?: string | null; elapsedMinutes: number; isLongOpen: boolean; currentAmount: number; }
export interface OrderReportDetailDto { id: string; orderNumber: string; tableId?: string | null; tableNumber?: string | null; serviceType: number; salesChannel: number; status: number; organizationUnitId: string; openedAt: string; closedAt?: string | null; openedByUserId?: string | null; totalAmount: number; totalTaxAmount: number; lines: Array<{ id: number; name?: string; productName?: string; productVariantName?: string; quantity: number; unitPrice: number; lineTotal: number; discountAmount?: number; status?: number; selectedModifiers?: Array<{ name: string; extraCharge: number }> }>; payments: Array<{ id: string | number; type: number; amount: number; tip?: number }>; }
const ENDPOINT = '/order/reports/orders';
export const orderReportService = {
  async getList(input: GetOrderReportListInput): Promise<PagedResultDto<OrderReportListItemDto>> { const { data } = await apiClient.get<PagedResultDto<OrderReportListItemDto>>(ENDPOINT, { params: input }); return data; },
  async getDetail(id: string): Promise<OrderReportDetailDto> { const { data } = await apiClient.get<OrderReportDetailDto>(`${ENDPOINT}/${id}`); return data; },
  async getOpen(input: Omit<GetOrderReportListInput, 'fromBusinessDate' | 'toBusinessDate' | 'skipCount' | 'maxResultCount'> = {}): Promise<OpenOrderDto[]> { const { data } = await apiClient.get<OpenOrderDto[]>(`${ENDPOINT}/open`, { params: input }); return data; },
  async export(input: GetOrderReportListInput): Promise<Blob> { const { data } = await apiClient.get<Blob>(`${ENDPOINT}/export`, { params: input, responseType: 'blob' }); return data; },
};
export default orderReportService;
