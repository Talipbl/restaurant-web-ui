import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import React from 'react';
import SearchInput from '../SearchInput';

describe('SearchInput Component', () => {
  it('renders input with placeholder', () => {
    render(<SearchInput placeholder="Ürün ara..." />);
    expect(screen.getByPlaceholderText('Ürün ara...')).toBeInTheDocument();
  });

  it('triggers debounced onChange after typing', async () => {
    const handleChange = vi.fn();
    render(<SearchInput onChange={handleChange} debounceMs={100} />);

    const input = screen.getByPlaceholderText('Ara...');
    fireEvent.change(input, { target: { value: 'Kahve' } });

    await waitFor(
      () => {
        expect(handleChange).toHaveBeenCalledWith('Kahve');
      },
      { timeout: 300 }
    );
  });
});
