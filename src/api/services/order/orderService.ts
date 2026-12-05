/**
 * Sipariş & POS (Order) API Servis Katmanı
 * Exact client-proxy endpoint: /api/order/orders
 */

import apiClient from '../../apiClient';
import { SalesChannel } from '../../models/commerce';
import { ProductStockMode } from '../../models/commerce';

export { SalesChannel } from '../../models/commerce';

export enum OrderStatus {
  Open = 1,
  Closed = 2,
  Cancelled = 3,
}

export enum ServiceType {
  Table = 1,
  Takeout = 2,
  Delivery = 3,
}

export enum OrderLineStatus {
  New = 1,        // Yeni - adisyona eklendi, mutfağa gitmedi
  InKitchen = 2,  // Mutfakta - mutfağa geçildi (fired)
  Ready = 3,      // Hazır - pişti, servise hazır
  Delivered = 4,  // Teslim - müşteriye verildi
  Voided = 5,     // İptal
  Comp = 6,       // İkram
  Waste = 7,      // Zayi
}

export enum PaymentType {
  Cash = 1,
  CreditCard = 2,
  Card = 2,
  MealCard = 3,
  Other = 4,
}

export enum WasteReason {
  Dropped = 1,
  WrongOrder = 2,
  CustomerReturn = 3,
  CookingError = 4,
  ExpiredOrSpoiled = 5,
  Other = 6,
}

export interface OrderLineModifierSelectionDto {
  modifierGroupId: string;
  modifierOptionId: string;
  name: string;
  extraCharge: number;
}

export interface OrderLineDto {
  id: number;
  productVariantId: string;
  productName?: string;
  productVariantName?: string;
  stockMode?: ProductStockMode;
  name?: string;
  quantity: number;
  unitPrice: number;
  modifierChargeAmount?: number;
  selectedModifiers?: OrderLineModifierSelectionDto[];
  unitCost?: number | null;
  discountAmount?: number;
  campaignId?: string | null;
  lineTotal: number;
  taxRate?: number;
  taxAmount?: number;
  status: OrderLineStatus;
  firedAt?: string;
  preparationStartedAt?: string;
  wasteReason?: WasteReason | null;
  wasteReasonNote?: string | null;
}

export interface PaymentDto {
  id: number | string;
  type: PaymentType;
  paymentType?: PaymentType;
}

export interface PaymentDto {
  id: number | string;
  type: PaymentType;
  paymentType?: PaymentType;
  amount: number;
  tip?: number;
  paidAt: string;
  paymentTime?: string;
}

export interface OrderDto {
  id: string;
  orderNumber: string;
  organizationUnitId: string;
  tableId?: string;
  tableNumber?: string;
  serviceType: ServiceType;
  status: OrderStatus;
  totalAmount: number;
  totalTaxAmount?: number;
  salesChannel?: SalesChannel;
  paidAmount?: number;
  remainingAmount?: number;
  lines: OrderLineDto[];
  payments: PaymentDto[];
  creationTime: string;
}

export interface CreateOrderDto {
  serviceType: ServiceType;
  tableId?: string;
  salesChannel: SalesChannel;
}

export interface UpdateOrderServiceContextDto {
  serviceType: ServiceType;
  tableId?: string;
}

export interface AddOrderLineDto {
  productVariantId: string;
  quantity: number;
  selectedModifierOptionIds: string[];
}

export interface OrderLineIdsDto {
  lineIds: number[];
}

export interface WasteOrderLineDto {
  reason: WasteReason;
  note?: string;
}

export interface AddPaymentDto {
  paymentType: PaymentType;
  amount: number;
  tip?: number;
}

export interface ApplyDiscountDto {
  amount: number;
}

export interface CancelOrderDto {
  wasteReason?: string;
  wasteReasonNote?: string;
}

export interface DiscountMarginReportDto {
  fromDate: string;
  toDate: string;
  organizationUnitId?: string | null;
  grossRevenue: number;
  totalDiscountAmount: number;
  netRevenueAfterDiscount: number;
  netRevenueExcludingTax: number;
  totalCost: number;
  marginBeforeDiscount: number;
  marginBeforeDiscountPercentage: number;
  marginAfterDiscount: number;
  marginAfterDiscountPercentage: number;
  orderCount: number;
  lineCount: number;
}

export interface GetDiscountMarginReportInput {
  fromDate: string;
  toDate: string;
  organizationUnitId?: string;
}

export interface GetOrderListInput {
  status?: OrderStatus;
  serviceType?: ServiceType;
  filter?: string;
  fromDate?: string;
  toDate?: string;
  sorting?: string;
  skipCount?: number;
  maxResultCount?: number;
}

const ENDPOINT = '/order/orders';

export const orderService = {
  /** İndirim - Marj Raporu */
  async getDiscountMarginReport(input: GetDiscountMarginReportInput): Promise<DiscountMarginReportDto> {
    const { data } = await apiClient.get<DiscountMarginReportDto>(`${ENDPOINT}/discount-margin-report`, {
      params: {
        fromDate: input.fromDate,
        toDate: input.toDate,
        organizationUnitId: input.organizationUnitId || undefined,
      },
    });
    return data;
  },
  /** Sipariş listesini getir */
  async getList(input?: GetOrderListInput) {
    const { data } = await apiClient.get<{ totalCount: number; items: OrderDto[] }>(ENDPOINT, {
      params: {
        status: input?.status,
        serviceType: input?.serviceType,
        filter: input?.filter,
        fromDate: input?.fromDate,
        toDate: input?.toDate,
        sorting: input?.sorting ?? 'creationTime desc',
        skipCount: input?.skipCount ?? 0,
        maxResultCount: input?.maxResultCount ?? 200,
      },
    });
    return data;
  },

  /** Tek sipariş getir */
  async get(id: string): Promise<OrderDto> {
    const { data } = await apiClient.get<OrderDto>(`${ENDPOINT}/${id}`);
    return data;
  },

  /** Siparişe manuel indirim uygula */
  async applyDiscount(id: string, input: ApplyDiscountDto): Promise<OrderDto> {
    const { data } = await apiClient.post<OrderDto>(`${ENDPOINT}/${id}/discount`, input);
    return data;
  },

  /** Yeni sipariş aç (Masa veya Paket) */
  async create(input: CreateOrderDto): Promise<OrderDto> {
    const { data } = await apiClient.post<OrderDto>(ENDPOINT, input);
    return data;
  },

  /** Açık siparişin servis türünü ve (salon ise) masa bağlamını değiştir. */
  async updateServiceContext(id: string, input: UpdateOrderServiceContextDto): Promise<OrderDto> {
    const { data } = await apiClient.put<OrderDto>(`${ENDPOINT}/${id}/service-context`, input);
    return data;
  },

  /** Siparişe ürün satırı ekle */
  async addLine(id: string, input: AddOrderLineDto): Promise<OrderDto> {
    const { data } = await apiClient.post<OrderDto>(`${ENDPOINT}/${id}/lines`, input);
    return data;
  },

  /** Siparişten ürün satırı çıkar */
  async removeLine(id: string, lineId: number): Promise<OrderDto> {
    const { data } = await apiClient.delete<OrderDto>(`${ENDPOINT}/${id}/lines/${lineId}`);
    return data;
  },

  /** Satırları mutfağa gönder (Fire) */
  async fireLines(id: string, input: OrderLineIdsDto): Promise<OrderDto> {
    const { data } = await apiClient.post<OrderDto>(`${ENDPOINT}/${id}/lines/fire`, input);
    return data;
  },

  /** Mutfaktaki satırların hazırlamaya başlama zamanını kaydeder. */
  async startPreparingLines(id: string, input: OrderLineIdsDto): Promise<OrderDto> {
    const { data } = await apiClient.post<OrderDto>(`${ENDPOINT}/${id}/lines/start-preparation`, input);
    return data;
  },

  /** Satırları mutfakta hazır olarak işaretle */
  async markLinesReady(id: string, input: OrderLineIdsDto): Promise<OrderDto> {
    const { data } = await apiClient.post<OrderDto>(`${ENDPOINT}/${id}/lines/ready`, input);
    return data;
  },

  /** Satırları masaya teslim edildi olarak işaretle */
  async markLinesDelivered(id: string, input: OrderLineIdsDto): Promise<OrderDto> {
    const { data } = await apiClient.post<OrderDto>(`${ENDPOINT}/${id}/lines/delivered`, input);
    return data;
  },

  /** Mutfak hazırlığı gerektirmeyen yeni satırları doğrudan teslim eder. */
  async deliverLinesDirectly(id: string, input: OrderLineIdsDto): Promise<OrderDto> {
    const { data } = await apiClient.post<OrderDto>(`${ENDPOINT}/${id}/lines/deliver-directly`, input);
    return data;
  },

  /** Satırı ikram (Comp) yap */
  async compLine(id: string, lineId: number): Promise<OrderDto> {
    const { data } = await apiClient.post<OrderDto>(`${ENDPOINT}/${id}/lines/${lineId}/comp`);
    return data;
  },

  /** Satırı iptal et (Void Line) */
  async voidLine(id: string, lineId: number): Promise<OrderDto> {
    const { data } = await apiClient.post<OrderDto>(`${ENDPOINT}/${id}/lines/${lineId}/void`);
    return data;
  },

  /** Satırı zayi (Waste) kaydet */
  async wasteLine(id: string, lineId: number, input: WasteOrderLineDto): Promise<OrderDto> {
    const { data } = await apiClient.post<OrderDto>(`${ENDPOINT}/${id}/lines/${lineId}/waste`, input);
    return data;
  },

  /** Ödeme ve Bahşiş ekle */
  async addPayment(id: string, input: AddPaymentDto): Promise<OrderDto> {
    const { data } = await apiClient.post<OrderDto>(`${ENDPOINT}/${id}/payments`, input);
    return data;
  },

  /** Siparişi / Adisyonu kapat */
  async close(id: string): Promise<OrderDto> {
    const { data } = await apiClient.post<OrderDto>(`${ENDPOINT}/${id}/close`);
    return data;
  },

  /** Siparişi iptal et */
  async cancel(id: string, input?: CancelOrderDto): Promise<OrderDto> {
    const { data } = await apiClient.post<OrderDto>(`${ENDPOINT}/${id}/cancel`, input ?? {});
    return data;
  },
};

/** OrderDto ödenen miktar hesaplama yardımcısı */
export function getOrderPaidAmount(order: OrderDto): number {
  if (typeof order.paidAmount === 'number') return order.paidAmount;
  if (!order.payments || order.payments.length === 0) return 0;
  return order.payments.reduce((sum, p) => sum + (p.amount || 0), 0);
}

/** OrderDto kalan miktar hesaplama yardımcısı */
export function getOrderRemainingAmount(order: OrderDto): number {
  if (typeof order.remainingAmount === 'number') return order.remainingAmount;
  const paid = getOrderPaidAmount(order);
  return Math.max(0, (order.totalAmount || 0) - paid);
}

/** OrderDto toplam bahşiş tutarı */
export function getOrderTotalTip(order: OrderDto): number {
  if (!order.payments || order.payments.length === 0) return 0;
  return order.payments.reduce((sum, p) => sum + (p.tip || 0), 0);
}

/** Siparişteki tüm satırların terminal durumda (Delivered, Comp, Waste, Voided) olup olmadığını denetler */
export function areAllOrderLinesTerminal(order: OrderDto): boolean {
  const rawLines = order.lines || (order as any).OrderLines || [];
  if (rawLines.length === 0) return true;
  return rawLines.every((l: OrderLineDto) => {
    const status = l.status;
    return (
      status === OrderLineStatus.Delivered ||
      status === OrderLineStatus.Voided ||
      status === OrderLineStatus.Comp ||
      status === OrderLineStatus.Waste
    );
  });
}

/** Siparişin kapatılmaya hazır olup olmadığını denetler */
export function getOrderClosureEligibility(order: OrderDto): {
  isEligible: boolean;
  remainingAmount: number;
  hasUnpaidBalance: boolean;
  hasNonTerminalLines: boolean;
  pendingLinesCount: number;
} {
  const remainingAmount = getOrderRemainingAmount(order);
  const hasUnpaidBalance = remainingAmount > 0.01;

  const rawLines = order.lines || (order as any).OrderLines || [];
  const nonTerminalLines = rawLines.filter((l: OrderLineDto) => {
    const status = l.status;
    return (
      status === OrderLineStatus.New ||
      status === OrderLineStatus.InKitchen ||
      status === OrderLineStatus.Ready
    );
  });

  const hasNonTerminalLines = nonTerminalLines.length > 0;
  const isEligible = !hasUnpaidBalance && !hasNonTerminalLines;

  return {
    isEligible,
    remainingAmount,
    hasUnpaidBalance,
    hasNonTerminalLines,
    pendingLinesCount: nonTerminalLines.length,
  };
}

export default orderService;
