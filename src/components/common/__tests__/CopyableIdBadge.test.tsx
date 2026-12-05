import { describe, it, expect, vi, beforeEach } from 'vitest';
import React from 'react';
import { render, screen, fireEvent, act } from '@testing-library/react';
import { CopyableIdBadge } from '../CopyableIdBadge';
import * as AbpContextModule from '../../../context/AbpContext';

describe('CopyableIdBadge (FED-186)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.spyOn(AbpContextModule, 'useLocalization').mockReturnValue({
      l: (key: string, defaultVal?: string) => defaultVal || key,
    } as any);

    // Mock clipboard
    Object.assign(navigator, {
      clipboard: {
        writeText: vi.fn().mockResolvedValue(undefined),
      },
    });
  });

  it('varsayılan olarak kısaltılmış id ve prefix render etmelidir', () => {
    render(<CopyableIdBadge id="12345678-abcd-ef01-2345-6789abcdef01" prefix="ID:" />);

    expect(screen.getByText('ID:')).toBeInTheDocument();
    expect(screen.getByText('12345678...')).toBeInTheDocument();
  });

  it('showFull true olduğunda tam GUID render etmelidir', () => {
    const fullId = '12345678-abcd-ef01-2345-6789abcdef01';
    render(<CopyableIdBadge id={fullId} showFull />);

    expect(screen.getByText(fullId)).toBeInTheDocument();
  });

  it('tıklandığında panoya kopyalamalı ve kopyalandı geri bildirimi göstermelidir', async () => {
    vi.useFakeTimers();
    const fullId = '12345678-abcd-ef01-2345-6789abcdef01';
    render(<CopyableIdBadge id={fullId} prefix="ID:" />);

    const badge = screen.getByTitle(/Kimliği Kopyala/i);
    await act(async () => {
      fireEvent.click(badge);
    });

    expect(navigator.clipboard.writeText).toHaveBeenCalledWith(fullId);
    expect(screen.getByText(/Kopyalandı/i)).toBeInTheDocument();

    // 2 saniye sonra geri eski metne dönmeli
    act(() => {
      vi.advanceTimersByTime(2100);
    });
    expect(screen.queryByText(/Kopyalandı/i)).not.toBeInTheDocument();
    expect(screen.getByText('12345678...')).toBeInTheDocument();

    vi.useRealTimers();
  });

  it('id boş veya geçersizse null dönmelidir', () => {
    const { container } = render(<CopyableIdBadge id="" />);
    expect(container.firstChild).toBeNull();
  });
});
