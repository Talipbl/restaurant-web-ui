import apiClient from '../../apiClient';
import type { TenantProfileDto, UpdateContactInput } from './tenantProfileService';

/** İlk kurulum sihirbazı API servisi. */
const ENDPOINT = '/onboarding';

export enum OnboardingStatus {
  NotStarted = 1,
  InProgress = 2,
  Completed = 3,
}

export enum OnboardingStep {
  Password = 1,
  Contact = 2,
  Business = 3,
  Terms = 4,
  Pin = 5,
  Branch = 6,
  Summary = 7,
}

export enum BusinessType {
  Restaurant = 1,
  Cafe = 2,
  Patisserie = 3,
  Bar = 4,
  CloudKitchen = 5,
}

/** Bayrak (flags) enum - birden fazlası seçilebilir. */
export enum TenantServiceTypes {
  None = 0,
  DineIn = 1,
  Delivery = 2,
  Takeaway = 4,
}

export enum EmployeeRange {
  UpToFive = 1,
  SixToTen = 2,
  ElevenToTwentyFive = 3,
  TwentySixToFifty = 4,
  MoreThanFifty = 5,
}

export interface OnboardingStateDto {
  status: OnboardingStatus;
  currentStep: OnboardingStep;
  tenantDisplayName?: string | null;
  adminEmail?: string | null;
  profile: TenantProfileDto;
  isTermsAccepted: boolean;
  isPinSet: boolean;
  /** Sunucu tarafı karar - istemci kendi başına "bitirilebilir" demez. */
  canComplete: boolean;
}

export interface SetOnboardingPasswordInput {
  newPassword: string;
}

export interface SaveOnboardingBusinessInput {
  businessType?: BusinessType | null;
  serviceTypes: TenantServiceTypes;
  seatCapacity?: number | null;
  branchCount?: number | null;
  employeeRange?: EmployeeRange | null;
  timeZone?: string | null;
  defaultLanguage?: string | null;
}

export interface AcceptTermsInput {
  version: string;
  marketingConsent: boolean;
}

export interface SetOnboardingPinInput {
  pin: string;
}

export interface CreateFirstBranchInput {
  displayName: string;
}

export const onboardingService = {
  async getState(): Promise<OnboardingStateDto> {
    const { data } = await apiClient.get<OnboardingStateDto>(`${ENDPOINT}/state`);
    return data;
  },

  async setPassword(input: SetOnboardingPasswordInput): Promise<OnboardingStateDto> {
    const { data } = await apiClient.post<OnboardingStateDto>(`${ENDPOINT}/password`, input);
    return data;
  },

  async saveContact(input: UpdateContactInput): Promise<OnboardingStateDto> {
    const { data } = await apiClient.post<OnboardingStateDto>(`${ENDPOINT}/contact`, input);
    return data;
  },

  async saveBusiness(input: SaveOnboardingBusinessInput): Promise<OnboardingStateDto> {
    const { data } = await apiClient.post<OnboardingStateDto>(`${ENDPOINT}/business`, input);
    return data;
  },

  async acceptTerms(input: AcceptTermsInput): Promise<OnboardingStateDto> {
    const { data } = await apiClient.post<OnboardingStateDto>(`${ENDPOINT}/terms`, input);
    return data;
  },

  async setPin(input: SetOnboardingPinInput): Promise<OnboardingStateDto> {
    const { data } = await apiClient.post<OnboardingStateDto>(`${ENDPOINT}/pin`, input);
    return data;
  },

  async createFirstBranch(input: CreateFirstBranchInput): Promise<OnboardingStateDto> {
    const { data } = await apiClient.post<OnboardingStateDto>(`${ENDPOINT}/branch`, input);
    return data;
  },

  async skipBranch(): Promise<OnboardingStateDto> {
    const { data } = await apiClient.post<OnboardingStateDto>(`${ENDPOINT}/branch/skip`);
    return data;
  },

  async complete(): Promise<OnboardingStateDto> {
    const { data } = await apiClient.post<OnboardingStateDto>(`${ENDPOINT}/complete`);
    return data;
  },
};

export default onboardingService;
