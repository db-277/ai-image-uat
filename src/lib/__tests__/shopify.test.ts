import { describe, expect, it } from 'vitest';
import { isValidShopifyDomain, normalizeShopifyDomain } from '../server/shopify';

describe('Shopify Store Connector Domain Validation', () => {
  it('normalizes protocol, trailing slashes, and case', () => {
    expect(normalizeShopifyDomain('https://My-Brand.myshopify.com/admin')).toBe(
      'my-brand.myshopify.com'
    );
    expect(normalizeShopifyDomain('  atelier-demo.myshopify.com/  ')).toBe(
      'atelier-demo.myshopify.com'
    );
  });

  it('accepts valid *.myshopify.com domains and rejects arbitrary hosts (SSRF guard)', () => {
    expect(isValidShopifyDomain('my-brand.myshopify.com')).toBe(true);
    expect(isValidShopifyDomain('brand123.myshopify.com')).toBe(true);
    expect(isValidShopifyDomain('evil.com')).toBe(false);
    expect(isValidShopifyDomain('127.0.0.1')).toBe(false);
    expect(isValidShopifyDomain('myshopify.com.evil.com')).toBe(false);
    expect(isValidShopifyDomain('-bad.myshopify.com')).toBe(false);
  });
});
