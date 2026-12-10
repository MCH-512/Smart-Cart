import { SEED_PRIX } from '../data/catalogSeed';
import type { PriceComparisonResult, ShoppingItem } from '../types';

export interface CompareRequestParams {
  mode: 'basket' | 'product';
  query?: string;
  items: Array<{
    name: string;
    qty: number;
    unit: string;
    currentPrice: number;
    rayonCode?: string;
  }>;
  currency: string;
  forceRefresh?: boolean;
}

export async function compareTunisianPrices(
  params: CompareRequestParams
): Promise<PriceComparisonResult> {
  const res = await fetch('/api/compare-prices', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      ...params,
      knownPromos: SEED_PRIX.map((p) => ({
        produitName: p.produitName,
        storeCode: p.storeCode,
        price: p.price,
        promoPrice: p.promoPrice,
        promoLabel: p.promoLabel,
        unit: p.unit,
      })),
    }),
  });

  const data = (await res.json().catch(() => ({}))) as Partial<PriceComparisonResult> & {
    error?: string;
  };

  if (!res.ok) {
    throw new Error(
      data.error || `Erreur lors de la comparaison des prix (HTTP ${res.status})`
    );
  }

  return data as PriceComparisonResult;
}

export function buildBasketItemsForCompare(
  items: ShoppingItem[],
  includeChecked: boolean
) {
  const source = includeChecked ? items : items.filter((it) => !it.checked);
  return source.slice(0, 25).map((it) => ({
    name: it.name,
    qty: it.qty,
    unit: it.unit || 'pièce',
    currentPrice: it.price,
    rayonCode: it.rayonCode,
  }));
}
