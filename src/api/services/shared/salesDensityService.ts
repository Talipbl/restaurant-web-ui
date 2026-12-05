import apiClient from '../../apiClient';

export interface GetHourlyDensityReportInput { organizationUnitId?: string; fromBusinessDate: string; toBusinessDate: string; serviceType?: number; }
export interface HeatmapCellDto { dayOfWeek: number; hour: number; orderCount: number; soldQuantity: number; netRevenueExcludingVat: number; isPeak: boolean; isDead: boolean; }
export interface HourlyDensityReportDto { heatmap: HeatmapCellDto[]; previousPeriodComparison: { currentOrderCount: number; currentNetRevenueExcludingVat: number; previousFromBusinessDate: string; previousToBusinessDate: string; previousOrderCount: number; previousNetRevenueExcludingVat: number; orderCountChangePercent?: number | null; revenueChangePercent?: number | null; }; }

const ENDPOINT = '/shared/sales-report/hourly-density';
export const salesDensityService = {
  async get(input: GetHourlyDensityReportInput): Promise<HourlyDensityReportDto> { const { data } = await apiClient.get<HourlyDensityReportDto>(ENDPOINT, { params: input }); return data; },
  async export(input: GetHourlyDensityReportInput): Promise<Blob> { const { data } = await apiClient.get<Blob>(`${ENDPOINT}/export`, { params: input, responseType: 'blob' }); return data; },
};
export default salesDensityService;
