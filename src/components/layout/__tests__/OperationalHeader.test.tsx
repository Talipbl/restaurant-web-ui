import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import OperationalHeader from '../OperationalHeader';

const mockNavigate = vi.fn();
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
}));

vi.mock('../../../auth/authService', () => ({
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

    // Modül başlığı görünmeli
    expect(screen.getByRole('heading', { level: 1 })).toBeInTheDocument();
  });

  it('navigates to /lock when clicking user chip or lock button', () => {
    render(<OperationalHeader />);

    const userChip = screen.getByTestId('operational-user-chip');
    expect(userChip).toBeInTheDocument();
    expect(screen.getByText('AY')).toBeInTheDocument(); // Ahmet Yılmaz initials

    fireEvent.click(userChip);
    expect(mockNavigate).toHaveBeenCalledWith({ to: '/lock' });

    const lockBtn = screen.getByTestId('operational-lock-btn');
    fireEvent.click(lockBtn);
    expect(mockNavigate).toHaveBeenCalledWith({ to: '/lock' });
  });

  it('does NOT render language or theme selectors in status bar', () => {
    const { container } = render(<OperationalHeader />);

    expect(container.querySelector('[data-testid="mock-lang"]')).not.toBeInTheDocument();
    expect(container.querySelector('[data-testid="mock-theme"]')).not.toBeInTheDocument();
  });
});
