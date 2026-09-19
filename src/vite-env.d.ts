/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_APP_ENV?: 'Box' | 'Cloud' | string;
  readonly VITE_DEV_CERT_PATH?: string;
  readonly VITE_DEV_CERT_KEY_PATH?: string;
  readonly VITE_BACKEND_ORIGIN?: string;
  readonly VITE_TENANT_ROOT_DOMAIN?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
