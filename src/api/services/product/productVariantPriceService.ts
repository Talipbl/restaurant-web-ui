import apiClient from '../../apiClient';
import type { SalesChannel } from '../../models/commerce';

export interface ProductVariantPriceDto {
  id: string;
  productVariantId: string;
  organizationUnitId: string;
  organizationUnitName: string;
  salesChannel?: SalesChannel | null;
  price: number;
}

export interface CreateOrUpdateProductVariantPriceDto {
  organizationUnitId: string;
  salesChannel?: SalesChannel | null;
  price: number;
}

const ENDPOINT = '/products/variants';

export const productVariantPriceService = {
  async getList(productVariantId: string): Promise<ProductVariantPriceDto[]> {
    const { data } = await apiClient.get<ProductVariantPriceDto[]>(`${ENDPOINT}/${productVariantId}/prices`);
    return data;
  },
  async set(productVariantId: string, input: CreateOrUpdateProductVariantPriceDto): Promise<ProductVariantPriceDto> {
    const { data } = await apiClient.post<ProductVariantPriceDto>(`${ENDPOINT}/${productVariantId}/prices`, input);
    return data;
  },
  async delete(priceId: string): Promise<void> {
    await apiClient.delete(`${ENDPOINT}/prices/${priceId}`);
  },
};

export default productVariantPriceService;
