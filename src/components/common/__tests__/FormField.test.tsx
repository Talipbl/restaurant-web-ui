import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import React from 'react';
import FormField from '../FormField';

vi.mock('../../../context/AbpContext', () => ({
  useLocalization: () => ({
    l: (key: string, def?: string) => def || key,
  }),
  useAbp: () => ({ config: {}, isGranted: () => true }),
  usePermission: () => ({ isGranted: () => true }),
}));


describe('FormField Component', () => {
  it('renders label with asterisk when required', () => {
    render(
      <FormField label="Kullanıcı Adı" required htmlFor="username">
        <input id="username" />
      </FormField>
    );

    expect(screen.getByText('Kullanıcı Adı')).toBeInTheDocument();
    expect(screen.getByText('*')).toBeInTheDocument();
  });

  it('renders error message underneath', () => {
    render(
      <FormField label="E-posta" error="Geçersiz e-posta adresi">
        <input />
      </FormField>
    );

    expect(screen.getByText('Geçersiz e-posta adresi')).toBeInTheDocument();
  });

  it('renders description when no error is present', () => {
    render(
      <FormField label="Şifre" description="En az 6 karakter olmalıdır.">
        <input />
      </FormField>
    );

    expect(screen.getByText('En az 6 karakter olmalıdır.')).toBeInTheDocument();
  });
});
