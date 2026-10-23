import { render, screen } from '@testing-library/react';
import { describe, it, expect, vi } from 'vitest';
import React from 'react';
import TerminalAddressPanel from '../components/TerminalAddressPanel';

vi.mock('../../../../context/AbpContext', () => ({
  useLocalization: () => ({
    l: (key: string, fallback: string) => fallback,
  }),
}));

describe('TerminalAddressPanel', () => {
  it('bütün adresleri listeler ve QR kodu ilk adresi taşır', () => {
    render(
      <TerminalAddressPanel addresses={['https://192.168.1.50:8443/app', 'https://10.0.0.5:8443/app']} />
    );

    const items = screen.getAllByTestId('terminal-address-item').map((item) => item.textContent);
    expect(items).toEqual(['https://192.168.1.50:8443/app', 'https://10.0.0.5:8443/app']);
    expect(screen.getByTestId('terminal-address-qr')).toHaveAttribute('data-value', 'https://192.168.1.50:8443/app');
  });

  it('adres yoksa QR kodu yerine açıklama gösterir', () => {
    render(<TerminalAddressPanel addresses={[]} />);

    expect(screen.queryByTestId('terminal-address-qr')).not.toBeInTheDocument();
    expect(screen.getByTestId('terminal-address-empty')).toBeInTheDocument();
  });
});
