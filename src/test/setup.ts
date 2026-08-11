import '@testing-library/jest-dom';
import { vi } from 'vitest';

vi.mock('../api/abpConfigService', () => ({
  getStoredCulture: () => 'tr',
  setStoredCulture: vi.fn(),
  fetchApplicationConfiguration: vi.fn().mockResolvedValue({
    auth: { grantedPolicies: {} },
    localization: {
      currentCulture: {
        cultureName: 'tr', name: 'tr', displayName: 'Türkçe', englishName: 'Turkish',
        nativeName: 'Türkçe', isRightToLeft: false, threeLetterWindowsLanguageName: 'TR',
        twoLetterIsoLanguageName: 'tr',
      },
      languages: [{ cultureName: 'tr', displayName: 'Türkçe', flagIcon: 'tr' }],
      values: {},
    },
    currentUser: { isAuthenticated: false },
  }),
}));
