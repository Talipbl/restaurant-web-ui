import apiClient from '../../apiClient';
import type { ProductStockMode } from '../../models/commerce';

export enum BarcodeType {
  Ean8 = 1,
  Ean13 = 2,
  UpcA = 3,
  Code128 = 4,
  Internal = 5,
}

export interface ProductBarcodeDto {
  id: string;
  productVariantId: string;
  value: string;
  normalizedValue: string;
  type: BarcodeType;
  unitMultiplier: number;
  isPrimary: boolean;
  isActive: boolean;
}

export interface CreateOrUpdateProductBarcodeDto {
  value: string;
  type?: BarcodeType | null;
  unitMultiplier?: number;
  isPrimary?: boolean;
}

export interface BarcodeLookupResultDto {
  productVariantId: string;
  productId: string;
  name: string;
  code: string;
  price: number;
  unit: string;
  stockMode: ProductStockMode;
  quantity: number;
  matchedByBarcode: boolean;
}

const VARIANT_ENDPOINT = '/products/variants';
const BARCODE_ENDPOINT = '/products/barcodes';

export const productBarcodeService = {
  async getByVariantId(productVariantId: string): Promise<ProductBarcodeDto[]> {
    const { data } = await apiClient.get<ProductBarcodeDto[]>(`${VARIANT_ENDPOINT}/${productVariantId}/barcodes`);
    return data;
  },
  async create(productVariantId: string, input: CreateOrUpdateProductBarcodeDto): Promise<ProductBarcodeDto> {
    const { data } = await apiClient.post<ProductBarcodeDto>(`${VARIANT_ENDPOINT}/${productVariantId}/barcodes`, input);
    return data;
  },
  async update(barcodeId: string, input: CreateOrUpdateProductBarcodeDto): Promise<ProductBarcodeDto> {
    const { data } = await apiClient.put<ProductBarcodeDto>(`${BARCODE_ENDPOINT}/${barcodeId}`, input);
    return data;
  },
  async delete(barcodeId: string): Promise<void> {
    await apiClient.delete(`${BARCODE_ENDPOINT}/${barcodeId}`);
  },
  async activate(barcodeId: string): Promise<ProductBarcodeDto> {
    const { data } = await apiClient.post<ProductBarcodeDto>(`${BARCODE_ENDPOINT}/${barcodeId}/activate`);
    return data;
  },
  async deactivate(barcodeId: string): Promise<ProductBarcodeDto> {
    const { data } = await apiClient.post<ProductBarcodeDto>(`${BARCODE_ENDPOINT}/${barcodeId}/deactivate`);
    return data;
  },
  async lookup(value: string): Promise<BarcodeLookupResultDto | null> {
    const response = await apiClient.get<BarcodeLookupResultDto>(`${BARCODE_ENDPOINT}/lookup`, {
      params: { value },
      validateStatus: (status) => status === 200 || status === 204,
    });
    if (response.status === 204 || !response.data) {
      return null;
    }
    return response.data;
  },
};

export default productBarcodeService;
