import type { CatalogProduct } from '../types';

function normalizeText(value: string): string {
  return value
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();
}

const STOP_WORDS = new Set([
  'de',
  'du',
  'des',
  'la',
  'le',
  'les',
  'en',
  'au',
  'aux',
  'et',
  'pour',
  'sans',
  'avec',
  'pack',
  'boite',
  'sachet',
  'pot',
  'bouteille',
  'paquet',
  'bidon',
  'barquette',
  'nature',
  'frais',
  'fraiche',
  'entier',
  'verte',
  'noir',
  'noire',
  'blanc',
  'blanche',
  'pieces',
  'portions',
]);

function extractCoreTokens(nameFr: string): string[] {
  return normalizeText(nameFr)
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter(
      (tok) =>
        tok.length >= 4 &&
        !STOP_WORDS.has(tok) &&
        !/^\d+(g|kg|ml|l|p)?$/.test(tok)
    );
}

interface BrandRule {
  test: (normName: string, rayonCode: string) => boolean;
  brands: string[];
}

const BRAND_RULES: BrandRule[] = [
  {
    test: (n, r) => r === 'BEBE' && (n.includes('lait') || n.includes('infantile')),
    brands: ['Aptamil', 'Blédilait', 'Guigoz', 'NAN'],
  },
  {
    test: (n, r) => r === 'BEBE' && (n.includes('couche') || n.includes('lingette')),
    brands: ['Lilas', 'Pampers', 'Dodot', 'Molfix'],
  },
  {
    test: (n, r) => (r === 'LAITIER' || r === 'BIO') && n.includes('lait'),
    brands: ['Délice', 'Vitalait', 'Natilait', 'Candia'],
  },
  {
    test: (n) => n.includes('yaourt') || n.includes('laitiere'),
    brands: ['Délice Danone', 'Natilait', 'Vitalait', 'Yab'],
  },
  {
    test: (n) => n.includes('beurre') && !n.includes('cacahuete'),
    brands: ['Délice', 'Président', 'Elle & Vire', 'Vitalait'],
  },
  {
    test: (n) => n.includes('margarine') || n.includes('tartinable'),
    brands: ['Jadida', 'Goldina', 'Fleurial'],
  },
  {
    test: (n) => n.includes('creme fraiche'),
    brands: ['Délice', 'Président', 'Elle & Vire'],
  },
  {
    test: (n, r) => r === 'FROMAGE' || n.includes('fromage') || n.includes('ricotta'),
    brands: ["Land'Or", 'Kaiser', 'Président', 'La Vache qui rit', 'Kiri'],
  },
  {
    test: (n, r) => r === 'CHARCUTERIE' || n.includes('jambon') || n.includes('salami') || n.includes('mortadelle'),
    brands: ['Salima', 'El Mazraa', 'Chahia', 'Jardins de Carthage'],
  },
  {
    test: (n) => n.includes('concentre de tomate') || n.includes('tomates pelees'),
    brands: ['Sicam', 'Jouda', 'Cap Bon', 'Sticap'],
  },
  {
    test: (n) => n.includes('harissa'),
    brands: ['Cap Bon', 'Sicam', 'Le Phare du Cap Bon', 'Jouda'],
  },
  {
    test: (n) => n.includes("huile d'olive"),
    brands: ['Châal', 'Ruspina', 'Terra Delyssa', 'Olea'],
  },
  {
    test: (n) => n.includes('huile vegetale') || n.includes('huile de tournesol'),
    brands: ['Olina', 'Nejma', 'Safi', 'Cristal'],
  },
  {
    test: (n, r) => r === 'CONSERVES' && (n.includes('thon') || n.includes('sardine')),
    brands: ['El Manar', 'La Goulette', 'Sidi Daoud', 'Cap Bon'],
  },
  {
    test: (n, r) =>
      (r === 'PATES_RIZ' || r === 'SANS_GLUTEN') &&
      (n.includes('spaghetti') ||
        n.includes('macaroni') ||
        n.includes('penne') ||
        n.includes('couscous') ||
        n.includes('vermicelle') ||
        n.includes('pates')),
    brands: ['Randa', 'Warda', "L'Épi d'Or", 'Diari', 'Barilla'],
  },
  {
    test: (n) => n.includes('riz'),
    brands: ['Taureau Ailé', "Uncle Ben's", 'Randa', 'Diari'],
  },
  {
    test: (n) => n.includes('farine') || n.includes('semoule'),
    brands: ['Randa', "L'Épi d'Or", 'Warda', 'Spiga'],
  },
  {
    test: (n, r) => r === 'EAUX' && n.includes('gazeuse'),
    brands: ['Garci', 'Jektiss', 'Safia Gazeuse'],
  },
  {
    test: (n, r) => r === 'EAUX' && !n.includes('gazeuse'),
    brands: ['Safia', 'Sabrine', 'Marwa', 'Hayet', 'Cristaline', 'Jannet'],
  },
  {
    test: (n) => n.includes('jus'),
    brands: ['Délice', 'Oh!', 'Tropicana', 'Swings', 'Tropico'],
  },
  {
    test: (n) => n.includes('cafe'),
    brands: ['Bondin', 'Ellouze', 'Ben Yedder', 'Nescafé', 'Lavazza'],
  },
  {
    test: (n) => n.includes('the '),
    brands: ['Lipton', 'Riadh', 'Sultan', 'Twinings'],
  },
  {
    test: (n) => n.includes('confiture'),
    brands: ['Sicam', 'Jouda', 'Bonne Maman', 'Andros'],
  },
  {
    test: (n) => n.includes('chocolat a tartiner') || n.includes('nutella'),
    brands: ['Nutella', 'Chocotom', 'Maxon', 'Saïd'],
  },
  {
    test: (n) => n.includes('chocolat') && !n.includes('pain'),
    brands: ['Saïd', 'Maestro', 'Milka', 'Lindt'],
  },
  {
    test: (n, r) => r === 'BISCUITS' && (n.includes('biscuit') || n.includes('cookie')),
    brands: ['Saïda', 'Tom', 'LU', 'Maestro'],
  },
  {
    test: (n) => n.includes('chips'),
    brands: ['Doritos', 'Lay’s', 'Pringles', 'Crunchips'],
  },
  {
    test: (n) => n.includes('mayonnaise') || n.includes('ketchup') || n.includes('moutarde'),
    brands: ['Amora', 'Heinz', 'Calvé', 'Lesieur'],
  },
  {
    test: (n) => n.includes('lessive'),
    brands: ['Omo', 'Ariel', 'Nadhif', 'Dixan'],
  },
  {
    test: (n) => n.includes('adoucissant'),
    brands: ['Soupline', 'Lenor', 'Nadhif', 'Lilas'],
  },
  {
    test: (n) => n.includes('liquide vaisselle'),
    brands: ['Pril', 'Fairy', 'Lilas', 'Judy'],
  },
  {
    test: (n) => n.includes('javel') || n.includes('nettoyant'),
    brands: ['Judy', 'Lilas', 'Sanytol', 'Ajax'],
  },
  {
    test: (n) => n.includes('savon') || n.includes('gel douche'),
    brands: ['Dove', 'Nivea', 'Monsavon', 'Fa', 'Sanex'],
  },
  {
    test: (n) => n.includes('shampoing') && !n.includes('bebe'),
    brands: ["L'Oréal Elseve", 'Garnier', 'Head & Shoulders', 'Dop'],
  },
  {
    test: (n) => n.includes('dentifrice'),
    brands: ['Signal', 'Colgate', 'Sensodyne', 'Oral-B'],
  },
  {
    test: (n) =>
      n.includes('papier toilette') ||
      n.includes('mouchoir') ||
      n.includes('essuie-tout'),
    brands: ['Lilas', 'Sinda', 'Lotus', 'Ouatex'],
  },
  {
    test: (n) => n.includes('serviettes'),
    brands: ['Nana', 'Always', 'Lilas'],
  },
  {
    test: (n) => n.includes('corn flakes') || n.includes('muesli') || n.includes('cereales'),
    brands: ["Kellogg's", 'Nestlé', 'Quaker'],
  },
  {
    test: (n, r) => r === 'VOLAILLE' && !n.includes('oeuf'),
    brands: ['Chahia', 'El Mazraa', 'Poulina'],
  },
];

export interface ProductBrandOptions {
  variants: CatalogProduct[];
  brands: string[];
}

export function findProductBrandsAndVariants(
  product: CatalogProduct,
  allProduits: CatalogProduct[]
): ProductBrandOptions {
  const normName = normalizeText(product.nameFr);
  const tokens = extractCoreTokens(product.nameFr);

  // 1. Find related catalog variants (same category & overlapping core words)
  const related = allProduits.filter((candidate) => {
    if (candidate.id === product.id) return false;
    if (candidate.rayonCode !== product.rayonCode) return false;
    const candNorm = normalizeText(candidate.nameFr);
    if (tokens.some((tok) => candNorm.includes(tok))) return true;

    // Semantic groupings for Carrefour/custom catalog variants
    if (
      (normName.includes('yaourt') || normName.includes('laitiere')) &&
      (candNorm.includes('yaourt') || candNorm.includes('laitiere'))
    ) {
      return true;
    }
    if (
      (normName.includes('margarine') || normName.includes('tartinable') || normName.includes('beurre')) &&
      (candNorm.includes('margarine') || candNorm.includes('tartinable') || candNorm.includes('beurre'))
    ) {
      return true;
    }
    if (
      (normName.includes('fromage') || normName.includes('ricotta')) &&
      (candNorm.includes('fromage') || candNorm.includes('ricotta'))
    ) {
      return true;
    }
    return false;
  });

  const variants = related.length > 0 ? [product, ...related.slice(0, 5)] : [];

  // 2. Find curated Tunisian brand suggestions matching the product
  const matchedBrands = new Set<string>();
  for (const rule of BRAND_RULES) {
    if (rule.test(normName, product.rayonCode)) {
      rule.brands.forEach((b) => {
        if (!normName.includes(normalizeText(b))) {
          matchedBrands.add(b);
        }
      });
    }
  }

  return {
    variants,
    brands: Array.from(matchedBrands),
  };
}
