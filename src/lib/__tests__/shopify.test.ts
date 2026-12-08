import { describe, expect, it } from 'vitest';
import {
  DEMO_SHOPIFY_DOMAIN,
  DEMO_SHOPIFY_PRODUCTS,
  isValidShopifyDomain,
  normalizeShopifyDomain,
} from '../server/shopify';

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

  it('provides valid demo sandbox store domain and sample apparel products', () => {
    expect(isValidShopifyDomain(DEMO_SHOPIFY_DOMAIN)).toBe(true);
    expect(DEMO_SHOPIFY_PRODUCTS.length).toBeGreaterThanOrEqual(4);
    for (const p of DEMO_SHOPIFY_PRODUCTS) {
      expect(p.title.length).toBeGreaterThan(0);
      expect(p.imageUrl).toBeTruthy();
    }
  });
});
