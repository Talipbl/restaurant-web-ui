import React from 'react';
import { render, screen, fireEvent, renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { UnsavedChangesProvider, useUnsavedChanges } from '../UnsavedChangesContext';
import { useUnsavedGuard } from '../../hooks/useUnsavedGuard';

vi.mock('../AbpContext', () => ({
  useLocalization: () => ({
    l: (_key: string, defaultValue?: string) => defaultValue || '',
  }),
}));

const TestComponent = ({ isDirty, onSave }: { isDirty: boolean; onSave?: () => void }) => {
  const { guardClose } = useUnsavedGuard({
    isDirty,
    onSave,
    title: 'Test Unsaved Guard',
    message: 'Guard test message',
  });

  return (
    <button type="button" onClick={() => guardClose(vi.fn())}>
      Close Form
    </button>
  );
};

describe('UnsavedChangesContext & useUnsavedGuard', () => {
  it('executes proceed callback immediately when isDirty is false', () => {
    const handleProceed = vi.fn();

    const { result } = renderHook(() => useUnsavedGuard({ isDirty: false }), {
      wrapper: ({ children }) => <UnsavedChangesProvider>{children}</UnsavedChangesProvider>,
    });

    result.current.guardClose(handleProceed);
    expect(handleProceed).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('opens central UnsavedChangesModal when isDirty is true', () => {
    render(
      <UnsavedChangesProvider>
        <TestComponent isDirty={true} />
      </UnsavedChangesProvider>
    );

    fireEvent.click(screen.getByText('Close Form'));

    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(screen.getByText('Test Unsaved Guard')).toBeInTheDocument();
    expect(screen.getByText('Guard test message')).toBeInTheDocument();
  });

  it('discards changes and proceeds when Discard button is clicked', () => {
    const handleProceed = vi.fn();

    const Component = () => {
      const { guardClose } = useUnsavedGuard({ isDirty: true });
      return <button onClick={() => guardClose(handleProceed)}>Close</button>;
    };

    render(
      <UnsavedChangesProvider>
        <Component />
      </UnsavedChangesProvider>
    );

    fireEvent.click(screen.getByText('Close'));
    fireEvent.click(screen.getByText('Değişiklikleri Yoksay'));

    expect(handleProceed).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('saves changes and proceeds when Save button is clicked', async () => {
    const handleSave = vi.fn().mockResolvedValue(undefined);
    const handleProceed = vi.fn();

    const Component = () => {
      const { guardClose } = useUnsavedGuard({ isDirty: true, onSave: handleSave });
      return <button onClick={() => guardClose(handleProceed)}>Close</button>;
    };

    render(
      <UnsavedChangesProvider>
        <Component />
      </UnsavedChangesProvider>
    );

    fireEvent.click(screen.getByText('Close'));
    fireEvent.click(screen.getByText('Kaydet ve Çık'));

    expect(handleSave).toHaveBeenCalledTimes(1);
  });
});
