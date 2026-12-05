import apiClient from '../../apiClient';
import type { PagedResultDto } from '../shared/pagedResultDto';

export enum StockTransactionType {
  Purchase = 1,
  Sale = 2,
  Adjustment = 3,
  Waste = 4,
  Return = 5,
  Transfer = 6,
  Production = 7,
  SupplierReturn = 8,
}

export interface StockTransactionDto {
  id: string;
  ingredientId: string;
  ingredientName?: string;
  ingredientCode?: string;
  transactionType?: StockTransactionType | number | string;
  transactionTypeName?: string;
  type?: StockTransactionType | number | string;
  quantity: number;
  unitCode: string;
  unitCost: number;
  totalCost: number;
  referenceType?: string;
  referenceId?: string;
  referenceNumber?: string;
  batchNumber?: string;
  expirationDate?: string;
  note?: string;
  description?: string;
  organizationUnitId?: string;
  organizationUnitName?: string;
  creationTime: string;
  creatorUserName?: string;
}

export interface CreateStockTransactionDto {
  ingredientDefinitionId?: string;
  ingredientId?: string;
  type: StockTransactionType | number;
  quantity: number;
  unitCode: string;
  unitCost?: number;
  referenceType?: string;
  referenceNumber?: string;
  batchNumber?: string;
  expirationDate?: string;
  note?: string;
  description?: string;
}

export interface GetStockTransactionListDto {
  ingredientId?: string;
  type?: StockTransactionType | number | string;
  startDate?: string;
  endDate?: string;
  filter?: string;
  sorting?: string;
  skipCount?: number;
  maxResultCount?: number;
}

const ENDPOINT = '/inventory/stock-transactions';

export const stockTransactionService = {
  async getList(input?: GetStockTransactionListDto): Promise<PagedResultDto<StockTransactionDto>> {
    const { data } = await apiClient.get<any>(ENDPOINT, {
      params: {
        ingredientId: input?.ingredientId,
        type: input?.type !== 'all' ? input?.type : undefined,
        startDate: input?.startDate,
        endDate: input?.endDate,
        filter: input?.filter,
        sorting: input?.sorting,
        skipCount: input?.skipCount ?? 0,
        maxResultCount: input?.maxResultCount ?? 200,
      },
    });
    if (Array.isArray(data)) {
      return { totalCount: data.length, items: data };
    }
    return data || { totalCount: 0, items: [] };
  },

  async create(input: CreateStockTransactionDto): Promise<StockTransactionDto> {
    const { data } = await apiClient.post<StockTransactionDto>(ENDPOINT, input);
    return data;
  },
};

export interface StockTransactionInfo {
  label: string;
  badgeClass: string;
  isIncoming: boolean;
  color: string;
}

/**
 * Transaction tipi etiketini, yönünü ve rengini döndüren yardımcı fonksiyon.
 */
export function getStockTransactionInfo(t: StockTransactionDto): StockTransactionInfo {
  const rawType = t.transactionType ?? t.type;
  const rawTypeStr = String(rawType);

  if (rawType === StockTransactionType.Purchase || rawTypeStr === 'Purchase') {
    return { label: 'Alış / Stok Girişi', badgeClass: 'bg-emerald-100 text-emerald-800 border-emerald-300', isIncoming: true, color: 'emerald' };
  }
  if (rawType === StockTransactionType.Sale || rawTypeStr === 'Sale') {
    return { label: 'Satış / Çıkış', badgeClass: 'bg-blue-100 text-blue-800 border-blue-300', isIncoming: false, color: 'blue' };
  }
  if (rawType === StockTransactionType.Adjustment || rawTypeStr === 'Adjustment') {
    const isPos = t.quantity >= 0;
    return { label: 'Sayım Düzeltme', badgeClass: 'bg-amber-100 text-amber-800 border-amber-300', isIncoming: isPos, color: 'amber' };
  }
  if (rawType === StockTransactionType.Waste || rawTypeStr === 'Waste') {
    return { label: 'Zayi / Fire', badgeClass: 'bg-rose-100 text-rose-800 border-rose-300', isIncoming: false, color: 'rose' };
  }
  if (rawType === StockTransactionType.Return || rawTypeStr === 'Return') {
    return { label: 'Müşteri İadesi', badgeClass: 'bg-orange-100 text-orange-800 border-orange-300', isIncoming: true, color: 'orange' };
  }
  if (rawType === StockTransactionType.SupplierReturn || rawTypeStr === 'SupplierReturn') {
    return { label: 'Tedarikçiye İade', badgeClass: 'bg-rose-100 text-rose-800 border-rose-300', isIncoming: false, color: 'rose' };
  }
  if (rawType === StockTransactionType.Transfer || rawTypeStr === 'Transfer') {
    const isIncoming = t.quantity >= 0;
    return { label: `Transfer (${isIncoming ? 'Gelen' : 'Giden'})`, badgeClass: 'bg-cyan-100 text-cyan-800 border-cyan-300', isIncoming, color: 'cyan' };
  }
  if (rawType === StockTransactionType.Production || rawTypeStr === 'Production') {
    const isIncoming = t.quantity >= 0;
    return { label: isIncoming ? 'Üretim Çıktısı' : 'Üretim Tüketimi', badgeClass: 'bg-indigo-100 text-indigo-800 border-indigo-300', isIncoming, color: 'indigo' };
  }

  if (t.transactionTypeName && t.transactionTypeName.trim()) {
    return { label: t.transactionTypeName, badgeClass: 'bg-slate-100 text-slate-800 border-slate-300', isIncoming: t.quantity >= 0, color: 'slate' };
  }

  if (t.referenceType) {
    return { label: `${t.referenceType}`, badgeClass: 'bg-slate-100 text-slate-800 border-slate-300', isIncoming: t.quantity >= 0, color: 'slate' };
  }

  return { label: rawType !== undefined && rawType !== null ? `İşlem #${rawType}` : 'İşlem Tipi Yok', badgeClass: 'bg-slate-100 text-slate-800 border-slate-300', isIncoming: t.quantity >= 0, color: 'slate' };
}

export default stockTransactionService;
