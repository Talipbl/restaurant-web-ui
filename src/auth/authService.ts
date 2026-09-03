import { useAbp } from '../context/AbpContext';
import type { CurrentUser } from '../types/abp';

export function login(): void {
  const returnUrl = `${window.location.pathname}${window.location.search}`;
  window.location.assign(`/Account/Login?returnUrl=${encodeURIComponent(returnUrl)}`);
}


export function logout(): void {
  window.location.assign('/Account/Logout');
  localStorage.removeItem('__ou_id');
}

export function useAuthSnapshot(): { user: CurrentUser | null; isAuthenticated: boolean } {
  const { config } = useAbp();
  return {
    user: config?.currentUser ?? null,
    isAuthenticated: config?.currentUser?.isAuthenticated ?? false,
  };
}
