export type SizeCode = 'PP' | 'P' | 'M' | 'G' | 'GG' | 'XGG';

export const ALLOWED_SIZES: readonly SizeCode[] = ['PP', 'P', 'M', 'G', 'GG', 'XGG'];

export interface ServerProductRecord {
  id: string;
  slug: string;
  name: string;
  colorName: string;
  unitPrice: number;
  customizationFee: number;
  shippingFee: number | null;
  sizeAvailability: Record<SizeCode, boolean>;
}

/**
 * Authoritative store catalog & pricing rules.
 * Prices, customization fees, and shipping are never trusted from the client.
 */
export const SERVER_PRODUCTS: Record<string, ServerProductRecord> = {
  'camiseta-branca': {
    id: 'camiseta-branca',
    slug: 'camiseta-branca',
    name: 'Camiseta Oversized',
    colorName: 'Branca',
    unitPrice: 219.0,
    customizationFee: 0,
    shippingFee: null,
    sizeAvailability: {
      PP: true,
      P: true,
      M: true,
      G: true,
      GG: true,
      XGG: true,
    },
  },
  'camiseta-marrom': {
    id: 'camiseta-marrom',
    slug: 'camiseta-marrom',
    name: 'Camiseta Oversized',
    colorName: 'Marrom',
    unitPrice: 219.0,
    customizationFee: 0,
    shippingFee: null,
    sizeAvailability: {
      PP: true,
      P: true,
      M: true,
      G: true,
      GG: true,
      XGG: true,
    },
  },
  'camiseta-preta': {
    id: 'camiseta-preta',
    slug: 'camiseta-preta',
    name: 'Camiseta Oversized',
    colorName: 'Preta',
    unitPrice: 219.0,
    customizationFee: 0,
    shippingFee: null,
    sizeAvailability: {
      PP: true,
      P: true,
      M: true,
      G: true,
      GG: true,
      XGG: true,
    },
  },
};

export function findServerProduct(idOrSlug: string): ServerProductRecord | null {
  if (!idOrSlug || typeof idOrSlug !== 'string') return null;
  const direct = SERVER_PRODUCTS[idOrSlug];
  if (direct) return direct;
  return (
    Object.values(SERVER_PRODUCTS).find((p) => p.slug === idOrSlug) ?? null
  );
}

export interface CalculatedOrderTotals {
  unitPrice: number;
  quantity: number;
  customizationFeePerUnit: number;
  customizationTotal: number;
  shippingFee: number | null;
  totalAmount: number;
}

export function calculateOrderTotals(
  product: ServerProductRecord,
  quantity: number,
  hasCustomization: boolean
): CalculatedOrderTotals {
  const safeQty = Math.max(1, Math.min(20, Math.floor(Number(quantity) || 1)));
  const unitPrice = product.unitPrice;
  const customizationFeePerUnit = hasCustomization ? product.customizationFee : 0;
  const customizationTotal = Number((customizationFeePerUnit * safeQty).toFixed(2));
  const shippingFee = product.shippingFee;
  const itemsTotal = unitPrice * safeQty + customizationTotal;
  const totalAmount = Number((itemsTotal + (shippingFee ?? 0)).toFixed(2));

  return {
    unitPrice,
    quantity: safeQty,
    customizationFeePerUnit,
    customizationTotal,
    shippingFee,
    totalAmount,
  };
}

export function formatCurrencyBRL(value: number): string {
  return value.toLocaleString('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  });
}
