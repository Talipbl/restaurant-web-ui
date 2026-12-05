import { describe, it, expect } from 'vitest';
import { can, hasPermission } from '../permissions';

describe('Permissions helper functions (can / hasPermission)', () => {
  const mockPolicies: Record<string, boolean> = {
    'Product.Products.Create': true,
    'Product.Products.Update': true,
    'Product.Products.Delete': false,
    'Order.Orders.View': true,
  };

  it('returns false when grantedPolicies is undefined or null', () => {
    expect(can(undefined, 'Product.Products.Create')).toBe(false);
    expect(can(null, 'Product.Products.Create')).toBe(false);
    expect(hasPermission(undefined, 'Product.Products.Create')).toBe(false);
  });

  it('correctly evaluates single permission string', () => {
    expect(can(mockPolicies, 'Product.Products.Create')).toBe(true);
    expect(can(mockPolicies, 'Product.Products.Delete')).toBe(false);
    expect(can(mockPolicies, 'NonExistent.Policy')).toBe(false);
    expect(hasPermission(mockPolicies, 'Order.Orders.View')).toBe(true);
  });

  it('correctly evaluates multiple permissions with OR default logic (requireAll: false)', () => {
    // One true, one false -> true
    expect(
      can(mockPolicies, ['Product.Products.Create', 'Product.Products.Delete'])
    ).toBe(true);

    // Both false -> false
    expect(
      can(mockPolicies, ['Product.Products.Delete', 'NonExistent.Policy'])
    ).toBe(false);
  });

  it('correctly evaluates multiple permissions with AND logic (requireAll: true)', () => {
    // Both true -> true
    expect(
      can(mockPolicies, ['Product.Products.Create', 'Product.Products.Update'], {
        requireAll: true,
      })
    ).toBe(true);

    // One true, one false -> false
    expect(
      can(mockPolicies, ['Product.Products.Create', 'Product.Products.Delete'], {
        requireAll: true,
      })
    ).toBe(false);
  });
});
