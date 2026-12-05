import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import UnsavedChangesModal from '../UnsavedChangesModal';

vi.mock('../../../context/AbpContext', () => ({
  useLocalization: () => ({
    l: (_key: string, defaultValue?: string) => defaultValue || '',
  }),
}));

describe('UnsavedChangesModal', () => {
  it('should not render anything when isOpen is false', () => {
    const { container } = render(
      <UnsavedChangesModal
        isOpen={false}
        onDiscard={vi.fn()}
        onCancel={vi.fn()}
      />
    );
    expect(container.firstChild).toBeNull();
  });

  it('should render default title and message when isOpen is true', () => {
    render(
      <UnsavedChangesModal
        isOpen={true}
        onDiscard={vi.fn()}
        onCancel={vi.fn()}
      />
    );

    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(screen.getByText('Kaydedilmemiş Değişiklikler')).toBeInTheDocument();
    expect(
      screen.getByText(
        'Yaptığınız değişiklikler henüz kaydedilmedi. Sayfadan ayrılırsanız yapılan değişiklikler kaybolacaktır.'
      )
    ).toBeInTheDocument();
  });

  it('should render custom title and message', () => {
    render(
      <UnsavedChangesModal
        isOpen={true}
        title="Form Değişiklikleri Kaybedilecek"
        message="Bu formu kapatırsanız girmiş olduğunuz veriler silinecektir."
        onDiscard={vi.fn()}
        onCancel={vi.fn()}
      />
    );

    expect(
      screen.getByText('Form Değişiklikleri Kaybedilecek')
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        'Bu formu kapatırsanız girmiş olduğunuz veriler silinecektir.'
      )
    ).toBeInTheDocument();
  });

  it('should render 3-button layout when onSave is provided', () => {
    render(
      <UnsavedChangesModal
        isOpen={true}
        onSave={vi.fn()}
        onDiscard={vi.fn()}
        onCancel={vi.fn()}
      />
    );

    expect(screen.getByText('Kaydet ve Çık')).toBeInTheDocument();
    expect(screen.getByText('Değişiklikleri Yoksay')).toBeInTheDocument();
    expect(screen.getByText('Düzenlemeye Devam Et')).toBeInTheDocument();
  });

  it('should fire onDiscard when Discard button is clicked', () => {
    const handleDiscard = vi.fn();
    render(
      <UnsavedChangesModal
        isOpen={true}
        onDiscard={handleDiscard}
        onCancel={vi.fn()}
      />
    );

    fireEvent.click(screen.getByText('Değişiklikleri Yoksay'));
    expect(handleDiscard).toHaveBeenCalledTimes(1);
  });

  it('should fire onSave when Save button is clicked', () => {
    const handleSave = vi.fn();
    render(
      <UnsavedChangesModal
        isOpen={true}
        onSave={handleSave}
        onDiscard={vi.fn()}
        onCancel={vi.fn()}
      />
    );

    fireEvent.click(screen.getByText('Kaydet ve Çık'));
    expect(handleSave).toHaveBeenCalledTimes(1);
  });

  it('should fire onCancel/onClose when Continue Editing button or close X is clicked', () => {
    const handleCancel = vi.fn();
    render(
      <UnsavedChangesModal
        isOpen={true}
        onDiscard={vi.fn()}
        onCancel={handleCancel}
      />
    );

    fireEvent.click(screen.getByText('Düzenlemeye Devam Et'));
    expect(handleCancel).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByLabelText('Kapat'));
    expect(handleCancel).toHaveBeenCalledTimes(2);
  });

  it('should handle Escape key press to cancel', () => {
    const handleCancel = vi.fn();
    render(
      <UnsavedChangesModal
        isOpen={true}
        onDiscard={vi.fn()}
        onCancel={handleCancel}
      />
    );

    fireEvent.keyDown(window, { key: 'Escape' });
    expect(handleCancel).toHaveBeenCalledTimes(1);
  });

  it('should render changed count and list of changed items when provided', () => {
    render(
      <UnsavedChangesModal
        isOpen={true}
        changedCount={2}
        changedItems={['Ürün Adı: "Hamburger" -> "Double Burger"', 'Fiyat: 150 -> 180']}
        onDiscard={vi.fn()}
        onCancel={vi.fn()}
      />
    );

    expect(screen.getByText('2 değişiklik')).toBeInTheDocument();
    expect(
      screen.getByText('Ürün Adı: "Hamburger" -> "Double Burger"')
    ).toBeInTheDocument();
    expect(screen.getByText('Fiyat: 150 -> 180')).toBeInTheDocument();
  });

  it('should disable buttons and show saving spinner when isSaving is true', () => {
    render(
      <UnsavedChangesModal
        isOpen={true}
        onSave={vi.fn()}
        onDiscard={vi.fn()}
        onCancel={vi.fn()}
        isSaving={true}
      />
    );

    expect(screen.getByText('Kaydediliyor...')).toBeInTheDocument();
    const saveButton = screen.getByText('Kaydediliyor...').closest('button');
    const discardButton = screen.getByText('Değişiklikleri Yoksay').closest('button');
    const cancelButton = screen.getByText('Düzenlemeye Devam Et').closest('button');

    expect(saveButton).toBeDisabled();
    expect(discardButton).toBeDisabled();
    expect(cancelButton).toBeDisabled();
  });
});
