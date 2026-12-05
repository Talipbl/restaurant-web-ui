import apiClient from '../../apiClient';
import type { PagedResultDto } from './pagedResultDto';
import type { BusinessType, EmployeeRange, TenantServiceTypes } from './onboardingService';

/**
 * bkz. REST-272 / REST-273 - kiracının işletme profili.
 *
 * Kiracının KENDİ profili `/shared/tenant-profile`, host admin'in kiracılar arası görünümü
 * `/shared/admin/tenant-profiles` altında; ikisi backend'de ayrı controller ve ayrı izin.
 */
const ENDPOINT = '/shared/tenant-profile';
const ADMIN_ENDPOINT = '/shared/admin/tenant-profiles';

export enum LegalEntityType {
  /** Şahıs şirketi - vergi kimliği TCKN'dir. */
  SoleProprietorship = 1,
  LimitedCompany = 2,
  JointStockCompany = 3,
  Other = 4,
}

export interface AddressDto {
  country: string;
  city: string;
  district: string;
  line: string;
  postalCode: string;
}

export interface TenantProfileDto {
  id: string;
  tenantId?: string | null;

  contactFullName?: string | null;
  contactTitle?: string | null;
  contactEmail?: string | null;
  /** E.164 biçiminde (ör. +905321112233). */
  contactPhone?: string | null;
  contactEmailVerifiedAt?: string | null;

  legalName?: string | null;
  legalEntityType?: LegalEntityType | null;
  taxOffice?: string | null;
  taxNumber?: string | null;
  mersisNo?: string | null;

  businessAddress: AddressDto;
  /** Boş olabilir; bu durumda fatura adresi işletme adresidir. */
  billingAddress: AddressDto;

  businessType?: BusinessType | null;
  serviceTypes: TenantServiceTypes;
  seatCapacity?: number | null;
  branchCount?: number | null;
  employeeRange?: EmployeeRange | null;

  billingEmail?: string | null;
  isEInvoiceTaxpayer: boolean;

  website?: string | null;
  instagramHandle?: string | null;

  termsVersion?: string | null;
  termsAcceptedAt?: string | null;
  termsAcceptedByUserId?: string | null;
  marketingConsent: boolean;

  completionPercentage: number;
  isContactComplete: boolean;
  isCompanyComplete: boolean;
  isBusinessComplete: boolean;
  isBillingComplete: boolean;
}

export interface UpdateContactInput {
  fullName?: string | null;
  title?: string | null;
  email?: string | null;
  phone?: string | null;
}

export interface UpdateCompanyInput {
  legalName?: string | null;
  legalEntityType?: LegalEntityType | null;
  taxOffice?: string | null;
  taxNumber?: string | null;
  mersisNo?: string | null;
  /** Gönderilmezse mevcut adrese DOKUNULMAZ. */
  businessAddress?: AddressDto | null;
}

export interface UpdateBusinessInput {
  businessType?: BusinessType | null;
  serviceTypes: TenantServiceTypes;
  seatCapacity?: number | null;
  branchCount?: number | null;
  employeeRange?: EmployeeRange | null;
}

export interface UpdateBillingInput {
  billingEmail?: string | null;
  /** Boş bırakılırsa fatura adresi olarak işletme adresi kullanılır. */
  billingAddress?: AddressDto | null;
  isEInvoiceTaxpayer: boolean;
}

export interface UpdateChannelsInput {
  website?: string | null;
  instagramHandle?: string | null;
}

export interface LegalTermsDto {
  version: string;
  culture: string;
  termsUrl: string;
  privacyUrl: string;
  isAccepted: boolean;
}

export interface TenantProfileListItemDto {
  id: string;
  tenantId?: string | null;
  contactFullName?: string | null;
  contactPhone?: string | null;
  contactEmail?: string | null;
  legalName?: string | null;
  businessType?: BusinessType | null;
  city: string;
  completionPercentage: number;
}

export interface GetTenantProfileListInput {
  onlyIncomplete?: boolean;
  businessType?: BusinessType | null;
  city?: string | null;
  filter?: string | null;
  skipCount?: number;
  maxResultCount?: number;
}

export const tenantProfileService = {
  async get(): Promise<TenantProfileDto> {
    const { data } = await apiClient.get<TenantProfileDto>(ENDPOINT);
    return data;
  },

  async updateContact(input: UpdateContactInput): Promise<TenantProfileDto> {
    const { data } = await apiClient.put<TenantProfileDto>(`${ENDPOINT}/contact`, input);
    return data;
  },

  async updateCompany(input: UpdateCompanyInput): Promise<TenantProfileDto> {
    const { data } = await apiClient.put<TenantProfileDto>(`${ENDPOINT}/company`, input);
    return data;
  },

  async updateBusiness(input: UpdateBusinessInput): Promise<TenantProfileDto> {
    const { data } = await apiClient.put<TenantProfileDto>(`${ENDPOINT}/business`, input);
    return data;
  },

  async updateBilling(input: UpdateBillingInput): Promise<TenantProfileDto> {
    const { data } = await apiClient.put<TenantProfileDto>(`${ENDPOINT}/billing`, input);
    return data;
  },

  async updateChannels(input: UpdateChannelsInput): Promise<TenantProfileDto> {
    const { data } = await apiClient.put<TenantProfileDto>(`${ENDPOINT}/channels`, input);
    return data;
  },

  async getTerms(): Promise<LegalTermsDto> {
    const { data } = await apiClient.get<LegalTermsDto>(`${ENDPOINT}/terms`);
    return data;
  },

  async updateMarketingConsent(marketingConsent: boolean): Promise<TenantProfileDto> {
    const { data } = await apiClient.put<TenantProfileDto>(
      `${ENDPOINT}/marketing-consent`,
      null,
      { params: { marketingConsent } },
    );
    return data;
  },

  /** Host tarafı: belirli bir kiracının profili. */
  async getForTenant(tenantId: string): Promise<TenantProfileDto> {
    const { data } = await apiClient.get<TenantProfileDto>(`${ADMIN_ENDPOINT}/${tenantId}`);
    return data;
  },

  /** Host tarafı: kiracılar arası profil listesi. */
  async getList(
    input: GetTenantProfileListInput,
  ): Promise<PagedResultDto<TenantProfileListItemDto>> {
    const { data } = await apiClient.get<PagedResultDto<TenantProfileListItemDto>>(
      ADMIN_ENDPOINT,
      { params: input },
    );
    return data;
  },
};

export default tenantProfileService;
