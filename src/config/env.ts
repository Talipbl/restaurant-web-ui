export type AppEnvironment = 'Box' | 'Cloud';

/**
 * Projenin çalışma ortamını döndürür.
 * VITE_APP_ENV ortam değişkeni ile belirlenir:
 * - 'Box'   : Yerel şube kutusu (BranchBox) üzerinde çalışır (LAN/edge ortamı).
 * - 'Cloud' : Bulut sunucusu üzerinde çalışır (varsayılan).
 */
export const getAppEnvironment = (): AppEnvironment => {
  const envVal = import.meta.env.VITE_APP_ENV;
  if (typeof envVal === 'string' && envVal.toLowerCase() === 'box') {
    return 'Box';
  }
  return 'Cloud';
};

export const APP_ENV: AppEnvironment = getAppEnvironment();

export const isBoxEnvironment = (): boolean => getAppEnvironment() === 'Box';
export const isCloudEnvironment = (): boolean => getAppEnvironment() === 'Cloud';
