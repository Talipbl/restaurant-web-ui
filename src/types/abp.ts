export interface LanguageInfo {
  cultureName: string;
  uiCultureName?: string;
  displayName: string;
  icon?: string;
  flagIcon?: string;
}

export interface CurrentCulture {
  displayName: string;
  englishName: string;
  threeLetterWindowsLanguageName: string;
  twoLetterIsoLanguageName: string;
  isRightToLeft: boolean;
  cultureName: string;
  name: string;
  nativeName: string;
}

export interface LocalizationConfig {
  currentCulture: CurrentCulture;
  defaultResourceName?: string;
  languages: LanguageInfo[];
  values: Record<string, Record<string, string>>;
}

export interface AuthConfig {
  policies?: Record<string, boolean>;
  grantedPolicies: Record<string, boolean>;
}

export interface CurrentUser {
  isAuthenticated: boolean;
  id?: string;
  tenantId?: string;
  userName?: string;
  name?: string;
  surName?: string;
  email?: string;
  emailVerified?: boolean;
  phoneNumber?: string;
  phoneNumberVerified?: boolean;
  roles?: string[];
}

export interface AbpApplicationConfigurationResponse {
  auth: AuthConfig;
  localization: LocalizationConfig;
  currentUser: CurrentUser;
  setting?: {
    values: Record<string, string>;
  };
  multiTenancy?: {
    isEnabled: boolean;
  };
}
