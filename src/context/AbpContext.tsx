import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import type { AbpApplicationConfigurationResponse, LanguageInfo } from '../types/abp';
import { fetchApplicationConfiguration, getStoredCulture, setStoredCulture } from '../api/abpConfigService';
import i18n from '../lib/i18n/i18n';
import { can as canHelper, hasPermission as hasPermissionHelper, type CanOptions } from '../lib/permissions';

interface AbpContextType {
  config: AbpApplicationConfigurationResponse | null;
  loading: boolean;
  currentLanguage: string;
  languages: LanguageInfo[];
  grantedPolicies: Record<string, boolean>;
  changeLanguage: (cultureName: string) => Promise<void>;
  l: (key: string, defaultValue?: string, resourceName?: string, params?: Record<string, any> | Array<any>) => string;
  isGranted: (policyName: string) => boolean;
  can: (permission: string | string[], options?: CanOptions) => boolean;
  hasPermission: (permission: string | string[]) => boolean;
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
    await i18n.changeLanguage(cultureName);
    await loadConfig(cultureName);
  };

  const grantedPolicies: Record<string, boolean> = config?.auth?.grantedPolicies || {};

  const isGranted = useCallback(
    (policyName: string): boolean => {
      if (!grantedPolicies) {
        return false;
      }
      return !!grantedPolicies[policyName];
    },
    [grantedPolicies]
  );

  const can = useCallback(
    (permission: string | string[], options?: CanOptions): boolean => {
      return canHelper(grantedPolicies, permission, options);
    },
    [grantedPolicies]
  );

  const hasPermission = useCallback(
    (permission: string | string[]): boolean => {
      return hasPermissionHelper(grantedPolicies, permission);
    },
    [grantedPolicies]
  );

  const l = useCallback(
    (key: string, defaultValue?: string, _resourceName?: string, params?: Record<string, any> | Array<any>): string => {
      let result = i18n.t(key, { defaultValue: defaultValue || key });
      if (result === key && defaultValue) {
        result = defaultValue;
      }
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
    [currentLanguage]
  );

  const languages: LanguageInfo[] = config?.localization?.languages || [
    { cultureName: 'tr', displayName: 'Türkçe', flagIcon: 'tr' },
    { cultureName: 'en', displayName: 'English', flagIcon: 'gb' },
    { cultureName: 'ru', displayName: 'Русский', flagIcon: 'ru' }
  ];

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
        can,
        hasPermission,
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
  const { isGranted, can, hasPermission, grantedPolicies } = useAbp();
  return { isGranted, can, hasPermission, grantedPolicies };
};
