import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import React from 'react';
import PermissionGuard from '../PermissionGuard';

const mockGrantedPolicies: Record<string, boolean> = {
  'Product.Create': true,
  'Product.Delete': false,
};

vi.mock('../../../context/AbpContext', () => ({
  usePermission: () => ({
    can: (perm: string | string[], options?: { requireAll?: boolean }) => {
      const perms = Array.isArray(perm) ? perm : [perm];
      return options?.requireAll
        ? perms.every((p) => !!mockGrantedPolicies[p])
        : perms.some((p) => !!mockGrantedPolicies[p]);
    },
    hasPermission: (perm: string | string[]) => {
      const perms = Array.isArray(perm) ? perm : [perm];
      return perms.some((p) => !!mockGrantedPolicies[p]);
    },
    isGranted: (p: string) => !!mockGrantedPolicies[p],
    grantedPolicies: mockGrantedPolicies,
  }),
}));

describe('PermissionGuard Component', () => {
  it('renders children when user has the required permission', () => {
    render(
      <PermissionGuard permission="Product.Create">
        <button>Yeni Ürün Ekle</button>
      </PermissionGuard>
    );

    expect(screen.getByText('Yeni Ürün Ekle')).toBeInTheDocument();
  });

  it('hides children when user lacks the required permission', () => {
    render(
      <PermissionGuard permission="Product.Delete">
        <button>Ürünü Sil</button>
      </PermissionGuard>
    );

    expect(screen.queryByText('Ürünü Sil')).not.toBeInTheDocument();
  });

  it('renders fallback component when user lacks permission', () => {
    render(
      <PermissionGuard
        permission="Product.Delete"
        fallback={<span>Yetkiniz yok</span>}
      >
        <button>Ürünü Sil</button>
      </PermissionGuard>
    );

    expect(screen.queryByText('Ürünü Sil')).not.toBeInTheDocument();
    expect(screen.getByText('Yetkiniz yok')).toBeInTheDocument();
  });
});
