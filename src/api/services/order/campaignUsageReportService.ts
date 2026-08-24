import apiClient from '../../apiClient';

export interface CampaignFinancialsDto {lineCount:number;discountAmount:number;netRevenueExcludingVat:number;cost:number;marginPercent:number;}
export interface CampaignUsageReportDto {campaigns:Array<{campaignId:string;campaignName:string;validFrom?:string;validTo?:string;financials:CampaignFinancialsDto;topVariants:Array<{productVariantId:string;productVariantName?:string;quantity:number;netRevenueExcludingVat:number}>;dailyTrend:Array<{businessDate:string;usageCount:number;discountAmount:number}>}>;manualDiscounts:CampaignFinancialsDto;noDiscount:CampaignFinancialsDto;}
export interface GetCampaignUsageReportInput {organizationUnitId?:string;fromBusinessDate:string;toBusinessDate:string;salesChannel?:number;campaignId?:string;}
const endpoint='/order/reports/campaign-usage';
export const campaignUsageReportService={async get(input:GetCampaignUsageReportInput){const{data}=await apiClient.get<CampaignUsageReportDto>(endpoint,{params:input});return data;},async export(input:GetCampaignUsageReportInput){const{data}=await apiClient.get<Blob>(`${endpoint}/export`,{params:input,responseType:'blob'});return data;}};
