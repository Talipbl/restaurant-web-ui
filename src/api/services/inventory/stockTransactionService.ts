import apiClient from '../../apiClient';

export enum StockTransactionType {
  In = 1,              // Stok Giriş (Satın alma / İrsaliye)
  Out = 2,             // Stok Çıkış (Satış / Kullanım)
  Waste = 3,           // Zayi / Döküntü
  CountAdjustment = 4, // Sayım Düzeltmesi
  TransferIn = 5,      // Şubeden Gelen Transfer
  TransferOut = 6,     // Şubeye Giden Transfer
  Production = 7,      // Üretim Tüketim/Çıktı
}

export interface StockTransactionDto {
  id: string;
  ingredientId: string;
  ingredientName?: string;
  transactionType?: StockTransactionType | number | string;
  transactionTypeName?: string;
  type?: StockTransactionType | number | string;
  quantity: number;
  unitCode: string;
  unitCost: number;
  totalCost: number;
  referenceType?: string;
  referenceId?: string;
  creationTime: string;
}

const ENDPOINT = '/inventory/stock-transactions';

export const stockTransactionService = {
  async getList(input?: { ingredientId?: string; skipCount?: number; maxResultCount?: number }) {
    const { data } = await apiClient.get<{ totalCount: number; items: StockTransactionDto[] }>(ENDPOINT, {
      params: input,
    });
    return data;
  },
};

/**
 * Transaction tipi etiketini ve rengini döndüren yardımcı fonksiyon.
 */
export function getStockTransactionInfo(t: StockTransactionDto): { label: string; badgeClass: string } {
  if (t.transactionTypeName && t.transactionTypeName.trim()) {
    return { label: t.transactionTypeName, badgeClass: 'badge-info' };
  }

  const rawType = t.transactionType ?? t.type;

  if (rawType === 1 || rawType === '1' || rawType === 'In' || rawType === 'StockIn' || rawType === 'Purchase') {
    return { label: 'Stok Girişi (Girdi)', badgeClass: 'badge-success' };
  }
  if (rawType === 2 || rawType === '2' || rawType === 'Out' || rawType === 'StockOut' || rawType === 'Sale') {
    return { label: 'Satış / Çıkış', badgeClass: 'badge-primary' };
  }
  if (rawType === 3 || rawType === '3' || rawType === 'Waste') {
    return { label: 'Zayi / Döküntü', badgeClass: 'badge-danger' };
  }
  if (rawType === 4 || rawType === '4' || rawType === 'CountAdjustment' || rawType === 'Adjustment') {
    return { label: 'Sayım Düzeltme', badgeClass: 'badge-warning' };
  }
  if (rawType === 5 || rawType === '5' || rawType === 'TransferIn') {
    return { label: 'Transfer (Gelen)', badgeClass: 'badge-info' };
  }
  if (rawType === 6 || rawType === '6' || rawType === 'TransferOut') {
    return { label: 'Transfer (Giden)', badgeClass: 'badge-secondary' };
  }
  if (rawType === 7 || rawType === '7' || rawType === 'Production') {
    return { label: 'Üretim Tüketimi', badgeClass: 'badge-info' };
  }

  if (t.referenceType) {
    return { label: `${t.referenceType}`, badgeClass: 'badge-secondary' };
  }

  return { label: rawType !== undefined && rawType !== null ? `İşlem #${rawType}` : 'İşlem Tipi Yok', badgeClass: 'badge-secondary' };
}

export default stockTransactionService;
