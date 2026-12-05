import {
  ProductStockMode,
  OrderStatus,
  OrderLineStatus,
  ServiceType,
  SalesChannel,
  type PaymentDto,
  type OrderLineModifierSelectionDto,
  type OrderDto,
} from '../../api/services';

export interface OrderItem {
  id?: number; // Backend order line id
  productVariantId: string;
  name: string;
  unitPrice: number;
  quantity: number;
  totalPrice?: number;
  lineTotal?: number;
  portion?: string;
  notes?: string;
  extras?: string[];
  status: OrderLineStatus;
  modifierChargeAmount?: number;
  selectedModifiers?: OrderLineModifierSelectionDto[];
  selectedModifierOptionIds?: string[];
  discountAmount?: number;
  campaignId?: string | null;
  taxRate?: number;
  taxAmount?: number;
  firedAt?: string;
  stockMode?: ProductStockMode;
}

export interface ActiveOrder {
  id: string;
  isDraft?: boolean;
  orderNumber: string;
  serviceType: ServiceType;
  tableId?: string;
  tableNumber?: string;
  totalAmount: number;
  paidAmount?: number;
  remainingAmount?: number;
  payments: PaymentDto[];
  items: OrderItem[];
  status: OrderStatus;
  creationTime?: string;
  salesChannel?: SalesChannel;
}

export const DEFAULT_DRAFT_ID = 'draft-default';

/** Mutfak ekranına yalnız hazırlık gerektiren reçeteli veya kombo ürünler düşer. */
export function requiresKitchenPreparation(stockMode?: ProductStockMode): boolean {
  return stockMode === ProductStockMode.Recipe || stockMode === ProductStockMode.Composite;
}

export function canBeDeliveredWithoutKitchen(stockMode?: ProductStockMode): boolean {
  return stockMode === ProductStockMode.DirectStockLink || stockMode === ProductStockMode.None;
}

export function parseInitialServiceType(): ServiceType {
  if (typeof window === 'undefined') return ServiceType.Table;
  const params = new URLSearchParams(window.location.search);
  const st = params.get('serviceType')?.toLowerCase();
  if (st === 'takeaway' || st === 'takeout') return ServiceType.Takeout;
  if (st === 'delivery') return ServiceType.Delivery;
  if (st === 'table') return ServiceType.Table;
  return ServiceType.Table;
}

/**
 * Masa adını gösterir. Masa numarası yalnız rakamsa ("3") başına "Masa" eklenir; işletmenin
 * verdiği ad zaten tam bir adsa ("Masa 1", "Teras-2") olduğu gibi kullanılır.
 */
export function formatTableLabel(tableNumber: string | number | undefined | null, tableWord: string): string {
  const value = tableNumber == null ? '' : String(tableNumber).trim();
  if (!value) return tableWord;
  return /^\d+$/.test(value) ? `${tableWord} ${value}` : value;
}

export function toOrderDtoForDrawer(ord: ActiveOrder | null | undefined, currentOuId?: string): OrderDto | null {
  if (!ord || ord.isDraft) return null;
  return {
    id: ord.id,
    orderNumber: ord.orderNumber,
    organizationUnitId: currentOuId || '',
    tableId: ord.tableId,
    tableNumber: ord.tableNumber,
    serviceType: ord.serviceType,
    status: ord.status,
    totalAmount: ord.totalAmount,
    totalTaxAmount: 0,
    salesChannel: ord.salesChannel ?? SalesChannel.InStore,
    paidAmount: ord.paidAmount || 0,
    remainingAmount: ord.remainingAmount || 0,
    lines: ord.items.map((i) => ({
      id: i.id || 0,
      productVariantId: i.productVariantId,
      quantity: i.quantity,
      unitPrice: i.unitPrice,
      lineTotal: i.lineTotal || i.unitPrice * i.quantity,
      modifierChargeAmount: i.modifierChargeAmount || 0,
      selectedModifiers: i.selectedModifiers || [],
      unitCost: null,
      discountAmount: i.discountAmount || 0,
      campaignId: i.campaignId || null,
      taxRate: i.taxRate || 0,
      taxAmount: i.taxAmount || 0,
      status: i.status,
    })),
    payments: ord.payments,
    creationTime: ord.creationTime || new Date().toISOString(),
  };
}
