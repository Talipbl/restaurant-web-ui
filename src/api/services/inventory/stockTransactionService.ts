import apiClient from '../../apiClient';
import type { PagedResultDto } from '../shared/pagedResultDto';

export enum StockTransactionType {
  In = 1,              // Stok Giriş (Satın alma / İrsaliye)
  Out = 2,             // Stok Çıkış (Satış / Kullanım)
  Waste = 3,           // Zayi / Fire
  CountAdjustment = 4, // Sayım Düzeltmesi
  TransferIn = 5,      // Şubeden Gelen Transfer
  TransferOut = 6,     // Şubeye Giden Transfer
  Production = 7,      // Üretim Tüketim/Çıktı
  Return = 8,          // İade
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

  if (rawType === 1 || rawTypeStr === '1' || rawTypeStr === 'In' || rawTypeStr === 'StockIn' || rawTypeStr === 'Purchase') {
    return { label: 'Alış / Stok Girişi', badgeClass: 'bg-emerald-100 text-emerald-800 border-emerald-300', isIncoming: true, color: 'emerald' };
  }
  if (rawType === 2 || rawTypeStr === '2' || rawTypeStr === 'Out' || rawTypeStr === 'StockOut' || rawTypeStr === 'Sale') {
    return { label: 'Satış / Çıkış', badgeClass: 'bg-blue-100 text-blue-800 border-blue-300', isIncoming: false, color: 'blue' };
  }
  if (rawType === 3 || rawTypeStr === '3' || rawTypeStr === 'Waste') {
    return { label: 'Zayi / Fire', badgeClass: 'bg-rose-100 text-rose-800 border-rose-300', isIncoming: false, color: 'rose' };
  }
  if (rawType === 4 || rawTypeStr === '4' || rawTypeStr === 'CountAdjustment' || rawTypeStr === 'Adjustment') {
    const isPos = t.quantity >= 0;
    return { label: 'Sayım Düzeltme', badgeClass: 'bg-amber-100 text-amber-800 border-amber-300', isIncoming: isPos, color: 'amber' };
  }
  if (rawType === 5 || rawTypeStr === '5' || rawTypeStr === 'TransferIn') {
    return { label: 'Transfer (Gelen)', badgeClass: 'bg-cyan-100 text-cyan-800 border-cyan-300', isIncoming: true, color: 'cyan' };
  }
  if (rawType === 6 || rawTypeStr === '6' || rawTypeStr === 'TransferOut') {
    return { label: 'Transfer (Giden)', badgeClass: 'bg-purple-100 text-purple-800 border-purple-300', isIncoming: false, color: 'purple' };
  }
  if (rawType === 7 || rawTypeStr === '7' || rawTypeStr === 'Production') {
    return { label: 'Üretim Tüketimi', badgeClass: 'bg-indigo-100 text-indigo-800 border-indigo-300', isIncoming: false, color: 'indigo' };
  }
  if (rawType === 8 || rawTypeStr === '8' || rawTypeStr === 'Return') {
    return { label: 'Tedarikçi İadesi', badgeClass: 'bg-orange-100 text-orange-800 border-orange-300', isIncoming: true, color: 'orange' };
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
