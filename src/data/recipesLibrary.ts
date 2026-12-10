import type { CuisineOrigin, DayKey, MealSlot, Recipe, WeekMealPlan } from '../types';

export const MEAL_SLOT_META: Record<
  MealSlot,
  { label: string; shortLabel: string; hint: string }
> = {
  petit_dejeuner: {
    label: 'Petit-déjeuner',
    shortLabel: 'Petit-déj',
    hint: 'Énergie & matinée',
  },
  dejeuner: {
    label: 'Déjeuner',
    shortLabel: 'Déjeuner',
    hint: 'Plat principal du midi',
  },
  diner: {
    label: 'Dîner',
    shortLabel: 'Dîner',
    hint: 'Repas convivial du soir',
  },
  dessert: {
    label: 'Dessert',
    shortLabel: 'Dessert',
    hint: 'Douceur & gourmandise',
  },
};

export const CUISINE_META: Record<
  CuisineOrigin,
  { label: string; regionNote: string; accentClass: string }
> = {
  tunisienne: {
    label: 'Tunisienne',
    regionNote: 'Méditerranée & terroir local',
    accentClass: 'text-rose-700 dark:text-rose-300 bg-rose-50 dark:bg-rose-950/40',
  },
  marocaine: {
    label: 'Marocaine',
    regionNote: 'Épices douces & tajines',
    accentClass: 'text-safran-700 dark:text-safran-300 bg-safran-50 dark:bg-safran-950/40',
  },
  asiatique: {
    label: 'Asiatique',
    regionNote: 'Wok, gingembre & sésame',
    accentClass: 'text-olive-700 dark:text-olive-300 bg-olive-50 dark:bg-olive-950/40',
  },
  francaise: {
    label: 'Française',
    regionNote: 'Bistro & pâtisserie maison',
    accentClass: 'text-sky-700 dark:text-sky-300 bg-sky-50 dark:bg-sky-950/40',
  },
  turque: {
    label: 'Turque',
    regionNote: 'Anatolie & four chaud',
    accentClass: 'text-orange-700 dark:text-orange-300 bg-orange-50 dark:bg-orange-950/40',
  },
};

export const WEEK_DAYS: Array<{ key: DayKey; label: string; short: string }> = [
  { key: 'lundi', label: 'Lundi', short: 'Lun' },
  { key: 'mardi', label: 'Mardi', short: 'Mar' },
  { key: 'mercredi', label: 'Mercredi', short: 'Mer' },
  { key: 'jeudi', label: 'Jeudi', short: 'Jeu' },
  { key: 'vendredi', label: 'Vendredi', short: 'Ven' },
  { key: 'samedi', label: 'Samedi', short: 'Sam' },
  { key: 'dimanche', label: 'Dimanche', short: 'Dim' },
];

export const CURATED_RECIPES: Recipe[] = [
  // ======================== TUNISIENNE ========================
  {
    id: 'cur_tn_brik',
    title: "Brik à l'Œuf, Thon & Câpres",
    subtitle: 'Feuilles de malsouka dorées et cœur coulant prêt en 15 minutes',
    mealSlot: 'diner',
    cuisine: 'tunisienne',
    prepMinutes: 8,
    cookMinutes: 7,
    isExpress: true,
    servings: 4,
    difficulty: 'Facile',
    estimatedCostTnd: 12.5,
    ingredients: [
      { name: 'Malsouka', nameDerja: 'Malsouka', qty: 1, unit: 'paquet', rayonCode: 'BOULANGERIE', estimatedPrice: 3.0 },
      { name: 'Thon en conserve', nameDerja: 'Toun', qty: 2, unit: 'boîte', rayonCode: 'CONSERVES', estimatedPrice: 4.2 },
      { name: 'Œufs (boîte 12)', nameDerja: 'Dhoura 12', qty: 1, unit: 'boîte', rayonCode: 'VOLAILLE', estimatedPrice: 5.5 },
      { name: 'Persil', nameDerja: 'Ma3dnous', qty: 1, unit: 'botte', rayonCode: 'FRUITS_LEGUMES', estimatedPrice: 0.5 },
      { name: 'Oignon', nameDerja: 'Bsel', qty: 0.5, unit: 'kg', rayonCode: 'FRUITS_LEGUMES', estimatedPrice: 0.6 },
      { name: 'Citron', nameDerja: 'Limoun', qty: 0.5, unit: 'kg', rayonCode: 'FRUITS_LEGUMES', estimatedPrice: 1.25 },
    ],
    steps: [
      'Émincez finement l’oignon et le persil frais, puis mélangez avec le thon égoutté.',
      'Garnissez chaque feuille de malsouka, creusez un puits au centre et cassez-y un œuf.',
      'Repliez en triangle et faites dorer 2 minutes par face dans une huile bien chaude.',
      'Égouttez sur essuie-tout et servez immédiatement avec des quartiers de citron.',
    ],
    culinaryTip:
      'Pour une brik ultra croustillante sans excès d’huile, saisissez-la à feu moyen-vif dans 1 cm d’huile déjà fumante et arrosez le dessus avec une cuillère.',
  },
  {
    id: 'cur_tn_couscous',
    title: 'Couscous Tunisien au Poulet & Pois Chiches',
    subtitle: 'Semoule parfumée à l’harissa, légumes fondants et sauce rouge maison',
    mealSlot: 'dejeuner',
    cuisine: 'tunisienne',
    prepMinutes: 20,
    cookMinutes: 40,
    isExpress: false,
    servings: 4,
    difficulty: 'Moyen',
    estimatedCostTnd: 24.0,
    ingredients: [
      { name: 'Couscous fin', nameDerja: 'Kosksi', qty: 1, unit: 'kg', rayonCode: 'EPICERIE', estimatedPrice: 2.2 },
      { name: 'Cuisses de poulet', nameDerja: 'Fkhoudh djej', qty: 1, unit: 'kg', rayonCode: 'VOLAILLE', estimatedPrice: 9.5 },
      { name: 'Pomme de terre', nameDerja: 'Batata', qty: 1, unit: 'kg', rayonCode: 'FRUITS_LEGUMES', estimatedPrice: 1.5 },
      { name: 'Carotte', nameDerja: 'Snariya', qty: 0.5, unit: 'kg', rayonCode: 'FRUITS_LEGUMES', estimatedPrice: 0.7 },
      { name: 'Courgette', nameDerja: '9ar3a', qty: 0.5, unit: 'kg', rayonCode: 'FRUITS_LEGUMES', estimatedPrice: 0.8 },
      { name: 'Poivron', nameDerja: 'Felfel', qty: 0.5, unit: 'kg', rayonCode: 'FRUITS_LEGUMES', estimatedPrice: 1.25 },
      { name: 'Concentré de tomate', nameDerja: 'Tmatem ma3jouna', qty: 1, unit: 'boîte', rayonCode: 'CONSERVES', estimatedPrice: 3.2 },
      { name: 'Harissa', nameDerja: 'Hrissa', qty: 1, unit: 'boîte', rayonCode: 'CONDIMENTS', estimatedPrice: 1.8 },
    ],
    steps: [
      'Faites revenir le poulet avec l’oignon, le concentré de tomate, l’harissa et les épices (tabel, curcuma).',
      'Couvrez d’eau chaude, ajoutez carottes et pois chiches et laissez mijoter 20 minutes.',
      'Ajoutez pommes de terre et courgettes puis faites cuire la semoule huilée à la vapeur en 2 passages.',
      'Arrosez la semoule de sauce chaude, décorez avec le poulet, les légumes et les poivrons frits.',
    ],
    culinaryTip:
      'Ajoutez une noisette de beurre rance (smen) ou un filet d’huile d’olive vierge à la semoule chaude avant de l’arroser : les grains resteront légers et séparés.',
  },
  {
    id: 'cur_tn_ojja',
    title: 'Ojja Express aux Merguez & Œufs',
    subtitle: 'Poêlée tunisienne relevée prête en moins de 20 minutes',
    mealSlot: 'diner',
    cuisine: 'tunisienne',
    prepMinutes: 8,
    cookMinutes: 12,
    isExpress: true,
    servings: 4,
    difficulty: 'Facile',
    estimatedCostTnd: 18.0,
    ingredients: [
      { name: 'Merguez', nameDerja: 'Merguez', qty: 0.5, unit: 'kg', rayonCode: 'BOUCHERIE', estimatedPrice: 8.0 },
      { name: 'Tomate', nameDerja: 'Tmatem', qty: 1, unit: 'kg', rayonCode: 'FRUITS_LEGUMES', estimatedPrice: 1.8 },
      { name: 'Poivron', nameDerja: 'Felfel', qty: 0.5, unit: 'kg', rayonCode: 'FRUITS_LEGUMES', estimatedPrice: 1.25 },
      { name: 'Ail', nameDerja: 'Toum', qty: 0.2, unit: 'kg', rayonCode: 'FRUITS_LEGUMES', estimatedPrice: 1.2 },
      { name: 'Œufs (boîte 12)', nameDerja: 'Dhoura 12', qty: 1, unit: 'boîte', rayonCode: 'VOLAILLE', estimatedPrice: 5.5 },
      { name: 'Pain tabouna', nameDerja: 'Khobza tabouna', qty: 2, unit: 'pièce', rayonCode: 'BOULANGERIE', estimatedPrice: 0.8 },
    ],
    steps: [
      'Saisissez les merguez coupées en tronçons dans une large poêle pendant 4 minutes.',
      'Ajoutez l’ail écrasé, les poivrons en dés et les tomates râpées avec carvi et harissa.',
      'Laissez réduire la sauce 7 minutes jusqu’à obtenir une texture onctueuse.',
      'Cassez 4 œufs dessus, couvrez 2 minutes et servez avec du pain tabouna chaud.',
    ],
    culinaryTip:
      'Râpez vos tomates fraîches plutôt que de les couper en dés : la sauce de l’ojja réduit deux fois plus vite et devient veloutée sans ajout de sucre.',
  },
  {
    id: 'cur_tn_assida_pistache',
    title: 'Crème Dessert à la Pistache & Fleur d’Oranger',
    subtitle: 'Douceur tunisienne légère aux dattes Deglet Nour',
    mealSlot: 'dessert',
    cuisine: 'tunisienne',
    prepMinutes: 10,
    cookMinutes: 10,
    isExpress: true,
    servings: 4,
    difficulty: 'Facile',
    estimatedCostTnd: 11.5,
    ingredients: [
      { name: 'Lait demi-écrémé', nameDerja: 'Halib', qty: 1, unit: 'L', rayonCode: 'LAITIER', estimatedPrice: 1.35 },
      { name: 'Sucre blanc', nameDerja: 'Sokkor', qty: 1, unit: 'kg', rayonCode: 'EPICERIE_SUCREE', estimatedPrice: 1.8 },
      { name: 'Datte Deglet Nour', nameDerja: 'Tmar', qty: 0.3, unit: 'kg', rayonCode: 'FRUITS_LEGUMES', estimatedPrice: 2.4 },
      { name: 'Crème fraîche', nameDerja: 'Crème fraîche', qty: 1, unit: 'pot', rayonCode: 'LAITIER', estimatedPrice: 3.5 },
    ],
    steps: [
      'Délayez 3 cuillères de fécule ou farine fine dans le lait froid avec le sucre.',
      'Faites épaissir à feu doux en fouettant sans arrêt 6 minutes, puis parfumez à l’eau de fleur d’oranger.',
      'Versez en verrines, laissez tiédir et garnissez de dattes Deglet Nour hachées et d’éclats de pistaches.',
    ],
    culinaryTip:
      'Ajoutez l’eau de fleur d’oranger uniquement hors du feu : ses arômes volatils restent trois fois plus intenses.',
  },
  {
    id: 'cur_tn_chakchouka_matin',
    title: 'Shakshuka Matinale Express & Mlawi Chaud',
    subtitle: 'Œufs pochés aux tomates confites, olives et pain mlawi doré',
    mealSlot: 'petit_dejeuner',
    cuisine: 'tunisienne',
    prepMinutes: 5,
    cookMinutes: 12,
    isExpress: true,
    servings: 4,
    difficulty: 'Facile',
    estimatedCostTnd: 9.8,
    ingredients: [
      { name: 'Mlawi', nameDerja: 'Mlawi', qty: 4, unit: 'pièce', rayonCode: 'BOULANGERIE', estimatedPrice: 2.0 },
      { name: 'Œufs (boîte 12)', nameDerja: 'Dhoura 12', qty: 1, unit: 'boîte', rayonCode: 'VOLAILLE', estimatedPrice: 5.5 },
      { name: 'Tomate', nameDerja: 'Tmatem', qty: 0.5, unit: 'kg', rayonCode: 'FRUITS_LEGUMES', estimatedPrice: 0.9 },
      { name: 'Fromage blanc demi-sel Kaiser 100g', nameDerja: 'Jben Kaiser', qty: 1, unit: 'pot 100g', rayonCode: 'FROMAGE', estimatedPrice: 3.59 },
    ],
    steps: [
      'Faites compoter les tomates râpées avec un filet d’huile d’olive et une pincée de cumin pendant 7 minutes.',
      'Cassez les œufs directement dans la poêle, salez, poivrez et couvrez 3 minutes.',
      'Réchauffez les mlawi à sec sur une poêle chaude et servez avec du fromage blanc frais.',
    ],
    culinaryTip:
      'Pour réchauffer le mlawi sans le dessécher, passez-le 30 secondes par face dans une poêle sèche déjà très chaude.',
  },

  // ======================== MAROCAINE ========================
  {
    id: 'cur_ma_msemen',
    title: 'Msemen Feuilletés au Miel & Fromage Frais',
    subtitle: 'Crêpes feuilletées dorées accompagnées d’un thé à la menthe fraîche',
    mealSlot: 'petit_dejeuner',
    cuisine: 'marocaine',
    prepMinutes: 15,
    cookMinutes: 15,
    isExpress: false,
    servings: 4,
    difficulty: 'Moyen',
    estimatedCostTnd: 10.5,
    ingredients: [
      { name: 'Farine', nameDerja: 'Farina', qty: 1, unit: 'kg', rayonCode: 'EPICERIE_SUCREE', estimatedPrice: 1.2 },
      { name: 'Semoule fine', nameDerja: 'Smid', qty: 1, unit: 'kg', rayonCode: 'EPICERIE_SUCREE', estimatedPrice: 1.5 },
      { name: 'Miel', nameDerja: '3sal', qty: 1, unit: 'pot', rayonCode: 'PETIT_DEJ', estimatedPrice: 6.0 },
      { name: 'Menthe', nameDerja: 'Na3na3', qty: 1, unit: 'botte', rayonCode: 'FRUITS_LEGUMES', estimatedPrice: 0.5 },
      { name: 'Beurre', nameDerja: 'Zebda', qty: 1, unit: 'plaquette', rayonCode: 'LAITIER', estimatedPrice: 3.2 },
    ],
    steps: [
      'Mélangez farine, semoule fine et une pincée de sel avec de l’eau tiède pour obtenir une pâte souple.',
      'Formez des boules, étalez finement avec du beurre fondu et pliez en portefeuille carré.',
      'Saisissez sur poêle chaude 2 minutes par face et servez tiède arrosé de miel.',
    ],
    culinaryTip:
      'Saupoudrez une fine pincée de semoule extra-fine entre les plis beurrés : cela crée des feuillets bien aériens à la cuisson.',
  },
  {
    id: 'cur_ma_tajine',
    title: 'Tajine de Poulet au Citron Confit & Olives',
    subtitle: 'Mijoté parfumé au curcuma, gingembre et coriandre fraîche',
    mealSlot: 'dejeuner',
    cuisine: 'marocaine',
    prepMinutes: 15,
    cookMinutes: 35,
    isExpress: false,
    servings: 4,
    difficulty: 'Facile',
    estimatedCostTnd: 19.5,
    ingredients: [
      { name: 'Cuisses de poulet', nameDerja: 'Fkhoudh djej', qty: 1, unit: 'kg', rayonCode: 'VOLAILLE', estimatedPrice: 9.5 },
      { name: 'Oignon', nameDerja: 'Bsel', qty: 1, unit: 'kg', rayonCode: 'FRUITS_LEGUMES', estimatedPrice: 1.2 },
      { name: 'Citron', nameDerja: 'Limoun', qty: 0.5, unit: 'kg', rayonCode: 'FRUITS_LEGUMES', estimatedPrice: 1.25 },
      { name: 'Coriandre', nameDerja: 'Kozbor', qty: 1, unit: 'botte', rayonCode: 'FRUITS_LEGUMES', estimatedPrice: 0.5 },
      { name: 'Pomme de terre', nameDerja: 'Batata', qty: 1, unit: 'kg', rayonCode: 'FRUITS_LEGUMES', estimatedPrice: 1.5 },
      { name: 'Pain tabouna', nameDerja: 'Khobza tabouna', qty: 2, unit: 'pièce', rayonCode: 'BOULANGERIE', estimatedPrice: 0.8 },
    ],
    steps: [
      'Faites dorer les cuisses de poulet avec oignons émincés, ail, curcuma et gingembre.',
      'Ajoutez un petit verre d’eau, les quartiers de citron et laissez mijoter 25 minutes à couvert.',
      'Ajoutez olives et quartiers de pommes de terre pour 12 minutes supplémentaires, puis parsemez de coriandre.',
    ],
    culinaryTip:
      'Incorporez les olives seulement dans les 10 dernières minutes après les avoir rincées à l’eau chaude pour éviter qu’elles ne salent trop la sauce.',
  },
  {
    id: 'cur_ma_harira_express',
    title: 'Soupe Harira Express aux Tomates & Coriandre',
    subtitle: 'Velouté réconfortant aux lentilles, pois chiches et citron',
    mealSlot: 'diner',
    cuisine: 'marocaine',
    prepMinutes: 10,
    cookMinutes: 20,
    isExpress: false,
    servings: 4,
    difficulty: 'Facile',
    estimatedCostTnd: 10.2,
    ingredients: [
      { name: 'Tomate', nameDerja: 'Tmatem', qty: 1, unit: 'kg', rayonCode: 'FRUITS_LEGUMES', estimatedPrice: 1.8 },
      { name: 'Céleri', nameDerja: 'Krafes', qty: 1, unit: 'botte', rayonCode: 'FRUITS_LEGUMES', estimatedPrice: 1.0 },
      { name: 'Persil', nameDerja: 'Ma3dnous', qty: 1, unit: 'botte', rayonCode: 'FRUITS_LEGUMES', estimatedPrice: 0.5 },
      { name: 'Coriandre', nameDerja: 'Kozbor', qty: 1, unit: 'botte', rayonCode: 'FRUITS_LEGUMES', estimatedPrice: 0.5 },
      { name: 'Datte Deglet Nour', nameDerja: 'Tmar', qty: 0.2, unit: 'kg', rayonCode: 'FRUITS_LEGUMES', estimatedPrice: 1.6 },
    ],
    steps: [
      'Mixez tomates, oignon, céleri et moitié des herbes puis faites revenir avec curcuma et cannelle.',
      'Ajoutez lentilles précuites, pois chiches et 1,2 L d’eau chaude.',
      'Laissez mijoter 18 minutes, liez légèrement avec 1 c. à soupe de farine diluée et servez avec dattes et citron.',
    ],
    culinaryTip:
      'Gardez la moitié de la coriandre fraîche pour la fin de cuisson hors du feu : la harira gagne immédiatement en fraîcheur aromatique.',
  },
  {
    id: 'cur_ma_salade_orange_cannelle',
    title: 'Salade d’Oranges à la Cannelle & Fleur d’Oranger',
    subtitle: 'Dessert frais marocain prêt en 8 minutes sans cuisson',
    mealSlot: 'dessert',
    cuisine: 'marocaine',
    prepMinutes: 8,
    cookMinutes: 0,
    isExpress: true,
    servings: 4,
    difficulty: 'Facile',
    estimatedCostTnd: 5.5,
    ingredients: [
      { name: 'Orange', nameDerja: 'Oranges', qty: 1.5, unit: 'kg', rayonCode: 'FRUITS_LEGUMES', estimatedPrice: 3.3 },
      { name: 'Datte Deglet Nour', nameDerja: 'Tmar', qty: 0.2, unit: 'kg', rayonCode: 'FRUITS_LEGUMES', estimatedPrice: 1.6 },
      { name: 'Menthe', nameDerja: 'Na3na3', qty: 0.5, unit: 'botte', rayonCode: 'FRUITS_LEGUMES', estimatedPrice: 0.25 },
    ],
    steps: [
      'Pelez les oranges à vif et tranchez-les en fines rondelles sur un grand plat.',
      'Parsemez de dattes émincées, d’un trait d’eau de fleur d’oranger et d’une pincée de cannelle.',
      'Laissez rafraîchir 10 minutes et décorez de feuilles de menthe.',
    ],
    culinaryTip:
      'Récupérez le jus tombé sur la planche lors de la découpe à vif et mélangez-le avec la fleur d’oranger pour arroser le plat.',
  },

  // ======================== ASIATIQUE ========================
  {
    id: 'cur_as_nouilles_poulet',
    title: 'Wok Express de Nouilles au Poulet & Légumes Croquants',
    subtitle: 'Sauté parfumé ail-gingembre prêt en 18 minutes chrono',
    mealSlot: 'dejeuner',
    cuisine: 'asiatique',
    prepMinutes: 10,
    cookMinutes: 8,
    isExpress: true,
    servings: 4,
    difficulty: 'Facile',
    estimatedCostTnd: 19.0,
    ingredients: [
      { name: 'Filet de poulet', nameDerja: 'Filet djej', qty: 0.6, unit: 'kg', rayonCode: 'VOLAILLE', estimatedPrice: 8.4 },
      { name: 'Spaghetti', nameDerja: 'M9arouna', qty: 1, unit: 'paquet', rayonCode: 'PATES_RIZ', estimatedPrice: 0.9 },
      { name: 'Carotte', nameDerja: 'Snariya', qty: 0.5, unit: 'kg', rayonCode: 'FRUITS_LEGUMES', estimatedPrice: 0.7 },
      { name: 'Poivron', nameDerja: 'Felfel', qty: 0.5, unit: 'kg', rayonCode: 'FRUITS_LEGUMES', estimatedPrice: 1.25 },
      { name: 'Brocoli', nameDerja: 'Brocoli', qty: 0.5, unit: 'kg', rayonCode: 'FRUITS_LEGUMES', estimatedPrice: 2.5 },
      { name: 'Ail', nameDerja: 'Toum', qty: 0.1, unit: 'kg', rayonCode: 'FRUITS_LEGUMES', estimatedPrice: 0.6 },
    ],
    steps: [
      'Cuisez les pâtes/nouilles al dente et taillez poulet et légumes en fines lamelles uniformes.',
      'Faites sauter le poulet à feu très vif dans un wok huilé pendant 4 minutes puis réservez.',
      'Saisissez carottes, brocoli et poivrons 3 minutes, remettez poulet, nouilles et sauce soja, faites sauter 2 minutes.',
    ],
    culinaryTip:
      'Ajoutez une demi-cuillère à café de bicarbonate dans l’eau de cuisson des spaghettis pour leur donner la texture élastique des vraies nouilles asiatiques.',
  },
  {
    id: 'cur_as_riz_cantonnais',
    title: 'Riz Cantonnais Familial Express (15 min)',
    subtitle: 'Riz sauté aux œufs brouillés, petits pois et dés de jambon de dinde',
    mealSlot: 'diner',
    cuisine: 'asiatique',
    prepMinutes: 5,
    cookMinutes: 10,
    isExpress: true,
    servings: 4,
    difficulty: 'Facile',
    estimatedCostTnd: 12.0,
    ingredients: [
      { name: 'Riz basmati', nameDerja: 'Riz', qty: 1, unit: 'kg', rayonCode: 'PATES_RIZ', estimatedPrice: 4.5 },
      { name: 'Jambon de dinde Impérial Salima 100g', nameDerja: 'Jambon Salima', qty: 2, unit: 'paquet 100g', rayonCode: 'CHARCUTERIE', estimatedPrice: 2.9 },
      { name: 'Petits pois', nameDerja: 'Jelbena', qty: 0.5, unit: 'kg', rayonCode: 'FRUITS_LEGUMES', estimatedPrice: 2.5 },
      { name: 'Œufs (boîte 12)', nameDerja: 'Dhoura 12', qty: 1, unit: 'boîte', rayonCode: 'VOLAILLE', estimatedPrice: 5.5 },
      { name: 'Oignon', nameDerja: 'Bsel', qty: 0.3, unit: 'kg', rayonCode: 'FRUITS_LEGUMES', estimatedPrice: 0.4 },
    ],
    steps: [
      'Faites une omelette baveuse rapide dans le wok et hachez-la grossièrement à la spatule.',
      'Faites sauter oignon, petits pois blanchis et dés de jambon de dinde 3 minutes.',
      'Ajoutez le riz cuit bien refroidi à feu vif pendant 4 minutes et mélangez avec l’omelette.',
    ],
    culinaryTip:
      'Utilisez toujours un reste de riz cuit refroidi de la veille (ou étalé 10 min sur une assiette) : il dore au wok sans jamais coller.',
  },
  {
    id: 'cur_as_pancakes_matcha_banane',
    title: 'Pancakes Express Banane-Avoine façon Japonaise',
    subtitle: 'Moelleux sans sucre raffiné prêts en 12 minutes',
    mealSlot: 'petit_dejeuner',
    cuisine: 'asiatique',
    prepMinutes: 5,
    cookMinutes: 7,
    isExpress: true,
    servings: 4,
    difficulty: 'Facile',
    estimatedCostTnd: 8.5,
    ingredients: [
      { name: 'Banane', nameDerja: 'Bnan', qty: 1, unit: 'kg', rayonCode: 'FRUITS_LEGUMES', estimatedPrice: 2.8 },
      { name: 'Œufs (boîte 12)', nameDerja: 'Dhoura 12', qty: 1, unit: 'boîte', rayonCode: 'VOLAILLE', estimatedPrice: 5.5 },
      { name: 'Lait demi-écrémé', nameDerja: 'Halib', qty: 1, unit: 'L', rayonCode: 'LAITIER', estimatedPrice: 1.35 },
      { name: 'Miel', nameDerja: '3sal', qty: 1, unit: 'pot', rayonCode: 'PETIT_DEJ', estimatedPrice: 6.0 },
    ],
    steps: [
      'Écrasez 2 bananes mûres avec 3 œufs, 120 g de farine et un filet de lait.',
      'Versez des petites louches dans une poêle beurrée à feu doux et couvrez 2 minutes pour un effet soufflé.',
      'Retournez 1 minute et servez avec rondelles de banane et miel.',
    ],
    culinaryTip:
      'Couvrir la poêle 90 secondes pendant la cuisson crée de la vapeur douce qui fait gonfler les pancakes comme des soufflés japonais.',
  },
  {
    id: 'cur_as_banane_lait_coco',
    title: 'Perles de Lait Doux & Banane Caramélisée au Sésame',
    subtitle: 'Dessert asiatique fondant aux parfums de vanille et sésame grillé',
    mealSlot: 'dessert',
    cuisine: 'asiatique',
    prepMinutes: 5,
    cookMinutes: 10,
    isExpress: true,
    servings: 4,
    difficulty: 'Facile',
    estimatedCostTnd: 7.2,
    ingredients: [
      { name: 'Banane', nameDerja: 'Bnan', qty: 1, unit: 'kg', rayonCode: 'FRUITS_LEGUMES', estimatedPrice: 2.8 },
      { name: 'Sucre blanc', nameDerja: 'Sokkor', qty: 0.5, unit: 'kg', rayonCode: 'EPICERIE_SUCREE', estimatedPrice: 0.9 },
      { name: 'Beurre', nameDerja: 'Zebda', qty: 1, unit: 'plaquette', rayonCode: 'LAITIER', estimatedPrice: 3.2 },
    ],
    steps: [
      'Coupez les bananes en tronçons épais et saupoudrez-les légèrement de sucre.',
      'Faites caraméliser à la poêle dans une noisette de beurre 2 minutes par face.',
      'Parsemez de graines de sésame dorées à sec et servez tiède avec un yaourt nature.',
    ],
    culinaryTip:
      'Torréfiez le sésame 60 secondes à sec avant de le parsemer : son arôme de noisette grillée transforme un dessert simple.',
  },

  // ======================== FRANÇAISE ========================
  {
    id: 'cur_fr_pain_perdu',
    title: 'Pain Perdu Doré à la Vanille & Pommes Fondantes',
    subtitle: 'Anti-gaspi gourmand prêt en 12 minutes avec du pain de mie ou baguette',
    mealSlot: 'petit_dejeuner',
    cuisine: 'francaise',
    prepMinutes: 5,
    cookMinutes: 7,
    isExpress: true,
    servings: 4,
    difficulty: 'Facile',
    estimatedCostTnd: 8.2,
    ingredients: [
      { name: 'Pain de mie nature Le Boulanger 14 pièces', nameDerja: 'Pain de mie LB', qty: 1, unit: 'sachet 14 pièces', rayonCode: 'BOULANGERIE', estimatedPrice: 2.6 },
      { name: 'Lait demi-écrémé', nameDerja: 'Halib', qty: 1, unit: 'L', rayonCode: 'LAITIER', estimatedPrice: 1.35 },
      { name: 'Œufs (boîte 12)', nameDerja: 'Dhoura 12', qty: 1, unit: 'boîte', rayonCode: 'VOLAILLE', estimatedPrice: 5.5 },
      { name: 'Pomme', nameDerja: 'Tefaha', qty: 0.5, unit: 'kg', rayonCode: 'FRUITS_LEGUMES', estimatedPrice: 1.75 },
      { name: 'Beurre', nameDerja: 'Zebda', qty: 1, unit: 'plaquette', rayonCode: 'LAITIER', estimatedPrice: 3.2 },
    ],
    steps: [
      'Battez 3 œufs avec 250 ml de lait et 2 c. à soupe de sucre.',
      'Faites dorer les pommes tranchées au beurre 4 minutes, puis réservez.',
      'Trempez rapidement chaque tranche de pain de mie et faites-la dorer 2 min par face au beurre.',
    ],
    culinaryTip:
      'Ne laissez pas tremper le pain de mie plus de 3 secondes par face : le cœur reste crémeux sans se déchirer dans la poêle.',
  },
  {
    id: 'cur_fr_escalope_champignons',
    title: 'Escalope Crème Champignons & Purée Maison',
    subtitle: 'Classique bistro onctueux apprécié de toute la famille',
    mealSlot: 'dejeuner',
    cuisine: 'francaise',
    prepMinutes: 12,
    cookMinutes: 18,
    isExpress: false,
    servings: 4,
    difficulty: 'Facile',
    estimatedCostTnd: 23.0,
    ingredients: [
      { name: 'Dinde', nameDerja: 'Dinde', qty: 0.8, unit: 'kg', rayonCode: 'VOLAILLE', estimatedPrice: 8.0 },
      { name: 'Champignon', nameDerja: 'Champignon', qty: 1, unit: 'barquette', rayonCode: 'FRUITS_LEGUMES', estimatedPrice: 4.5 },
      { name: 'Crème fraîche', nameDerja: 'Crème fraîche', qty: 1, unit: 'pot', rayonCode: 'LAITIER', estimatedPrice: 3.5 },
      { name: 'Pomme de terre', nameDerja: 'Batata', qty: 1.5, unit: 'kg', rayonCode: 'FRUITS_LEGUMES', estimatedPrice: 2.25 },
      { name: 'Beurre', nameDerja: 'Zebda', qty: 1, unit: 'plaquette', rayonCode: 'LAITIER', estimatedPrice: 3.2 },
      { name: 'Persil', nameDerja: 'Ma3dnous', qty: 1, unit: 'botte', rayonCode: 'FRUITS_LEGUMES', estimatedPrice: 0.5 },
    ],
    steps: [
      'Faites cuire les pommes de terre coupées en dés à l’eau salée 15 minutes puis écrasez avec beurre et lait chaud.',
      'Saisissez les escalopes 3 minutes par face, réservez puis faites revenir les champignons émincés.',
      'Déglacez avec la crème fraîche, remettez la viande 2 minutes et servez avec persil frais.',
    ],
    culinaryTip:
      'Saisissez les champignons à feu vif sans les saler au début : ils dorent sans rendre leur eau.',
  },
  {
    id: 'cur_fr_quiche_express',
    title: 'Quiche Express Thon, Ricotta & Épinards (sans pâte)',
    subtitle: 'Gratin léger du soir prêt à enfourner en 8 minutes',
    mealSlot: 'diner',
    cuisine: 'francaise',
    prepMinutes: 8,
    cookMinutes: 20,
    isExpress: true,
    servings: 4,
    difficulty: 'Facile',
    estimatedCostTnd: 13.5,
    ingredients: [
      { name: 'Ricotta Kaiser 150g', nameDerja: 'Ricotta Kaiser', qty: 2, unit: 'pot 150g', rayonCode: 'FROMAGE', estimatedPrice: 5.58 },
      { name: 'Thon en conserve', nameDerja: 'Toun', qty: 2, unit: 'boîte', rayonCode: 'CONSERVES', estimatedPrice: 4.2 },
      { name: 'Épinards', nameDerja: 'Spinakh', qty: 1, unit: 'botte', rayonCode: 'FRUITS_LEGUMES', estimatedPrice: 1.0 },
      { name: 'Œufs (boîte 12)', nameDerja: 'Dhoura 12', qty: 1, unit: 'boîte', rayonCode: 'VOLAILLE', estimatedPrice: 5.5 },
      { name: 'Fromage râpé Landor 600g', nameDerja: 'Landor râpé', qty: 1, unit: 'sachet 600g', rayonCode: 'FROMAGE', estimatedPrice: 10.0 },
    ],
    steps: [
      'Fouettez 4 œufs avec la ricotta, 3 c. à soupe de farine, du lait et du poivre.',
      'Incorporez les épinards tombés à la poêle et le thon émietté.',
      'Versez dans un plat beurré, couvrez de fromage râpé et enfournez 20 min à 190°C.',
    ],
    culinaryTip:
      'Pressez bien les épinards cuits dans une passoire avant de les mélanger à l’appareil pour garder une quiche ferme et bien tenue.',
  },
  {
    id: 'cur_fr_mousse_chocolat',
    title: 'Mousse au Chocolat Noir Nuage (3 ingrédients)',
    subtitle: 'Dessert français aérien en 15 minutes de préparation',
    mealSlot: 'dessert',
    cuisine: 'francaise',
    prepMinutes: 15,
    cookMinutes: 0,
    isExpress: true,
    servings: 4,
    difficulty: 'Facile',
    estimatedCostTnd: 10.5,
    ingredients: [
      { name: 'Chocolat noir', nameDerja: 'Chocolat noir', qty: 2, unit: 'tablette', rayonCode: 'CONFISERIE', estimatedPrice: 7.0 },
      { name: 'Œufs (boîte 12)', nameDerja: 'Dhoura 12', qty: 1, unit: 'boîte', rayonCode: 'VOLAILLE', estimatedPrice: 5.5 },
      { name: 'Sucre blanc', nameDerja: 'Sokkor', qty: 0.5, unit: 'kg', rayonCode: 'EPICERIE_SUCREE', estimatedPrice: 0.9 },
    ],
    steps: [
      'Faites fondre le chocolat noir au bain-marie avec 2 c. à soupe d’eau chaude puis tiédissez.',
      'Incorporez 4 jaunes d’œufs au chocolat tiède.',
      'Montez les blancs en neige ferme avec 1 pincée de sel et 1 c. à soupe de sucre, puis incorporez délicatement à la maryse.',
    ],
    culinaryTip:
      'Laissez tiédir le chocolat fondu avant d’y mêler les jaunes et utilisez des blancs à température ambiante : la mousse prend deux fois plus de volume.',
  },

  // ======================== TURQUE ========================
  {
    id: 'cur_tr_menemen',
    title: 'Menemen Turc Express & Pain Chaud',
    subtitle: 'Brouillade crémeuse tomates, poivrons doux et fromage frais',
    mealSlot: 'petit_dejeuner',
    cuisine: 'turque',
    prepMinutes: 5,
    cookMinutes: 10,
    isExpress: true,
    servings: 4,
    difficulty: 'Facile',
    estimatedCostTnd: 9.5,
    ingredients: [
      { name: 'Tomate', nameDerja: 'Tmatem', qty: 0.8, unit: 'kg', rayonCode: 'FRUITS_LEGUMES', estimatedPrice: 1.44 },
      { name: 'Poivron', nameDerja: 'Felfel', qty: 0.5, unit: 'kg', rayonCode: 'FRUITS_LEGUMES', estimatedPrice: 1.25 },
      { name: 'Œufs (boîte 12)', nameDerja: 'Dhoura 12', qty: 1, unit: 'boîte', rayonCode: 'VOLAILLE', estimatedPrice: 5.5 },
      { name: 'Fromage blanc demi-sel Kaiser 100g', nameDerja: 'Jben Kaiser', qty: 1, unit: 'pot 100g', rayonCode: 'FROMAGE', estimatedPrice: 3.59 },
      { name: 'Baguette', nameDerja: 'Baguette', qty: 2, unit: 'pièce', rayonCode: 'BOULANGERIE', estimatedPrice: 1.0 },
    ],
    steps: [
      'Faites suer les poivrons en dés dans l’huile d’olive et une noix de beurre 4 minutes.',
      'Ajoutez les tomates pelées en dés, paprika doux et origan, et laissez compoter 4 minutes.',
      'Versez les œufs légèrement battus, remuez doucement 2 minutes pour garder une texture baveuse et parsemez de fromage blanc.',
    ],
    culinaryTip:
      'Retirez la poêle du feu alors que les œufs sont encore légèrement crémeux : la chaleur résiduelle termine la cuisson sans les assécher.',
  },
  {
    id: 'cur_tr_kofta_pilaf',
    title: 'Koftas Grillées Turques, Riz Pilaf & Sauce Yaourt-Menthe',
    subtitle: 'Boulettes parfumées au cumin servies avec riz beurré et yaourt frais',
    mealSlot: 'dejeuner',
    cuisine: 'turque',
    prepMinutes: 15,
    cookMinutes: 18,
    isExpress: false,
    servings: 4,
    difficulty: 'Facile',
    estimatedCostTnd: 22.0,
    ingredients: [
      { name: 'Viande hachée', nameDerja: 'Khyouta', qty: 0.6, unit: 'kg', rayonCode: 'BOUCHERIE', estimatedPrice: 10.8 },
      { name: 'Riz basmati', nameDerja: 'Riz', qty: 0.5, unit: 'kg', rayonCode: 'PATES_RIZ', estimatedPrice: 2.25 },
      { name: 'Yaourt nature', nameDerja: 'Yaourt naturel', qty: 2, unit: 'pot', rayonCode: 'LAITIER', estimatedPrice: 1.1 },
      { name: 'Concombre', nameDerja: 'Khyar', qty: 0.5, unit: 'kg', rayonCode: 'FRUITS_LEGUMES', estimatedPrice: 0.75 },
      { name: 'Menthe', nameDerja: 'Na3na3', qty: 1, unit: 'botte', rayonCode: 'FRUITS_LEGUMES', estimatedPrice: 0.5 },
      { name: 'Oignon', nameDerja: 'Bsel', qty: 0.5, unit: 'kg', rayonCode: 'FRUITS_LEGUMES', estimatedPrice: 0.6 },
    ],
    steps: [
      'Malaxez la viande hachée avec oignon râpé, persil, cumin et paprika, puis façonnez des galettes ovales.',
      'Grillez les koftas 3 à 4 minutes par face pendant que le riz cuit au beurre.',
      'Mélangez yaourt nature, concombre râpé, ail et menthe ciselée pour accompagner.',
    ],
    culinaryTip:
      'Râpez l’oignon puis pressez son excès d’eau avant de l’incorporer à la viande : les koftas restent tendres et ne se fissurent jamais sur le gril.',
  },
  {
    id: 'cur_tr_pide_express',
    title: 'Pide Express sur Pâte Pizza (Viande & Fromage)',
    subtitle: 'Barques turques croustillantes prêtes en 20 minutes',
    mealSlot: 'diner',
    cuisine: 'turque',
    prepMinutes: 8,
    cookMinutes: 12,
    isExpress: true,
    servings: 4,
    difficulty: 'Facile',
    estimatedCostTnd: 16.5,
    ingredients: [
      { name: 'Pâte à pizza Libanaise Factory 4 pièces', nameDerja: 'Pâte pizza LF', qty: 1, unit: 'sachet 4 pièces', rayonCode: 'SURGELES', estimatedPrice: 2.0 },
      { name: 'Viande hachée', nameDerja: 'Khyouta', qty: 0.4, unit: 'kg', rayonCode: 'BOUCHERIE', estimatedPrice: 7.2 },
      { name: 'Tomate', nameDerja: 'Tmatem', qty: 0.5, unit: 'kg', rayonCode: 'FRUITS_LEGUMES', estimatedPrice: 0.9 },
      { name: 'Poivron', nameDerja: 'Felfel', qty: 0.3, unit: 'kg', rayonCode: 'FRUITS_LEGUMES', estimatedPrice: 0.75 },
      { name: 'Fromage râpé Landor 600g', nameDerja: 'Landor râpé', qty: 1, unit: 'sachet 600g', rayonCode: 'FROMAGE', estimatedPrice: 10.0 },
    ],
    steps: [
      'Étalez chaque pâte en ovale et pincez les extrémités en forme de barque turque.',
      'Garnissez de viande hachée mélangée à la tomate râpée, poivron et paprika, puis ajoutez le fromage.',
      'Enfournez 12 minutes à 220°C et badigeonnez les bords de beurre fondu à la sortie.',
    ],
    culinaryTip:
      'Badigeonnez les croûtes chaudes d’un peu de beurre fondu dès la sortie du four pour obtenir le brillant moelleux des boulangeries d’Istanbul.',
  },
  {
    id: 'cur_tr_sutlac',
    title: 'Sütlaç Turc (Riz au Lait Vanillé & Cannelle)',
    subtitle: 'Crème lactée onctueuse parfumée à la vanille et cannelle douce',
    mealSlot: 'dessert',
    cuisine: 'turque',
    prepMinutes: 5,
    cookMinutes: 20,
    isExpress: false,
    servings: 4,
    difficulty: 'Facile',
    estimatedCostTnd: 6.2,
    ingredients: [
      { name: 'Lait demi-écrémé', nameDerja: 'Halib', qty: 1, unit: 'L', rayonCode: 'LAITIER', estimatedPrice: 1.35 },
      { name: 'Riz basmati', nameDerja: 'Riz', qty: 0.2, unit: 'kg', rayonCode: 'PATES_RIZ', estimatedPrice: 0.9 },
      { name: 'Sucre blanc', nameDerja: 'Sokkor', qty: 0.2, unit: 'kg', rayonCode: 'EPICERIE_SUCREE', estimatedPrice: 0.4 },
    ],
    steps: [
      'Faites cuire 100 g de riz dans 250 ml d’eau 8 minutes jusqu’à absorption.',
      'Versez le lait chaud et laissez frémir 12 minutes en remuant jusqu’à consistance crémeuse.',
      'Sucrez, répartissez en ramequins et saupoudrez de cannelle.',
    ],
    culinaryTip:
      'Ne rincez pas le riz avant cuisson pour le sütlaç : son amidon naturel lie le lait en une crème veloutée sans ajout d’œuf.',
  },
];

export interface PresetDayMenu {
  id: string;
  title: string;
  subtitle: string;
  targetDay: DayKey;
  meals: Record<MealSlot, Recipe>;
}

const byId = (id: string): Recipe =>
  CURATED_RECIPES.find((r) => r.id === id) || CURATED_RECIPES[0];

export const PRESET_MENUS: PresetDayMenu[] = [
  {
    id: 'menu_tunisien_jour',
    title: 'Journée Tunisienne Authentique',
    subtitle: 'Shakshuka mlawi · Couscous poulet · Brik au thon · Crème pistache',
    targetDay: 'dimanche',
    meals: {
      petit_dejeuner: byId('cur_tn_chakchouka_matin'),
      dejeuner: byId('cur_tn_couscous'),
      diner: byId('cur_tn_brik'),
      dessert: byId('cur_tn_assida_pistache'),
    },
  },
  {
    id: 'menu_express_20',
    title: 'Journée Express (≤ 20 min par repas)',
    subtitle: 'Pain perdu express · Wok nouilles poulet · Riz cantonnais · Mousse chocolat',
    targetDay: 'mardi',
    meals: {
      petit_dejeuner: byId('cur_fr_pain_perdu'),
      dejeuner: byId('cur_as_nouilles_poulet'),
      diner: byId('cur_as_riz_cantonnais'),
      dessert: byId('cur_fr_mousse_chocolat'),
    },
  },
  {
    id: 'menu_maghreb_turquie',
    title: 'Escapade Maghreb & Turquie',
    subtitle: 'Menemen turc · Tajine citron confit · Pide maison · Salade d’oranges',
    targetDay: 'vendredi',
    meals: {
      petit_dejeuner: byId('cur_tr_menemen'),
      dejeuner: byId('cur_ma_tajine'),
      diner: byId('cur_tr_pide_express'),
      dessert: byId('cur_ma_salade_orange_cannelle'),
    },
  },
  {
    id: 'menu_bistro_orient',
    title: 'Saveurs Franco-Orientales Famille',
    subtitle: 'Msemen miel · Escalope crème · Quiche épinards · Sütlaç turc',
    targetDay: 'samedi',
    meals: {
      petit_dejeuner: byId('cur_ma_msemen'),
      dejeuner: byId('cur_fr_escalope_champignons'),
      diner: byId('cur_fr_quiche_express'),
      dessert: byId('cur_tr_sutlac'),
    },
  },
];

export function createEmptyWeekPlan(): WeekMealPlan {
  return {
    lundi: {},
    mardi: {},
    mercredi: {},
    jeudi: {},
    vendredi: {},
    samedi: {},
    dimanche: {},
  };
}
