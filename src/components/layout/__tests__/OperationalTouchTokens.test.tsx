import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import fs from 'fs';
import path from 'path';
import OperationalLayout from '../OperationalLayout';
import OperationalHeader from '../OperationalHeader';

vi.mock('@tanstack/react-router', () => ({
  useRouterState: ({ select }: { select: (state: any) => any }) =>
    select({ location: { pathname: '/pos' } }),
  useNavigate: () => vi.fn(),
  Link: ({ children, to, className, ...props }: any) => (
    <a href={to} className={className} {...props}>
      {children}
    </a>
  ),
}));

vi.mock('../../Sidebar', () => ({
  default: () => <div data-testid="mock-sidebar">Sidebar</div>,
  Sidebar: () => <div data-testid="mock-sidebar">Sidebar</div>,
}));

vi.mock('../../common/OrganizationUnitSelector', () => ({
  default: () => <div data-testid="mock-ou">OU Selector</div>,
}));

vi.mock('../OperationalConnectionBadge', () => ({
  default: () => <div data-testid="mock-conn-badge">Online</div>,
  OperationalConnectionBadge: () => <div data-testid="mock-conn-badge">Online</div>,
}));

vi.mock('../../common/LanguageSelector', () => ({
  default: () => <div data-testid="mock-lang"><button type="button">TR</button></div>,
}));

vi.mock('../../common/ThemeToggle', () => ({
  default: () => <div data-testid="mock-theme"><button type="button">Theme</button></div>,
}));

vi.mock('../../common/BranchConnectionBadge', () => ({
  BranchConnectionBadge: () => <div data-testid="mock-badge">Online</div>,
}));

vi.mock('../../../context/AbpContext', () => ({
  useLocalization: () => ({
    l: (key: string, def?: string) => def || key,
    currentLanguage: 'tr',
  }),
  usePermission: () => ({
    isGranted: () => true,
    can: () => true,
  }),
}));

vi.mock('../../../context/ThemeContext', () => ({
  useTheme: () => ({
    theme: 'light',
    effectiveTheme: 'light',
    themeMode: 'light',
    cycleThemeMode: vi.fn(),
  }),
  ThemeProvider: ({ children }: any) => <div>{children}</div>,
}));

vi.mock('../../../context/RestaurantContext', () => ({
  useRestaurant: () => ({
    currentOuId: 'ou-1',
    isBranchSelected: true,
  }),
  RestaurantProvider: ({ children }: any) => <div>{children}</div>,
}));

vi.mock('../../../auth/authService', () => ({
  useAuthSnapshot: () => ({
    user: {
      id: '123',
      userName: 'pos_cashier',
      name: 'Cashier',
      roles: ['cashier'],
    },
  }),
}));

vi.mock('../../../auth/hostAuthorization', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../../auth/hostAuthorization')>();
  return {
    ...actual,
    isHostUser: () => false,
  };
});

vi.mock('../../common/BranchFreezeAlert', () => ({
  default: () => <div data-testid="mock-freeze-alert">Alert</div>,
}));

describe('FED-188 Touch Design Tokens & Operational Shell CSS', () => {
  it('defines the required touch design tokens in src/index.css', () => {
    const cssPath = path.resolve(__dirname, '../../../../src/index.css');
    const cssContent = fs.readFileSync(cssPath, 'utf-8');

    // Kapsam token'ları
    expect(cssContent).toContain('--touch-min: 48px;');
    expect(cssContent).toContain('--touch-primary: 64px;');
    expect(cssContent).toContain('--touch-gap: 12px;');
    expect(cssContent).toContain('--touch-radius: 12px;');

    // Kabuk geneli davranışlar
    expect(cssContent).toContain('touch-action: manipulation;');
    expect(cssContent).toContain('overscroll-behavior: contain;');
    expect(cssContent).toContain('container-type: inline-size;');
    expect(cssContent).toContain('container-name: operational-shell;');

    // Buton boyutları ve dokunmatik geri bildirim
    expect(cssContent).toContain('min-height: var(--touch-min, 48px);');
    expect(cssContent).toContain('width: var(--touch-min, 48px);');
    expect(cssContent).toContain('height: var(--touch-min, 48px);');
    expect(cssContent).toContain('transform: scale(0.97);');

    // Hover kısıtlaması (@media (hover: hover))
    expect(cssContent).toContain('@media (hover: hover)');
  });

  it('renders OperationalLayout with .operational-shell wrapper', () => {
    const { container } = render(
      <OperationalLayout>
        <div data-testid="test-child">POS View</div>
      </OperationalLayout>
    );

    const shell = container.querySelector('.operational-shell');
    expect(shell).toBeInTheDocument();
    expect(screen.getByTestId('test-child')).toBeInTheDocument();
  });

  it('renders OperationalHeader with status bar touch elements and no deprecated tabs', () => {
    const { container } = render(<OperationalHeader />);

    const header = container.querySelector('.operational-top-header');
    expect(header).toBeInTheDocument();

    // Operasyon menüsü modül ekranlarında üst barda yer alır (ana ekran hariç)
    expect(container.querySelector('.operational-tabs-nav')).toBeInTheDocument();

    // Dokunmatik butonlar: kilit, kullanıcı chip'i veya geri dönüş butonu
    expect(screen.getByTestId('operational-user-chip')).toBeInTheDocument();
    fireEvent.click(screen.getByTestId('operational-user-chip'));
    expect(screen.getByTestId('operational-lock-btn')).toBeInTheDocument();

    // FED-190: ERP flyout toggle ve 'Yönetim Paneli' switch butonu OperationalHeader'dan kaldırıldı
    expect(container.querySelector('.operational-menu-toggle-btn')).not.toBeInTheDocument();
    expect(container.querySelector('.operational-switch-mode-btn')).not.toBeInTheDocument();
  });
});
