import apiClient from '../../apiClient';

export interface TipReportDto {
  totalTipAmount:number; totalRevenue:number; tipToRevenueRatioPercent:number; cashTipAmount:number; cashTipCountsTowardCashRegister:boolean;
  byPaymentType:Array<{paymentType:number;tipAmount:number;paymentCount:number}>;
  byStaff:Array<{staffUserId?:string;tipAmount:number;paymentCount:number}>;
  byHour:Array<{hour:number;tipAmount:number}>;
}
export interface GetTipReportInput { organizationUnitId?:string;fromBusinessDate:string;toBusinessDate:string;staffUserId?:string;hour?:number; }
const endpoint='/order/reports/tip';
export const tipReportService={
  async get(input:GetTipReportInput){const{data}=await apiClient.get<TipReportDto>(endpoint,{params:input});return data;},
  async export(input:GetTipReportInput){const{data}=await apiClient.get<Blob>(`${endpoint}/export`,{params:input,responseType:'blob'});return data;},
};
