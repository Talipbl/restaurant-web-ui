import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import React from 'react';
import EmptyState from '../EmptyState';

vi.mock('../../../context/AbpContext', () => ({
  useLocalization: () => ({
    l: (key: string, def?: string) => def || key,
  }),
}));

describe('EmptyState Component', () => {
  it('renders default title and description', () => {
    render(<EmptyState />);
    expect(screen.getByText('Kayıt Bulunamadı')).toBeInTheDocument();
  });

  it('renders custom title, description, and action', () => {
    render(
      <EmptyState
        title="Hiç Sipariş Yok"
        description="Şu anda bekleyen sipariş bulunmuyor."
        action={<button>Yeni Sipariş</button>}
      />
    );

    expect(screen.getByText('Hiç Sipariş Yok')).toBeInTheDocument();
    expect(screen.getByText('Şu anda bekleyen sipariş bulunmuyor.')).toBeInTheDocument();
    expect(screen.getByText('Yeni Sipariş')).toBeInTheDocument();
  });
});
