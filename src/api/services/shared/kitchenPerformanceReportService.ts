import apiClient from '../../apiClient';

export interface DurationMetricsDto { lineCount:number; averagePrepMinutes:number; averageServiceDelayMinutes:number; averageTotalMinutes:number; }
export interface KitchenPerformanceReportDto {
  overall:DurationMetricsDto;
  byDepartment:Array<{departmentId?:string;departmentName?:string;metrics:DurationMetricsDto}>;
  byVariant:Array<{productVariantId:string;productVariantName?:string;metrics:DurationMetricsDto}>;
  byHour:Array<{hour:number;metrics:DurationMetricsDto}>;
  prepTimeThresholdMinutes:number;
  overThreshold:Array<{orderId:string;productVariantId:string;productVariantName?:string;prepMinutes:number}>;
}
export interface GetKitchenPerformanceReportInput { organizationUnitId?:string; fromBusinessDate:string; toBusinessDate:string; departmentId?:string; productVariantId?:string; hour?:number; }
const endpoint='/shared/kitchen-performance';
export const kitchenPerformanceReportService={
  async get(input:GetKitchenPerformanceReportInput){const{data}=await apiClient.get<KitchenPerformanceReportDto>(endpoint,{params:input});return data;},
  async export(input:GetKitchenPerformanceReportInput){const{data}=await apiClient.get<Blob>(`${endpoint}/export`,{params:input,responseType:'blob'});return data;},
};
