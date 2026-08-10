import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import type { AbpApplicationConfigurationResponse, LanguageInfo } from '../types/abp';
import { fetchApplicationConfiguration, getStoredCulture, setStoredCulture } from '../api/abpConfigService';

interface AbpContextType {
  config: AbpApplicationConfigurationResponse | null;
  loading: boolean;
  currentLanguage: string;
  languages: LanguageInfo[];
  grantedPolicies: Record<string, boolean>;
  changeLanguage: (cultureName: string) => Promise<void>;
  l: (key: string, defaultValue?: string, resourceName?: string, params?: Record<string, any> | Array<any>) => string;
  isGranted: (policyName: string) => boolean;
  refreshConfig: () => Promise<void>;
}

const AbpContext = createContext<AbpContextType | undefined>(undefined);

export const AbpProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [config, setConfig] = useState<AbpApplicationConfigurationResponse | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [currentLanguage, setCurrentLanguage] = useState<string>(getStoredCulture());

  const loadConfig = useCallback(async (culture?: string) => {
    setLoading(true);
    const targetCulture = culture || currentLanguage || getStoredCulture();
    try {
      const data = await fetchApplicationConfiguration(targetCulture);
      setConfig(data);
      if (data.localization?.currentCulture?.cultureName) {
        setCurrentLanguage(data.localization.currentCulture.cultureName);
      }
    } catch (err) {
      console.error('Failed to load ABP application configuration', err);
    } finally {
      setLoading(false);
    }
  }, [currentLanguage]);

  useEffect(() => {
    let isMounted = true;
    setLoading(true);
    const targetCulture = currentLanguage || getStoredCulture();
    fetchApplicationConfiguration(targetCulture)
      .then((data) => {
        if (isMounted) {
          setConfig(data);
          if (data.localization?.currentCulture?.cultureName) {
            setCurrentLanguage(data.localization.currentCulture.cultureName);
          }
        }
      })
      .catch((err) => {
        console.error('Failed to load ABP application configuration', err);
      })
      .finally(() => {
        if (isMounted) setLoading(false);
      });

    return () => {
      isMounted = false;
    };
  }, []);

  const changeLanguage = async (cultureName: string) => {
    setStoredCulture(cultureName);
    setCurrentLanguage(cultureName);
    await loadConfig(cultureName);
  };

  const isGranted = useCallback(
    (policyName: string): boolean => {
      if (!config || !config.auth || !config.auth.grantedPolicies) {
        return true; // Fallback default to allow if not configured yet
      }
      return !!config.auth.grantedPolicies[policyName];
    },
    [config]
  );

  const l = useCallback(
    (key: string, defaultValue?: string, resourceName?: string, params?: Record<string, any> | Array<any>): string => {
      if (!config || !config.localization || !config.localization.values) {
        return defaultValue || key;
      }

      const values = config.localization.values;
      let foundValue: string | undefined;

      // 1. Belirtilen kaynak adında ara (Örn: 'Product', 'Inventory', 'Recipe', 'Order', 'Shared')
      if (resourceName && values[resourceName] && values[resourceName][key] !== undefined) {
        foundValue = values[resourceName][key];
      }

      // 2. Belirtilen kaynakta bulunamadıysa sırayla tüm kaynaklarda ara
      if (foundValue === undefined) {
        const searchResources = ['Shared', 'Product', 'Inventory', 'Recipe', 'Order', 'Default'];
        for (const res of searchResources) {
          if (values[res] && values[res][key] !== undefined) {
            foundValue = values[res][key];
            break;
          }
        }
      }

      // 3. Genel nesne anahtarları içinde tara
      if (foundValue === undefined) {
        for (const resKey of Object.keys(values)) {
          if (values[resKey] && values[resKey][key] !== undefined) {
            foundValue = values[resKey][key];
            break;
          }
        }
      }

      const result = foundValue !== undefined ? foundValue : defaultValue || key;

      // Parametre replasmanı (ör. {0}, {1} veya {Code}, {Price})
      if (params) {
        if (Array.isArray(params)) {
          return params.reduce((acc, val, idx) => acc.replace(new RegExp(`\\{${idx}\\}`, 'g'), String(val)), result);
        } else if (typeof params === 'object') {
          return Object.keys(params).reduce((acc, propKey) => {
            return acc.replace(new RegExp(`\\{${propKey}\\}`, 'g'), String(params[propKey]));
          }, result);
        }
      }

      return result;
    },
    [config]
  );

  const languages: LanguageInfo[] = config?.localization?.languages || [
    { cultureName: 'tr', displayName: 'Türkçe', flagIcon: 'tr' },
    { cultureName: 'en', displayName: 'English', flagIcon: 'gb' },
    { cultureName: 'ru', displayName: 'Русский', flagIcon: 'ru' }
  ];

  const grantedPolicies: Record<string, boolean> = config?.auth?.grantedPolicies || {};

  return (
    <AbpContext.Provider
      value={{
        config,
        loading,
        currentLanguage,
        languages,
        grantedPolicies,
        changeLanguage,
        l,
        isGranted,
        refreshConfig: () => loadConfig(currentLanguage),
      }}
    >
      {children}
    </AbpContext.Provider>
  );
};

export const useAbp = () => {
  const context = useContext(AbpContext);
  if (!context) {
    throw new Error('useAbp must be used within an AbpProvider');
  }
  return context;
};

export const useLocalization = () => {
  const { l, currentLanguage, languages, changeLanguage } = useAbp();
  return { l, currentLanguage, languages, changeLanguage };
};

export const usePermission = () => {
  const { isGranted, grantedPolicies } = useAbp();
  return { isGranted, grantedPolicies };
};
