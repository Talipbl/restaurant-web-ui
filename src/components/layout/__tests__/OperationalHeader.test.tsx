import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import OperationalHeader from '../OperationalHeader';

const mockNavigate = vi.fn();
const mockLock = vi.fn().mockResolvedValue(undefined);
const mockSetSessionLocked = vi.fn();
const mockLogout = vi.fn().mockResolvedValue(undefined);
let currentPathname = '/home';

vi.mock('@tanstack/react-router', () => ({
  useRouterState: ({ select }: { select: (state: any) => any }) =>
    select({ location: { pathname: currentPathname } }),
  useNavigate: () => mockNavigate,
  Link: ({ children, to, ...props }: any) => <a href={to} {...props}>{children}</a>,
}));

vi.mock('../../common/OrganizationUnitSelector', () => ({
  default: () => <div data-testid="mock-ou-selector">Kadıköy Şube</div>,
}));

vi.mock('../OperationalConnectionBadge', () => ({
  default: () => <div data-testid="mock-conn-badge">Online</div>,
}));

vi.mock('../../../context/AbpContext', () => ({
  useLocalization: () => ({
    l: (key: string, def?: string) => def || key,
    currentLanguage: 'tr',
  }),
  usePermission: () => ({ isGranted: () => true }),
}));

vi.mock('../../../context/ThemeContext', () => ({
  useTheme: () => ({ themeMode: 'light', effectiveTheme: 'light', cycleThemeMode: vi.fn() }),
}));

vi.mock('../../../api/services', () => ({ sessionLockService: { lock: () => mockLock() } }));
vi.mock('../../../state/sessionLockStore', () => ({ setSessionLocked: (v: boolean) => mockSetSessionLocked(v) }));
vi.mock('../../../context/RestaurantContext', () => ({
  useRestaurant: () => ({ currentOu: { displayName: 'Kadıköy' }, isBranchSelected: true }),
}));

vi.mock('../../../auth/authService', () => ({
  logout: () => mockLogout(),
  useAuthSnapshot: () => ({
    user: {
      name: 'Ahmet',
      surName: 'Yılmaz',
      userName: 'ayilmaz',
    },
    isAuthenticated: true,
  }),
}));

describe('OperationalHeader (FED-192 Hub-and-Spoke Status Bar)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    currentPathname = '/home';
  });

  it('renders home mode with logo, brand and branch selector on /home route', () => {
    currentPathname = '/home';
    render(<OperationalHeader />);

    // Logo & Marka
    expect(screen.getByText('G')).toBeInTheDocument();
    expect(screen.getByText('GustoERP')).toBeInTheDocument();
    expect(screen.getByText('OPERASYON')).toBeInTheDocument();
    expect(screen.getByTestId('mock-ou-selector')).toBeInTheDocument();

    // /home modunda geri butonu bulunmamalıdır
    expect(screen.queryByTestId('operational-back-btn')).not.toBeInTheDocument();
  });

  it('renders module mode with back button and module title on spoke routes (/pos)', () => {
    currentPathname = '/pos';
    render(<OperationalHeader />);

    // Geri butonu görünmeli
    const backBtn = screen.getByTestId('operational-back-btn');
    expect(backBtn).toBeInTheDocument();

    // Geri butonuna tıklanınca /home rotasına yönlendirmeli
    fireEvent.click(backBtn);
    expect(mockNavigate).toHaveBeenCalledWith({ to: '/home' });

    // Sayfa adı üst barda yazmaz; operasyon başlığı ve şube seçici görünür
    expect(screen.queryByRole('heading', { level: 1 })).not.toBeInTheDocument();
    expect(screen.getByText('OPERASYON')).toBeInTheDocument();
    expect(screen.getByTestId('mock-ou-selector')).toBeInTheDocument();
  });

  it('opens user menu and locks the session via real lock service', async () => {
    render(<OperationalHeader />);

    const userChip = screen.getByTestId('operational-user-chip');
    expect(screen.getByText('AY')).toBeInTheDocument(); // Ahmet Yılmaz initials
    expect(screen.queryByTestId('operational-lock-btn')).not.toBeInTheDocument();

    fireEvent.click(userChip);
    fireEvent.click(screen.getByTestId('operational-lock-btn'));

    await waitFor(() => expect(mockLock).toHaveBeenCalledTimes(1));
    await waitFor(() => expect(mockSetSessionLocked).toHaveBeenCalledWith(true));
    expect(mockNavigate).not.toHaveBeenCalledWith({ to: '/lock' });
  });

  it('navigates to /lock from the switch-user menu item', () => {
    render(<OperationalHeader />);

    fireEvent.click(screen.getByTestId('operational-user-chip'));
    fireEvent.click(screen.getByTestId('operational-switch-user-btn'));
    expect(mockNavigate).toHaveBeenCalledWith({ to: '/lock' });
  });

  it('logs out through the confirmation modal', async () => {
    render(<OperationalHeader />);

    fireEvent.click(screen.getByTestId('operational-user-chip'));
    fireEvent.click(screen.getByTestId('operational-logout-btn'));

    expect(mockLogout).not.toHaveBeenCalled();
    const confirmBtn = await screen.findByRole('button', { name: /çıkış yap|logout/i, hidden: false });
    fireEvent.click(confirmBtn);
    await waitFor(() => expect(mockLogout).toHaveBeenCalledTimes(1));
  });
  it('renders operations menu, cross-group switch, theme and fullscreen on module routes', () => {
    currentPathname = '/orders';
    render(<OperationalHeader />);

    expect(screen.getByTestId('operational-tabs-nav')).toBeInTheDocument();
    expect(screen.getByTestId('operational-tab-orders')).toHaveAttribute('aria-current', 'page');

    fireEvent.click(screen.getByTestId('operational-tab-tables'));
    expect(mockNavigate).toHaveBeenCalledWith({ to: '/tables' });

    // Depo & Lojistik grubuna geçiş
    fireEvent.click(screen.getByTestId('operational-logistics-btn'));
    expect(mockNavigate).toHaveBeenCalledWith({ to: '/goods-receipts' });

    expect(screen.getByRole('button', { name: /Açık Mod|Koyu Mod|Otomatik/i })).toBeInTheDocument();
    expect(screen.getByTestId('operational-fullscreen-btn')).toBeInTheDocument();
  });

  it('does not render the tab menu on the /home hub', () => {
    currentPathname = '/home';
    render(<OperationalHeader />);
    expect(screen.queryByTestId('operational-tabs-nav')).not.toBeInTheDocument();
    expect(screen.getByTestId('operational-logistics-btn')).toBeInTheDocument();
  });
});