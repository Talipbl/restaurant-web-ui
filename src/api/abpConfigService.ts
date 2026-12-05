import { createAbpReactAppConfig } from '@volo/abp-react-app-config';
import apiClient from './apiClient';
import type { AbpApplicationConfigurationResponse } from '../types/abp';

const CULTURE_KEY = 'abp_culture';

export function getStoredCulture(): string {
  return localStorage.getItem(CULTURE_KEY) || 'tr';
}

export function setStoredCulture(culture: string): void {
  localStorage.setItem(CULTURE_KEY, culture);
}

export const abpAppConfig = createAbpReactAppConfig<AbpApplicationConfigurationResponse>();

export const { usePolicies, useSnapshot, useTranslation } = abpAppConfig;

export async function fetchApplicationConfiguration(culture?: string): Promise<AbpApplicationConfigurationResponse> {
  const activeCulture = culture || getStoredCulture();

  try {
    const response = await apiClient.get<AbpApplicationConfigurationResponse>(
      '/abp/application-configuration',
      {
        headers: {
          'Accept-Language': activeCulture
        }
      }
    );

    return response.data;
  } catch (error) {
    console.warn('ABP application-configuration endpointine erişilemedi:', error);
    return {
      auth: { grantedPolicies: {} },
      localization: {
        currentCulture: {
          cultureName: activeCulture,
          name: activeCulture,
          displayName: activeCulture === 'en' ? 'English' : 'Türkçe',
          englishName: activeCulture === 'en' ? 'English' : 'Turkish',
          nativeName: activeCulture === 'en' ? 'English' : 'Türkçe',
          isRightToLeft: false,
          threeLetterWindowsLanguageName: activeCulture.toUpperCase(),
          twoLetterIsoLanguageName: activeCulture
        },
        languages: [
          { cultureName: 'tr', displayName: 'Türkçe', flagIcon: 'tr' },
          { cultureName: 'en', displayName: 'English', flagIcon: 'gb' }
        ],
        values: {}
      },
      currentUser: { isAuthenticated: false }
    };
  }
}
