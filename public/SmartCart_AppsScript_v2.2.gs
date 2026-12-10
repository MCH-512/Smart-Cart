/**
 * =====================================================================
 * SmartCart AI - Backend Google Apps Script (v2.2 - Olivier & Safran + Planning)
 * =====================================================================
 * FEUILLES AUTO-CRÉÉES :
 *   - Courses          liste courante
 *   - Rayons           ~33 rayons (FR + derja + arabe)
 *   - Produits         ~260 produits (FR + derja + arabe)
 *   - Magasins         Carrefour / Carrefour Market / Express / Monoprix / MG / Aziza / ...
 *   - Prix_Magasins    prix par magasin + promos catalogues
 *   - Historique       audit
 *   - Planning         planning familial hebdomadaire (multi-appareils)
 *   - Config           token + options
 *
 * API : GET ?action=...   POST {action:...}
 * CORS : compatible fetch() depuis frontend Google AI Studio.
 * Pour les POST, utiliser Content-Type: text/plain;charset=utf-8
 * (Apps Script ne supporte pas OPTIONS/preflight).
 * =====================================================================
 */

var VERSION = "2.2";

// ============================ CONSTANTES ============================

var SH = {
  COURSES:       "Courses",
  RAYONS:        "Rayons",
  PRODUITS:      "Produits",
  MAGASINS:      "Magasins",
  PRIX_MAGASINS: "Prix_Magasins",
  PLANNING:      "Planning",
  HISTORIQUE:    "Historique",
  CONFIG:        "Config"
};

var H = {
  COURSES: [
    "id","name","name_derja","qty","unit","price",
    "rayon_code","store_code","checked","note",
    "added_by","added_at","checked_at","updated_at"
  ],
  RAYONS: [
    "code","name_fr","name_derja","emoji","order","color",
    "keywords","description_fr"
  ],
  PRODUITS: [
    "id","name_fr","name_derja","rayon_code","unit","avg_price",
    "keywords","popular"
  ],
  MAGASINS: [
    "code","name","type","city","address","rayons_order","active"
  ],
  PRIX_MAGASINS: [
    "id","produit_id","store_code","price","promo_price",
    "promo_label","unit","catalog_name","catalog_date","active"
  ],
  PLANNING:   ["day","meal_slot","recipe_title","cuisine","servings","ingredients_summary","updated_by","updated_at"],
  HISTORIQUE: ["id","date","action","payload","user"],
  CONFIG:     ["key","value","description"]
};

// ============================ MENU ============================

function onOpen() {
  SpreadsheetApp.getUi()
    .createMenu("🛒 SmartCart AI")
    .addItem("⚙️ Initialiser / Réparer le classeur", "setup")
    .addItem("📊 Statistiques", "showStats_")
    .addItem("🔑 Afficher le token API", "showToken_")
    .addItem("📥 Afficher le catalogue prix", "showCataloguePrix_")
    .addItem("📅 Planning de la semaine", "showPlanning_")
    .addSeparator()
    .addItem("♻️ Réinitialiser le catalogue", "resetCatalog_")
    .addToUi();
}

// ============================ SETUP ============================

function setup() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  if (!ss) throw new Error("Ouvrez ce script depuis un Google Sheet.");

  ensureSheet_(ss, SH.COURSES,       H.COURSES,       [],             "COURSES");
  ensureSheet_(ss, SH.RAYONS,        H.RAYONS,        SEED_RAYONS,    "CATALOG");
  ensureSheet_(ss, SH.PRODUITS,      H.PRODUITS,      seedProduits_(),"CATALOG");
  ensureSheet_(ss, SH.MAGASINS,      H.MAGASINS,      SEED_MAGASINS,  "CATALOG");
  ensureSheet_(ss, SH.PRIX_MAGASINS, H.PRIX_MAGASINS, seedPrix_(),    "CATALOG");
  ensureSheet_(ss, SH.PLANNING,      H.PLANNING,      [],             "PLANNING");
  ensureSheet_(ss, SH.HISTORIQUE,    H.HISTORIQUE,    [],             "LOG");
  ensureSheet_(ss, SH.CONFIG,        H.CONFIG,        seedConfig_(),  "CONFIG");

  if (!getConfig_("API_TOKEN")) {
    setConfig_("API_TOKEN", Utilities.getUuid(), "Token partagé (le mettre côté frontend)");
  }

  var token = getConfig_("API_TOKEN");
  Logger.log("✅ Setup v" + VERSION + " terminé. Token API : " + token);
  try {
    SpreadsheetApp.getUi().alert(
      "✅ SmartCart AI v" + VERSION + " initialisé.\n\n" +
      "Token API (à copier dans le frontend) :\n\n" + token
    );
  } catch (e) {}
}

/**
 * Crée/répare une feuille.
 * mode : "COURSES" | "CATALOG" | "LOG" | "CONFIG"
 *   - COURSES : sauvegarde les données si le schéma change
 *   - CATALOG : recrée (perte des ajouts manuels au catalogue, attendu)
 *   - LOG     : conserve
 *   - CONFIG  : conserve
 */
function ensureSheet_(ss, name, headers, rows, mode) {
  var sheet = ss.getSheetByName(name);
  var isNew = !sheet;
  if (isNew) sheet = ss.insertSheet(name);

  var current = sheet.getLastRow() > 0
    ? sheet.getRange(1, 1, 1, headers.length).getValues()[0].map(String)
    : [];
  var needHeaders = current.length !== headers.length
                 || current.join("|") !== headers.join("|");

  if (needHeaders && !isNew && sheet.getLastRow() > 1 && mode === "COURSES") {
    // Sauvegarde des données existantes avant reset du schéma
    var backupName = name + "_backup_" + Utilities.formatDate(new Date(), "GMT", "yyyyMMdd_HHmmss");
    var copy = sheet.copyTo(ss);
    copy.setName(backupName);
    Logger.log("⚠️ Sauvegarde des anciennes courses dans : " + backupName);
  }

  if (needHeaders) {
    if (mode === "CATALOG" || mode === "LOG" || mode === "PLANNING" || isNew) sheet.clear();
    else if (mode === "COURSES") sheet.clear();
    else if (mode === "CONFIG") sheet.clear();
    sheet.getRange(1, 1, 1, headers.length).setValues([headers]);
    sheet.setFrozenRows(1);
    sheet.getRange(1, 1, 1, headers.length)
      .setFontWeight("bold").setBackground("#4A6728").setFontColor("#ffffff");
  }

  if (rows && rows.length > 0 && sheet.getLastRow() <= 1) {
    var values = rows.map(function (r) {
      var out = [];
      for (var i = 0; i < headers.length; i++) out.push(r[i] !== undefined ? r[i] : "");
      return out;
    });
    sheet.getRange(2, 1, values.length, headers.length).setValues(values);
  }

  try { for (var c = 1; c <= headers.length; c++) sheet.autoResizeColumn(c); } catch (e) {}
  return sheet;
}

function seedConfig_() {
  return [
    ["API_TOKEN",       Utilities.getUuid(), "Token partagé entre frontend et backend"],
    ["REQUIRE_TOKEN",   "false",             "'true' pour exiger le token"],
    ["APP_NAME",        "SmartCart AI",      "Nom de l'application"],
    ["CURRENCY",        "TND",               "Devise"],
    ["DEFAULT_STORE",   "CARREFOUR_MARKET",  "Magasin par défaut"],
    ["FAMILY_NAME",     "Ma Famille",        "Nom du foyer (affiché dans l'app)"]
  ];
}

function seedProduits_() {
  var all = SEED_PRODUITS.concat(SEED_PRODUITS_CATALOG);
  return all.map(function (p, i) {
    return [i + 1, p[0], p[1], p[2], p[3], p[4], p[5] || "", false];
  });
}

/**
 * Remplit Prix_Magasins à partir des SEED_PRIX.
 * Doit être appelé APRÈS que PRODUITS existe (ordre dans setup()).
 */
function seedPrix_() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName(SH.PRODUITS);
  if (!sheet || sheet.getLastRow() <= 1) return [];
  var rows = sheet.getRange(2, 1, sheet.getLastRow() - 1, H.PRODUITS.length).getValues();
  var map = {};
  rows.forEach(function (r) {
    var key = String(r[1]).toLowerCase().trim();
    if (key && !map[key]) map[key] = r[0];
  });

  return SEED_PRIX.map(function (p, i) {
    var key = String(p[0]).toLowerCase().trim();
    var produitId = map[key] || 0;
    return [i + 1, produitId, p[1], p[2], p[3] || "",
            p[4] || "", p[5] || "", p[6] || "", p[7] || "", true];
  }).filter(function (r) { return r[1] > 0; });
}

// ============================ SEED : RAYONS (33) ============================

var SEED_RAYONS = [
  ["FRUITS_LEGUMES","Fruits et Légumes","Khodhra w Fawakih","🥬",1,"#22c55e","الخضرة الفواكه خضروات فواكه","Fruits et légumes frais"],
  ["BOULANGERIE","Boulangerie","Khobz","🥖",2,"#f59e0b","الخبز المخبوزات","Pain, baguettes, viennoiseries"],
  ["PATISSERIE","Pâtisserie","Hlou","🧁",3,"#ec4899","الحلويات المقروض","Gâteaux, makroudh, baklawa"],
  ["BOUCHERIE","Boucherie","Lahm","🥩",4,"#dc2626","اللحم اللحوم","Bœuf, agneau, viande hachée"],
  ["VOLAILLE","Volaille","Djej","🍗",5,"#f97316","الدجاج الدواجن","Poulet, dinde, œufs"],
  ["POISSON","Poissonnerie","Hout","🐟",6,"#0ea5e9","الحوت الأسماك","Poissons frais et fruits de mer"],
  ["CHARCUTERIE","Charcuterie","Charcuterie","🥓",7,"#ef4444","الشاركوتري","Jambon, salami, mortadelle"],
  ["LAITIER","Crèmerie","Halib w Yaourt","🥛",8,"#e0f2fe","الحليب الياغورت","Lait, yaourts, beurre, crème"],
  ["FROMAGE","Fromagerie","Jben","🧀",9,"#fde68a","الجبن الأجبان","Fromages locaux et importés"],
  ["FRAIS_EMBALLES","Frais emballés","Frich","🥗",10,"#84cc16","طازج","Salades, houmous, pâtes fraîches"],
  ["EPICERIE","Épicerie salée","Mouna Malka","🥫",11,"#a16207","المؤونة المالحة","Conserves, pâtes, riz, huiles"],
  ["CONDIMENTS","Condiments et Sauces","Tabel w Sos","🧂",12,"#c2410c","التوابل الصلصة","Harissa, ketchup, mayonnaise, sauces"],
  ["EPICES","Épices","Bharat","🌶️",13,"#b91c1c","البهارات التوابل","Cumin, curcuma, ras el hanout"],
  ["CONSERVES","Conserves","M3allebat","🥫",14,"#78716c","المعلبات","Thon, sardines, tomates pelées"],
  ["PATES_RIZ","Pâtes et Riz","M9arouna w Riz","🍝",15,"#fbbf24","المقرونة الرز","Spaghetti, macaroni, riz"],
  ["EPICERIE_SUCREE","Épicerie sucrée","Sokkor w Helou","🍬",16,"#d946ef","السكر الحلو","Sucre, farine, semoule"],
  ["PETIT_DEJ","Petit-déjeuner","Ftour Sbah","🥣",17,"#f59e0b","الفطور","Céréales, confiture, miel"],
  ["CAFE_THE","Café et Thé","9ahwa w Tey","☕",18,"#78350f","القهوة التاي","Café, thé, infusions"],
  ["BOISSONS","Boissons","Machroub","🥤",19,"#0284c7","المشروبات","Sodas, jus, sirops, énergisants"],
  ["EAUX","Eaux minérales","Miya","💧",20,"#0ea5e9","الما الماء","Eaux plates et gazeuses"],
  ["SURGELES","Surgelés","Mjammed","🧊",21,"#38bdf8","المجمدات","Légumes, frites, pizzas, glaces"],
  ["BISCUITS","Biscuits et Snacks","Biskwi w Chips","🍪",22,"#eab308","البسكويت الشيبس","Biscuits, chips, cacahuètes"],
  ["CONFISERIE","Confiserie","Chocola w Bonbon","🍫",23,"#7c2d12","الشوكولا البونبون","Chocolat, bonbons, halwa chamia"],
  ["HYGIENE","Hygiène","Ndhafa","🧼",24,"#0d9488","النظافة الشخصية","Savon, shampoing, dentifrice"],
  ["COSMETIQUES","Cosmétiques","Cosmetika","💄",25,"#db2777","التجميل","Crèmes, parfums, maquillage"],
  ["ENTRETIEN","Entretien maison","Tandhif Dar","🧹",26,"#0891b2","منتجات التنظيف","Lessive, javel, éponges, sacs"],
  ["BEBE","Bébé","Bebe","🍼",27,"#f472b6","البيبي الأطفال","Couches, lait infantile, lingettes"],
  ["ANIMALERIE","Animalerie","Hayawanet","🐾",28,"#a3a3a3","الحيوانات","Croquettes, litière, pâtée"],
  ["PAPETERIE","Papeterie","Qartasiya","✏️",29,"#6366f1","المكتبية القرطاسية","Cahiers, stylos, feuilles"],
  ["BAZAR","Bazar et Maison","Bazar w Dar","🏠",30,"#64748b","الأدوات المنزلية","Ustensiles, ampoules, piles"],
  ["PARAPHARMACIE","Parapharmacie","Farmacia","💊",31,"#10b981","الصيدلية","Paracétamol, pansements, vitamines"],
  ["BIO","Produits Bio","Biyou","🌿",32,"#84cc16","بيو البيولوجي","Produits biologiques"],
  ["SANS_GLUTEN","Sans gluten","Bla Gluten","🌾",33,"#f59e0b","بلا غلوتن","Produits sans gluten"]
];

// ============================ SEED : PRODUITS GÉNÉRIQUES ============================
// Format : [name_fr, name_derja, rayon_code, unit, avg_price, keywords]

var SEED_PRODUITS = [
  // FRUITS_LEGUMES
  ["Pomme","Tefaha","FRUITS_LEGUMES","kg",3.5,"التفاحة tefah teffeh"],
  ["Banane","Bnan","FRUITS_LEGUMES","kg",2.8,"البنان الموز"],
  ["Orange","Oranges","FRUITS_LEGUMES","kg",2.2,"البرتقال"],
  ["Citron","Limoun","FRUITS_LEGUMES","kg",2.5,"الليمون"],
  ["Fraise","Fraise","FRUITS_LEGUMES","kg",6.0,"الفراولة فرايز"],
  ["Raisin","3neb","FRUITS_LEGUMES","kg",4.5,"العنب"],
  ["Pastèque","Della3","FRUITS_LEGUMES","kg",1.5,"الدلاع"],
  ["Melon","Battikh","FRUITS_LEGUMES","kg",2.0,"البطيخ الأصفر"],
  ["Pêche","Khokh","FRUITS_LEGUMES","kg",4.0,"الخوخ"],
  ["Abricot","Mochmoch","FRUITS_LEGUMES","kg",5.0,"المشمش"],
  ["Poire","Njass","FRUITS_LEGUMES","kg",4.5,"الإجاص"],
  ["Kiwi","Kiwi","FRUITS_LEGUMES","kg",7.0,"الكيوي"],
  ["Grenade","Rman","FRUITS_LEGUMES","kg",3.5,"الرمان"],
  ["Figue","Karmous","FRUITS_LEGUMES","kg",6.0,"التين"],
  ["Datte","Tmar","FRUITS_LEGUMES","kg",8.0,"التمر"],
  ["Tomate","Tmatem","FRUITS_LEGUMES","kg",1.8,"الطماطم"],
  ["Pomme de terre","Batata","FRUITS_LEGUMES","kg",1.5,"البطاطا"],
  ["Oignon","Bsel","FRUITS_LEGUMES","kg",1.2,"البصل"],
  ["Ail","Toum","FRUITS_LEGUMES","kg",6.0,"الثوم"],
  ["Carotte","Snariya","FRUITS_LEGUMES","kg",1.4,"السنارية الجزر"],
  ["Courgette","9ar3a","FRUITS_LEGUMES","kg",1.6,"القرعة"],
  ["Aubergine","Bedenjel","FRUITS_LEGUMES","kg",1.8,"الباذنجان"],
  ["Poivron","Felfel","FRUITS_LEGUMES","kg",2.5,"الفلفل"],
  ["Piment","Felfel Harr","FRUITS_LEGUMES","kg",3.0,"الفلفل الحار"],
  ["Concombre","Khyar","FRUITS_LEGUMES","kg",1.5,"الخيار"],
  ["Salade verte","Slata","FRUITS_LEGUMES","pièce",1.0,"الخس"],
  ["Persil","Ma3dnous","FRUITS_LEGUMES","botte",0.5,"المعدنوس"],
  ["Coriandre","Kozbor","FRUITS_LEGUMES","botte",0.5,"الكزبرة"],
  ["Menthe","Na3na3","FRUITS_LEGUMES","botte",0.5,"النعناع"],
  ["Épinards","Spinakh","FRUITS_LEGUMES","botte",1.0,"السبانخ"],
  ["Chou","Kronb","FRUITS_LEGUMES","kg",1.5,"الكرنب"],
  ["Navet","Left","FRUITS_LEGUMES","kg",1.2,"اللفت"],
  ["Betterave","Barbe","FRUITS_LEGUMES","kg",2.0,"الشمندر"],
  ["Céleri","Krafes","FRUITS_LEGUMES","botte",1.0,"الكرفس"],
  ["Champignon","Champignon","FRUITS_LEGUMES","barquette",4.5,"المشروم"],
  ["Avocat","Avocat","FRUITS_LEGUMES","kg",9.0,"الأفوكادو"],
  ["Brocoli","Brocoli","FRUITS_LEGUMES","kg",5.0,"البروكلي"],
  ["Artichaut","9anariya","FRUITS_LEGUMES","kg",4.0,"الخرشوف"],
  ["Fève","Foul","FRUITS_LEGUMES","kg",2.5,"الفول"],
  ["Petits pois","Jelbena","FRUITS_LEGUMES","kg",5.0,"الجلبانة"],

  // BOULANGERIE
  ["Pain tabouna","Khobza tabouna","BOULANGERIE","pièce",0.4,"الخبزة"],
  ["Baguette","Baguette","BOULANGERIE","pièce",0.5,"الخبز الفرنسي"],
  ["Pain de mie nature","Pain de mie","BOULANGERIE","paquet",2.0,"خبز الساندويتش"],
  ["Pain complet","Khobza kamla","BOULANGERIE","pièce",0.8,"خبز كامل"],
  ["Croissant","Croissant","BOULANGERIE","pièce",0.8,"الكرواسون"],
  ["Pain au chocolat","Pain chocolat","BOULANGERIE","pièce",1.0,"بان شوكولا"],
  ["Mlawi","Mlawi","BOULANGERIE","pièce",0.5,"الملاوي"],
  ["Malsouka","Malsouka","BOULANGERIE","paquet",3.0,"الملسوقة"],

  // PATISSERIE
  ["Baklawa","B9elwa","PATISSERIE","kg",25,"البقلاوة"],
  ["Makroudh","Ma9roudh","PATISSERIE","kg",12,"المقروض"],
  ["Kaak warka","Ka3k Warka","PATISSERIE","kg",30,"كعك ورقة"],
  ["Bambalouni","Bambalouni","PATISSERIE","pièce",1.5,"البمبلوني"],

  // BOUCHERIE
  ["Viande hachée","Khyouta","BOUCHERIE","kg",18,"اللحم المفروم"],
  ["Steak de bœuf","Biftek","BOUCHERIE","kg",25,"البفتيك"],
  ["Viande d'agneau","Lahm 3loush","BOUCHERIE","kg",28,"لحم العلوش"],
  ["Escalope de veau","Escalope","BOUCHERIE","kg",26,"الإسكالوب"],
  ["Côtelettes d'agneau","Côtelette","BOUCHERIE","kg",30,"الريش"],
  ["Foie","Kabda","BOUCHERIE","kg",15,"الكبدة"],
  ["Merguez","Merguez","BOUCHERIE","kg",16,"المرقاز"],

  // VOLAILLE
  ["Poulet entier","Djej","VOLAILLE","kg",8.5,"الدجاج"],
  ["Cuisses de poulet","Fkhoudh djej","VOLAILLE","kg",9.5,"أفخاذ الدجاج"],
  ["Ailes de poulet","Ajnihat djej","VOLAILLE","kg",8.0,"أجنحة الدجاج"],
  ["Filet de poulet","Filet djej","VOLAILLE","kg",14,"فيلي الدجاج"],
  ["Dinde","Dinde","VOLAILLE","kg",10,"الديك الرومي"],
  ["Œufs (plateau 30)","Dhoura","VOLAILLE","plateau",12,"البيض طبق"],
  ["Œufs (boîte 12)","Dhoura","VOLAILLE","boîte",5.5,"البيض"],

  // POISSON
  ["Thon frais","Toun","POISSON","kg",18,"التن"],
  ["Sardine","Sardina","POISSON","kg",6,"السردين"],
  ["Dorade","Dawra","POISSON","kg",15,"الدورادة"],
  ["Loup","9arous","POISSON","kg",22,"القاروص"],
  ["Mérou","Mérou","POISSON","kg",25,"المرو"],
  ["Calamars","Kalmar","POISSON","kg",20,"الكلمار"],
  ["Crevettes","Chebaka","POISSON","kg",28,"الشباكة"],
  ["Poulpe","9arnit","POISSON","kg",16,"القرنيط"],
  ["Saumon","Saumon","POISSON","kg",35,"السلمون"],

  // CHARCUTERIE
  ["Jambon de dinde","Jambon","CHARCUTERIE","paquet",5.5,"الجامبون"],
  ["Salami","Salami","CHARCUTERIE","paquet",4.5,"السلامي"],
  ["Mortadelle","Mortadella","CHARCUTERIE","paquet",4.0,"المرتاديلا"],

  // LAITIER
  ["Lait frais","Halib fresh","LAITIER","L",1.5,"الحليب الطازج"],
  ["Lait UHT","Halib","LAITIER","L",1.3,"الحليب المعبأ"],
  ["Yaourt nature (pack 4)","Yaourt","LAITIER","pack",2.5,"الياغورت"],
  ["Raïb","Rayeb","LAITIER","L",1.5,"الرايب"],
  ["Beurre","Zebda","LAITIER","plaquette",3.5,"الزبدة"],
  ["Crème fraîche","Crème","LAITIER","pot",2.0,"الكريمة"],
  ["Lben","Lben","LAITIER","bouteille",1.2,"اللبن"],
  ["Jben","Jben","LAITIER","kg",8,"الجبن الطازج"],

  // FROMAGE
  ["Fromage râpé","Fromage râpé","FROMAGE","sachet",4.5,"الجبن المبشور"],
  ["Camembert","Camembert","FROMAGE","pièce",5.5,"الكامامبير"],
  ["Gouda","Gouda","FROMAGE","kg",15,"الغودة"],
  ["Emmental","Emmental","FROMAGE","kg",18,"الإيمونتال"],
  ["Fromage frais","Fromage frais","FROMAGE","pot",3.0,"الجبن الطري"],
  ["La Vache qui rit","Vache qui rit","FROMAGE","boîte",3.5,"لافاش كيري"],
  ["Philadelphia","Philadelphia","FROMAGE","pot",4.5,"فيلادلفيا"],

  // FRAIS_EMBALLES
  ["Salade en sachet","Slata sachet","FRAIS_EMBALLES","sachet",2.5,"السلاطة"],
  ["Tomates cerises","Tmatem cerise","FRAIS_EMBALLES","barquette",3.0,"طماطم شيري"],
  ["Houmous","Houmous","FRAIS_EMBALLES","pot",4.0,"الحمص"],
  ["Taboulé","Taboulé","FRAIS_EMBALLES","barquette",3.5,"التبولة"],
  ["Pâtes fraîches","M9arouna fresh","FRAIS_EMBALLES","paquet",3.0,"مقرونة طازجة"],

  // EPICERIE
  ["Sel","Melh","EPICERIE","paquet",0.5,"الملح"],
  ["Farine","Farina","EPICERIE","kg",1.2,"الفرينة"],
  ["Semoule","Smid","EPICERIE","kg",1.5,"السميد"],
  ["Sucre","Sokkor","EPICERIE","kg",1.5,"السكر"],
  ["Sucre glace","Sokkor glace","EPICERIE","paquet",2.5,"السكر الناعم"],
  ["Huile d'olive","Zit zitoun","EPICERIE","L",15,"زيت الزيتون"],
  ["Huile de tournesol","Zit","EPICERIE","L",3.5,"الزيت"],
  ["Vinaigre blanc","Khal abyed","EPICERIE","bouteille",1.5,"الخل"],
  ["Harissa","Harissa","EPICERIE","pot",1.5,"الهريسة"],
  ["Concentré de tomate","Tomatem m3asja","EPICERIE","boîte",1.2,"الطماطم المعجونة"],
  ["Double concentré","Doble concentré","EPICERIE","boîte",1.8,"دوبل"],
  ["Olives vertes","Zitoun akhdar","EPICERIE","kg",4.0,"الزيتون الأخضر"],
  ["Olives noires","Zitoun akhal","EPICERIE","kg",4.5,"الزيتون الأسود"],
  ["Cornichons","Cornichon","EPICERIE","pot",2.5,"الكورنيشون"],
  ["Mayonnaise","Mayonnaise","EPICERIE","pot",3.0,"المايونيز"],
  ["Moutarde","Moutarde","EPICERIE","pot",2.5,"الخردل"],
  ["Ketchup","Ketchup","EPICERIE","bouteille",2.8,"الكاتشاب"],
  ["Bouillon cube","Maggi","EPICERIE","boîte",1.5,"ماجي"],
  ["Sauce soja","Sauce soja","EPICERIE","bouteille",3.5,"صوص الصويا"],
  ["Sauce barbecue","Sauce BBQ","EPICERIE","bouteille",3.8,"صوص الباربكيو"],

  // CONDIMENTS
  ["Poivre noir","Felfel akhal","CONDIMENTS","paquet",1.8,"الفلفل الأسود"],
  ["Cumin","Kamoun","CONDIMENTS","paquet",1.5,"الكمون"],
  ["Curcuma","Kourkoum","CONDIMENTS","paquet",1.5,"الكركم"],
  ["Paprika","Paprika","CONDIMENTS","paquet",2.0,"البابريكا"],
  ["Cannelle","Kerfa","CONDIMENTS","paquet",1.8,"القرفة"],
  ["Ras el hanout","Ras el hanout","CONDIMENTS","sachet",2.0,"رأس الحانوت"],
  ["Tabil","Tabil","CONDIMENTS","sachet",1.8,"التابل"],
  ["Carvi","Karwiya","CONDIMENTS","sachet",1.5,"الكراوية"],
  ["Fenouil","Besbas","CONDIMENTS","sachet",1.5,"البسباس"],
  ["Gingembre","Skinjbir","CONDIMENTS","sachet",2.0,"الزنجبيل"],
  ["Muscade","Muscade","CONDIMENTS","sachet",2.5,"جوزة الطيب"],
  ["Clou de girofle","9ronfel","CONDIMENTS","sachet",2.0,"القرنفل"],
  ["Safran","Za3fran","CONDIMENTS","sachet",5.0,"الزعفران"],
  ["Laurier","Rand","CONDIMENTS","sachet",1.2,"ورق الغار"],
  ["Thym","Za3tar","CONDIMENTS","sachet",1.5,"الزعتر"],
  ["Romarin","Klil","CONDIMENTS","sachet",1.2,"الكليل"],

  // CONSERVES
  ["Thon en boîte","Toun m3alleb","CONSERVES","boîte",2.5,"التن المعلب"],
  ["Sardine en boîte","Sardina","CONSERVES","boîte",1.8,"السردين المعلب"],
  ["Tomates pelées","Tomatem m9achra","CONSERVES","boîte",1.5,"الطماطم المقشرة"],
  ["Petits pois en boîte","Jelbena","CONSERVES","boîte",2.0,"الجلبانة"],
  ["Haricots blancs","Loubia","CONSERVES","boîte",1.8,"الفاصوليا"],
  ["Champignons émincés","Champignon","CONSERVES","boîte",2.2,"المشروم"],

  // PATES_RIZ
  ["Spaghetti","Spaghetti","PATES_RIZ","paquet",1.5,"السباغيتي"],
  ["Macaroni","M9arouna","PATES_RIZ","paquet",1.5,"المقرونة"],
  ["Penne","Penne","PATES_RIZ","paquet",1.8,"البيني"],
  ["Riz long grain","Riz","PATES_RIZ","kg",2.5,"الرز"],
  ["Riz basmati","Riz basmati","PATES_RIZ","kg",4.5,"رز بسماتي"],
  ["Couscous","Kosksi","PATES_RIZ","kg",2.0,"الكسكسي"],
  ["Nouilles chinoises","Nouilles","PATES_RIZ","paquet",1.2,"النودلز"],
  ["Vermicelle","Vermicelle","PATES_RIZ","paquet",1.0,"الشعرية"],

  // EPICERIE_SUCREE
  ["Confiture fraise","Konfitir fraise","EPICERIE_SUCREE","pot",3.5,"مربى الفراولة"],
  ["Confiture abricot","Konfitir abricot","EPICERIE_SUCREE","pot",3.5,"مربى المشمش"],
  ["Miel","3assal","EPICERIE_SUCREE","pot",15,"العسل"],
  ["Chocolat à tartiner","Chocolat","EPICERIE_SUCREE","pot",6.5,"نوتيلا"],
  ["Beurre de cacahuète","Cacahuète","EPICERIE_SUCREE","pot",6.0,"زبدة الفول السوداني"],

  // PETIT_DEJ
  ["Corn flakes","Corn flakes","PETIT_DEJ","boîte",4.5,"الكورن فليكس"],
  ["Muesli","Muesli","PETIT_DEJ","boîte",6.0,"الموسلي"],
  ["Céréales chocolatées","Céréales chocolat","PETIT_DEJ","boîte",5.0,"سيريال شوكولا"],
  ["Chocapic","Chocapic","PETIT_DEJ","boîte",5.5,"شوكابيك"],

  // CAFE_THE
  ["Café moulu","9ahwa moulue","CAFE_THE","paquet",4.5,"القهوة المطحونة"],
  ["Café en grains","9ahwa grains","CAFE_THE","paquet",5.5,"القهوة حبوب"],
  ["Café soluble","Nescafé","CAFE_THE","pot",8.0,"نسكافيه"],
  ["Thé vert","Tey akhdar","CAFE_THE","boîte",3.5,"التاي الأخضر"],
  ["Thé à la menthe","Tey b na3na3","CAFE_THE","boîte",4.0,"تاي بالنعناع"],
  ["Infusion","Infusion","CAFE_THE","boîte",3.0,"أعشاب"],
  ["Chocolat en poudre","Chocolat poudre","CAFE_THE","boîte",5.0,"شوكولا بودرة"],

  // BOISSONS
  ["Coca-Cola 1.5L","Coca","BOISSONS","bouteille",2.2,"الكوكا"],
  ["Pepsi 1.5L","Pepsi","BOISSONS","bouteille",2.2,"البيبسي"],
  ["Fanta 1.5L","Fanta","BOISSONS","bouteille",2.2,"الفانتا"],
  ["Sprite 1.5L","Sprite","BOISSONS","bouteille",2.2,"السبرايت"],
  ["Jus d'orange","Jus orange","BOISSONS","bouteille",3.0,"عصير برتقال"],
  ["Jus de pomme","Jus pomme","BOISSONS","bouteille",3.0,"عصير تفاح"],
  ["Oasis","Oasis","BOISSONS","bouteille",2.5,"الوازيس"],
  ["Sirop de menthe","Sirop","BOISSONS","bouteille",3.5,"شربات"],
  ["Red Bull","Red Bull","BOISSONS","canette",3.5,"ريد بول"],

  // EAUX
  ["Eau minérale 1.5L","Miya","EAUX","bouteille",0.5,"الما"],
  ["Eau minérale 0.5L","Miya","EAUX","bouteille",0.3,"الما"],
  ["Eau gazeuse","Miya ghazia","EAUX","bouteille",1.0,"الما الغازية"],
  ["Pack eau 6x1.5L","Pack miya","EAUX","pack",3.0,"باك الما"],

  // SURGELES
  ["Petits pois surgelés","Jelbena","SURGELES","sachet",4.0,"الجلبانة"],
  ["Haricots verts surgelés","Fassoulya","SURGELES","sachet",3.5,"الفاصوليا"],
  ["Frites surgelées","Frites","SURGELES","sachet",4.5,"الفريت"],
  ["Nuggets de poulet","Nuggets","SURGELES","boîte",6.5,"الناغتس"],
  ["Pizza surgelée","Pizza","SURGELES","pièce",6.0,"البيتزا"],
  ["Glace vanille","Glace vanille","SURGELES","bac",7.0,"بوظة فانيليا"],
  ["Poisson pané","Hout pané","SURGELES","boîte",8.0,"الحوت باني"],
  ["Escalope panée","Escalope panée","SURGELES","boîte",9.0,"إسكالوب باني"],

  // BISCUITS
  ["Biscuits sablés","Biskwi","BISCUITS","paquet",2.0,"البسكويت"],
  ["Cookies","Cookies","BISCUITS","paquet",3.0,"الكوكيز"],
  ["Prince","Prince","BISCUITS","paquet",2.5,"برينس"],
  ["Oreo","Oreo","BISCUITS","paquet",3.5,"الأوريو"],
  ["Chips nature","Chips","BISCUITS","paquet",2.5,"الشيبس"],
  ["Cacahuètes grillées","Cacahuètes","BISCUITS","paquet",2.0,"الكاكاوية"],
  ["Pistaches","Fosto9","BISCUITS","paquet",6.0,"الفستق"],
  ["Amandes","Louz","BISCUITS","paquet",8.0,"اللوز"],

  // CONFISERIE
  ["Chocolat noir","Chocola akhal","CONFISERIE","tablette",3.5,"شوكولا سوداء"],
  ["Chocolat au lait","Chocola b halib","CONFISERIE","tablette",3.0,"شوكولا بالحليب"],
  ["Kinder","Kinder","CONFISERIE","pièce",1.5,"كيندر"],
  ["Nutella","Nutella","CONFISERIE","pot",6.5,"نوتيلا"],
  ["Bonbons assortis","Bonbon","CONFISERIE","sachet",2.0,"البونبون"],
  ["Chewing-gum","Chewing-gum","CONFISERIE","paquet",1.5,"شوينغوم"],
  ["Halwa chamia","7alwa chamia","CONFISERIE","kg",8.0,"الحلوة الشامية"],
  ["Samsa","Samsa","CONFISERIE","kg",10,"السمسمية"],

  // HYGIENE
  ["Savon","Saboun","HYGIENE","pièce",1.5,"الصابون"],
  ["Gel douche","Gel douche","HYGIENE","bouteille",4.5,"جل الدوش"],
  ["Shampoing","Shampoing","HYGIENE","bouteille",6.0,"الشامبو"],
  ["Dentifrice","Dentifrice","HYGIENE","tube",3.5,"معجون الأسنان"],
  ["Brosse à dents","Brosse","HYGIENE","pièce",2.5,"فرشة الأسنان"],
  ["Papier toilette","Papier","HYGIENE","pack",3.0,"البابيي"],
  ["Mouchoirs","Mouchoirs","HYGIENE","paquet",1.5,"المناديل"],
  ["Serviettes hygiéniques","Serviettes","HYGIENE","paquet",4.0,"الفوط"],
  ["Rasoir","Rasoir","HYGIENE","pièce",3.0,"الموس"],
  ["Déodorant","Déodorant","HYGIENE","pièce",5.0,"ديودورون"],
  ["Coton","Coton","HYGIENE","sachet",2.0,"القطن"],
  ["Coton-tiges","Coton-tiges","HYGIENE","boîte",2.0,"قطن الأذن"],

  // COSMETIQUES
  ["Crème visage","Crème visage","COSMETIQUES","pot",12,"كريم الوجه"],
  ["Crème mains","Crème mains","COSMETIQUES","tube",6,"كريم اليدين"],
  ["Lait corporel","Lait corporel","COSMETIQUES","bouteille",8,"حليب الجسم"],
  ["Parfum","Parfum","COSMETIQUES","bouteille",25,"برفان"],
  ["Rouge à lèvres","Rouge à lèvres","COSMETIQUES","pièce",8,"روج"],
  ["Vernis à ongles","Vernis","COSMETIQUES","pièce",5,"فيرنيس"],
  ["Masque cheveux","Masque cheveux","COSMETIQUES","pot",9,"ماسك الشعر"],

  // ENTRETIEN
  ["Lessive","Lessive","ENTRETIEN","paquet",8.5,"الليسيف"],
  ["Adoucissant","Adoucissant","ENTRETIEN","bouteille",6.0,"الأدوسيسون"],
  ["Liquide vaisselle","Liquide vaisselle","ENTRETIEN","bouteille",3.5,"سائل الأواني"],
  ["Nettoyant sol","Nettoyant sol","ENTRETIEN","bouteille",4.0,"منتج الأرضية"],
  ["Nettoyant WC","Nettoyant WC","ENTRETIEN","bouteille",3.5,"منتج الحمام"],
  ["Javel","Javel","ENTRETIEN","bouteille",1.5,"الجافيل"],
  ["Éponges","Éponges","ENTRETIEN","paquet",2.0,"السفنج"],
  ["Sacs poubelle","Sacs poubelle","ENTRETIEN","rouleau",3.0,"أكياس الزبلة"],
  ["Papier aluminium","Papier alu","ENTRETIEN","rouleau",2.5,"ورق الألمنيوم"],
  ["Film alimentaire","Film","ENTRETIEN","rouleau",2.5,"الفيلم"],
  ["Essuie-tout","Essuie-tout","ENTRETIEN","rouleau",2.0,"مناديل المطبخ"],
  ["Balai","Balai","ENTRETIEN","pièce",8.0,"المكنسة"],
  ["Serpillière","Frotta","ENTRETIEN","pièce",5.0,"الفروتة"],

  // BEBE
  ["Couches taille 1","Couches T1","BEBE","paquet",15,"الكوش"],
  ["Couches taille 2","Couches T2","BEBE","paquet",16,"الكوش"],
  ["Couches taille 3","Couches T3","BEBE","paquet",17,"الكوش"],
  ["Lait infantile 1","Halib bebe 1","BEBE","boîte",22,"حليب البيبي"],
  ["Lait infantile 2","Halib bebe 2","BEBE","boîte",22,"حليب البيبي"],
  ["Petits pots bébé","Petits pots","BEBE","pièce",2.5,"بيتي بوت"],
  ["Céréales bébé","Céréales bebe","BEBE","boîte",8,"سيريال البيبي"],
  ["Lingettes bébé","Lingettes","BEBE","paquet",4.0,"لينجات"],
  ["Shampoing bébé","Shampoing bebe","BEBE","bouteille",6.0,"شامبو البيبي"],

  // ANIMALERIE
  ["Croquettes chien","Croquettes chien","ANIMALERIE","sac",25,"كروكيت الكلب"],
  ["Croquettes chat","Croquettes chat","ANIMALERIE","sac",18,"كروكيت القط"],
  ["Pâtée chat","Pâtée chat","ANIMALERIE","boîte",2.5,"باتي القط"],
  ["Litière chat","Litière","ANIMALERIE","sac",8.0,"ليتيير القط"],

  // PAPETERIE
  ["Cahier","Cahier","PAPETERIE","pièce",1.5,"الكراسة"],
  ["Stylo bleu","Stylo","PAPETERIE","pièce",1.0,"الستيلو"],
  ["Crayon","Crayon","PAPETERIE","pièce",0.8,"القلم"],
  ["Gomme","Gomme","PAPETERIE","pièce",0.5,"الممحاة"],
  ["Règle","Règle","PAPETERIE","pièce",1.0,"المسطرة"],
  ["Feuilles A4","Feuilles","PAPETERIE","paquet",4.5,"الورق"],
  ["Classeur","Classeur","PAPETERIE","pièce",3.5,"الكلاسور"],

  // BAZAR
  ["Assiettes (pack)","Assiettes","BAZAR","pack",8.0,"الصحن"],
  ["Verres (pack)","Verres","BAZAR","pack",5.0,"الكاس"],
  ["Couverts (pack)","Couverts","BAZAR","pack",10,"المعالق"],
  ["Casserole","Tanjar","BAZAR","pièce",25,"الطنجرة"],
  ["Poêle","Maqla","BAZAR","pièce",20,"المقلة"],
  ["Égouttoir","Misfat","BAZAR","pièce",8,"المصفاة"],
  ["Planche à découper","Planche","BAZAR","pièce",6,"لوحة التقطيع"],
  ["Bouilloire","Bouilloire","BAZAR","pièce",25,"البويلة"],
  ["Ampoule","Ampoule","BAZAR","pièce",3.5,"الأمبولة"],
  ["Piles AA (pack)","Piles","BAZAR","paquet",4.0,"البطاريات"],
  ["Briquet","Briquet","BAZAR","pièce",1.0,"الولاعة"],
  ["Bougies","Bougies","BAZAR","paquet",3.5,"الشموع"],

  // PARAPHARMACIE
  ["Paracétamol","Paracétamol","PARAPHARMACIE","boîte",2.5,"باراسيتامول"],
  ["Vitamine C","Vitamine C","PARAPHARMACIE","boîte",8,"فيتامين سي"],
  ["Pansements","Pansements","PARAPHARMACIE","boîte",3.5,"اللزقات"],
  ["Alcool","Alcool","PARAPHARMACIE","bouteille",3.0,"الكحول"],
  ["Bétadine","Bétadine","PARAPHARMACIE","bouteille",6.0,"بيتادين"],
  ["Thermomètre","Thermomètre","PARAPHARMACIE","pièce",8,"الترمومتر"],
  ["Masques (boîte)","Masques","PARAPHARMACIE","boîte",5,"الماسكات"],

  // BIO
  ["Lait bio","Halib bio","BIO","L",3.0,"حليب بيو"],
  ["Œufs bio (boîte 6)","Dhoura bio","BIO","boîte",6.0,"بيض بيو"],
  ["Farine bio","Farina bio","BIO","kg",2.5,"فرينة بيو"],
  ["Miel bio","3assal bio","BIO","pot",20,"عسل بيو"],
  ["Café bio","9ahwa bio","CAFE_THE","paquet",7.0,"قهوة بيو"],

  // SANS_GLUTEN
  ["Pâtes sans gluten","M9arouna SG","SANS_GLUTEN","paquet",4.5,"مقرونة بلا غلوتن"],
  ["Farine de riz","Farina riz","SANS_GLUTEN","kg",4.0,"فرينة الرز"],
  ["Pain sans gluten","Khobza SG","SANS_GLUTEN","paquet",5.0,"خبز بلا غلوتن"],
  ["Biscuits sans gluten","Biskwi SG","SANS_GLUTEN","paquet",4.5,"بسكويت بلا غلوتن"]
];

// ============================ SEED : PRODUITS CATALOGUES ============================
// Produits extraits des catalogues Carrefour Décembre 2026

var SEED_PRODUITS_CATALOG = [
  ["Huile végétale Olina 5L","Zit Olina 5L","EPICERIE","bidon 5L",21.990,"زيت أولينا زيت نباتي"],
  ["Jambon de dinde Impérial Salima 100g","Jambon Salima","CHARCUTERIE","paquet 100g",1.450,"جامبون سالمية ديك رومي"],
  ["Jambon de dinde ail et fines herbes El Mazraa 100g","Jambon El Mazraa","CHARCUTERIE","paquet 100g",2.050,"جامبون المزرعة"],
  ["Fromage blanc demi-sel Kaiser 100g","Jben Kaiser","FROMAGE","pot 100g",3.590,"جبن أبيض كايزر"],
  ["Fromage Edam Land'Or 100g","Edam Land'Or","FROMAGE","pièce 100g",4.490,"جبن إيدام"],
  ["Pâte à pizza Libanaise Factory 4 pièces","Pâte pizza LF","SURGELES","sachet 4 pièces",2.000,"عجين بيتزا"],
  ["Yaourt aromatisé Délice Danone 100g","Yaourt Délice","LAITIER","pot 100g",0.540,"ياغورت ديليس"],
  ["Pack 12 Yaourt Délice Danone","Pack Délice 12","LAITIER","pack 12",5.790,"باك ديليس"],
  ["Spécialité laitière Y'AB TO MIX 100g","Yab to Mix","LAITIER","pot 100g",1.050,"ياب تو ميكس"],
  ["Spécialité laitière Maxi Natilait 330g","Maxi Natilait","LAITIER","pot 330g",1.950,"ماكسي ناتيلي"],
  ["Fromage fondu Street & Co 48 portions","Street & Co","FROMAGE","boîte 48 portions",15.480,"ستريت أند كو"],
  ["Préparation alimentaire La marque N°1 24 portions","Marque N°1 24p","FROMAGE","boîte 24 portions",15.480,"العلامة الأولى"],
  ["Ricotta Kaiser 150g","Ricotta Kaiser","FROMAGE","pot 150g",3.400,"ريكوتا كايزر"],
  ["Préparation alimentaire La marque N°1 150g","Marque N°1 150g","FROMAGE","pot 150g",3.190,"العلامة الأولى"],
  ["Margarine Jadida 900g","Margarine Jadida","LAITIER","pot 900g",9.160,"مارغرين جديدة"],
  ["Matière grasse tartinable Goldina 200g","Goldina 200g","LAITIER","barquette 200g",2.540,"غولдина"],
  ["Matière grasse tartinable Goldina 400g (les 2)","Goldina x2","LAITIER","2 barquettes 400g",5.080,"غولдина زوز"],
  ["Fromage râpé Landor 600g","Landor râpé","FROMAGE","sachet 600g",31.980,"جبن مبشور لاندور"],
  ["Pain de mie nature Le Boulanger 14 pièces","Pain de mie LB","BOULANGERIE","sachet 14 pièces",2.600,"خبز لو بولونجي"],
  ["Cake mini muffins Le Pâtissier 300g","Muffins LP 300g","PATISSERIE","paquet 300g",2.600,"مافين لباتيسي"],
  ["Cake mini muffins Le Pâtissier 400g","Muffins LP 400g","PATISSERIE","paquet 400g",4.690,"مافين لباتيسي"]
];

// ============================ SEED : MAGASINS ============================

var SEED_MAGASINS = [
  ["CARREFOUR","Carrefour","Hypermarché","Tunis","Centre Commercial Carrefour",
   JSON.stringify(["FRUITS_LEGUMES","BOULANGERIE","PATISSERIE","BOUCHERIE","VOLAILLE","POISSON","CHARCUTERIE","FROMAGE","LAITIER","FRAIS_EMBALLES","EPICERIE","CONDIMENTS","EPICES","CONSERVES","PATES_RIZ","EPICERIE_SUCREE","PETIT_DEJ","CAFE_THE","BISCUITS","CONFISERIE","BOISSONS","EAUX","SURGELES","HYGIENE","COSMETIQUES","ENTRETIEN","BEBE","ANIMALERIE","PAPETERIE","BAZAR","PARAPHARMACIE","BIO","SANS_GLUTEN"]), true],

  ["CARREFOUR_MARKET","Carrefour Market","Supermarché","Tunis","Format supermarché Carrefour",
   JSON.stringify(["FRUITS_LEGUMES","BOULANGERIE","PATISSERIE","BOUCHERIE","VOLAILLE","POISSON","CHARCUTERIE","FROMAGE","LAITIER","FRAIS_EMBALLES","EPICERIE","CONDIMENTS","EPICES","CONSERVES","PATES_RIZ","EPICERIE_SUCREE","PETIT_DEJ","CAFE_THE","BISCUITS","CONFISERIE","BOISSONS","EAUX","SURGELES","HYGIENE","COSMETIQUES","ENTRETIEN","BEBE","ANIMALERIE","PAPETERIE","BAZAR","PARAPHARMACIE","BIO","SANS_GLUTEN"]), true],

  ["CARREFOUR_EXPRESS","Carrefour Express","Express","Tunis","Supérettes Carrefour",
   JSON.stringify(["FRUITS_LEGUMES","BOULANGERIE","PATISSERIE","LAITIER","FROMAGE","CHARCUTERIE","FRAIS_EMBALLES","EPICERIE","CONDIMENTS","CONSERVES","PATES_RIZ","EPICERIE_SUCREE","PETIT_DEJ","CAFE_THE","BISCUITS","CONFISERIE","BOISSONS","EAUX","SURGELES","HYGIENE","ENTRETIEN","BEBE","BAZAR"]), true],

  ["MONOPRIX","Monoprix","Supermarché","Tunis","Avenue Habib Bourguiba",
   JSON.stringify(["FRUITS_LEGUMES","BOULANGERIE","LAITIER","FROMAGE","BOUCHERIE","VOLAILLE","POISSON","CHARCUTERIE","FRAIS_EMBALLES","EPICERIE","CONDIMENTS","EPICES","CONSERVES","PATES_RIZ","EPICERIE_SUCREE","PETIT_DEJ","CAFE_THE","BISCUITS","CONFISERIE","BOISSONS","EAUX","SURGELES","HYGIENE","COSMETIQUES","ENTRETIEN","BEBE","PAPETERIE","BAZAR","PARAPHARMACIE"]), true],

  ["MG","Magasin Général","Supermarché","Tunis","Réseau national MG",
   JSON.stringify(["FRUITS_LEGUMES","BOULANGERIE","BOUCHERIE","VOLAILLE","POISSON","LAITIER","FROMAGE","EPICERIE","CONDIMENTS","EPICES","CONSERVES","PATES_RIZ","EPICERIE_SUCREE","PETIT_DEJ","CAFE_THE","BISCUITS","CONFISERIE","BOISSONS","EAUX","SURGELES","HYGIENE","ENTRETIEN","BEBE","PAPETERIE","BAZAR"]), true],

  ["AZIZA","Aziza","Supermarché","Tunis","Réseau Aziza",
   JSON.stringify(["FRUITS_LEGUMES","BOULANGERIE","BOUCHERIE","VOLAILLE","POISSON","LAITIER","FROMAGE","EPICERIE","CONDIMENTS","EPICES","CONSERVES","PATES_RIZ","EPICERIE_SUCREE","CAFE_THE","BISCUITS","CONFISERIE","BOISSONS","EAUX","SURGELES","HYGIENE","ENTRETIEN","BEBE","BAZAR"]), true],

  ["GEANT","Géant","Hypermarché","Tunis","Centre Commercial Géant",
   JSON.stringify(["FRUITS_LEGUMES","BOULANGERIE","PATISSERIE","BOUCHERIE","VOLAILLE","POISSON","CHARCUTERIE","FROMAGE","LAITIER","FRAIS_EMBALLES","EPICERIE","CONDIMENTS","EPICES","CONSERVES","PATES_RIZ","EPICERIE_SUCREE","PETIT_DEJ","CAFE_THE","BISCUITS","CONFISERIE","BOISSONS","EAUX","SURGELES","HYGIENE","COSMETIQUES","ENTRETIEN","BEBE","ANIMALERIE","PAPETERIE","BAZAR","PARAPHARMACIE","BIO","SANS_GLUTEN"]), true],

  ["LEADER_PRICE","Leader Price","Discount","Tunis","Réseau Leader Price",
   JSON.stringify(["FRUITS_LEGUMES","BOULANGERIE","BOUCHERIE","VOLAILLE","LAITIER","FROMAGE","EPICERIE","CONDIMENTS","EPICES","CONSERVES","PATES_RIZ","EPICERIE_SUCREE","PETIT_DEJ","CAFE_THE","BISCUITS","CONFISERIE","BOISSONS","EAUX","SURGELES","HYGIENE","ENTRETIEN","BEBE","BAZAR"]), true],

  ["EPICERIE_LOCALE","Épicerie du coin","Épicerie","Tunis","Épicerie de quartier",
   JSON.stringify(["FRUITS_LEGUMES","BOULANGERIE","LAITIER","EPICERIE","CONSERVES","PATES_RIZ","BOISSONS","EAUX","HYGIENE","ENTRETIEN"]), true]
];

// ============================ SEED : PRIX MAGASINS ============================
// Format : [name_fr produit, store_code, price, promo_price, promo_label, unit, catalog_name, catalog_date]

var SEED_PRIX = [
  ["Huile végétale Olina 5L","CARREFOUR_MARKET",21.990,0,"","bidon 5L","Carrefour Market Promos Déc 2026","2026-12-02"],

  ["Jambon de dinde Impérial Salima 100g","CARREFOUR_MARKET",1.450,0,"","paquet 100g","Carrefour Market Promos Déc 2026","2026-12-02"],
  ["Jambon de dinde ail et fines herbes El Mazraa 100g","CARREFOUR_MARKET",2.050,0,"","paquet 100g","Carrefour Market Promos Déc 2026","2026-12-02"],
  ["Fromage blanc demi-sel Kaiser 100g","CARREFOUR_MARKET",3.590,0,"","pot 100g","Carrefour Market Promos Déc 2026","2026-12-02"],
  ["Fromage Edam Land'Or 100g","CARREFOUR_MARKET",4.490,0,"","pièce 100g","Carrefour Market Promos Déc 2026","2026-12-02"],
  ["Pâte à pizza Libanaise Factory 4 pièces","CARREFOUR_MARKET",2.000,0,"","sachet 4 pièces","Carrefour Market Promos Déc 2026","2026-12-02"],

  ["Yaourt aromatisé Délice Danone 100g","CARREFOUR_MARKET",0.540,0,"","pot 100g","Carrefour Market Promos Déc 2026","2026-12-02"],
  ["Pack 12 Yaourt Délice Danone","CARREFOUR_MARKET",5.790,0,"","pack 12","Carrefour Market Promos Déc 2026","2026-12-02"],
  ["Spécialité laitière Y'AB TO MIX 100g","CARREFOUR_MARKET",1.050,0,"","pot 100g","Carrefour Market Promos Déc 2026","2026-12-02"],
  ["Spécialité laitière Maxi Natilait 330g","CARREFOUR_MARKET",1.950,0,"","pot 330g","Carrefour Market Promos Déc 2026","2026-12-02"],
  ["Fromage fondu Street & Co 48 portions","CARREFOUR_MARKET",15.480,13.490,"PROMO","boîte 48 portions","Carrefour Market Promos Déc 2026","2026-12-02"],
  ["Préparation alimentaire La marque N°1 24 portions","CARREFOUR_MARKET",15.480,13.490,"PROMO","boîte 24 portions","Carrefour Market Promos Déc 2026","2026-12-02"],
  ["Ricotta Kaiser 150g","CARREFOUR_MARKET",3.400,2.790,"PROMO","pot 150g","Carrefour Market Promos Déc 2026","2026-12-02"],
  ["Préparation alimentaire La marque N°1 150g","CARREFOUR_MARKET",0,3.190,"EXCLUSIF","pot 150g","Carrefour Market Promos Déc 2026","2026-12-02"],
  ["Margarine Jadida 900g","CARREFOUR_MARKET",9.160,7.990,"PROMO","pot 900g","Carrefour Market Promos Déc 2026","2026-12-02"],
  ["Matière grasse tartinable Goldina 200g","CARREFOUR_MARKET",2.540,0,"","barquette 200g","Carrefour Market Promos Déc 2026","2026-12-02"],
  ["Matière grasse tartinable Goldina 400g (les 2)","CARREFOUR_MARKET",5.080,4.080,"PROMO","2 barquettes 400g","Carrefour Market Promos Déc 2026","2026-12-02"],
  ["Fromage râpé Landor 600g","CARREFOUR_MARKET",31.980,0,"","sachet 600g","Carrefour Market Promos Déc 2026","2026-12-02"],

  ["Pain de mie nature Le Boulanger 14 pièces","CARREFOUR_MARKET",2.600,0,"","sachet 14 pièces","Carrefour Market Promos Déc 2026","2026-12-02"],
  ["Cake mini muffins Le Pâtissier 300g","CARREFOUR_MARKET",2.600,2.000,"PROMO","paquet 300g","Carrefour Market Promos Déc 2026","2026-12-02"],
  ["Cake mini muffins Le Pâtissier 400g","CARREFOUR_MARKET",4.690,4.000,"PROMO","paquet 400g","Carrefour Market Promos Déc 2026","2026-12-02"]
];

// ============================ UTILITAIRES ============================

function jsonOut_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

function ok_(data) {
  var out = { ok: true, version: VERSION, ts: new Date().toISOString() };
  if (data) Object.assign(out, data);
  return jsonOut_(out);
}

function err_(msg, code) {
  return jsonOut_({
    ok: false, version: VERSION, ts: new Date().toISOString(),
    code: code || "ERROR", error: String(msg)
  });
}

function toBool_(v) {
  if (v === true || v === 1) return true;
  var s = String(v == null ? "" : v).toLowerCase().trim();
  return s === "true" || s === "1" || s === "yes" || s === "vrai" || s === "oui";
}

function getSheet_(name) {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName(name);
  if (!sheet) { setup(); sheet = ss.getSheetByName(name); }
  return sheet;
}

function readAll_(name) {
  var sheet = getSheet_(name);
  var headers = H[name];
  var last = sheet.getLastRow();
  if (last <= 1) return [];
  var rows = sheet.getRange(2, 1, last - 1, headers.length).getValues();
  return rows.map(function (r) {
    var obj = {};
    for (var i = 0; i < headers.length; i++) obj[headers[i]] = r[i];
    return obj;
  });
}

function writeAll_(name, rows) {
  var sheet = getSheet_(name);
  var headers = H[name];
  var last = sheet.getLastRow();
  if (last > 1) sheet.getRange(2, 1, last - 1, headers.length).clearContent();
  if (rows.length > 0) {
    var values = rows.map(function (r) {
      var out = [];
      for (var i = 0; i < headers.length; i++) out.push(r[headers[i]] !== undefined ? r[headers[i]] : "");
      return out;
    });
    sheet.getRange(2, 1, values.length, headers.length).setValues(values);
  }
}

function normalize_(s) {
  return String(s || "").toLowerCase()
    .normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    .replace(/[^\w\s\u0600-\u06FF]/g, " ")
    .replace(/\s+/g, " ").trim();
}

function getConfig_(key) {
  var rows = readAll_("CONFIG");
  for (var i = 0; i < rows.length; i++) if (rows[i].key === key) return rows[i].value;
  return null;
}

function setConfig_(key, value, description) {
  var sheet = getSheet_("CONFIG");
  var rows = readAll_("CONFIG");
  for (var i = 0; i < rows.length; i++) {
    if (rows[i].key === key) {
      sheet.getRange(i + 2, 2).setValue(value);
      if (description !== undefined) sheet.getRange(i + 2, 3).setValue(description);
      return;
    }
  }
  sheet.appendRow([key, value, description || ""]);
}

function checkToken_(token) {
  var required = toBool_(getConfig_("REQUIRE_TOKEN"));
  if (!required) return true;
  var expected = getConfig_("API_TOKEN");
  return expected && token === expected;
}

function logAction_(action, payload, user) {
  try {
    var sheet = getSheet_("HISTORIQUE");
    var rows = readAll_("HISTORIQUE");
    var id = rows.length ? Math.max.apply(null, rows.map(function (r) { return Number(r.id) || 0; })) + 1 : 1;
    sheet.appendRow([
      id,
      new Date().toISOString(),
      action,
      typeof payload === "string" ? payload.slice(0, 5000) : JSON.stringify(payload).slice(0, 5000),
      user || "family"
    ]);
    var last = sheet.getLastRow();
    if (last > 1001) sheet.deleteRows(2, last - 1001);
  } catch (e) {}
}

function nextId_(rows) {
  var max = 0;
  rows.forEach(function (r) { var n = Number(r.id) || 0; if (n > max) max = n; });
  return max + 1;
}

// ============================ AUTO-PRIX ============================

function lookupPrice_(name, storeCode) {
  if (!name) return null;
  var nn = normalize_(name);
  var produits = readAll_("PRODUITS");
  var produit = produits.filter(function (p) {
    return normalize_(p.name_fr) === nn
        || normalize_(p.name_derja) === nn
        || normalize_(p.name_fr + " " + p.name_derja).indexOf(nn) !== -1;
  })[0];
  if (!produit) return null;

  var prix = readAll_("PRIX_MAGASINS").filter(function (x) {
    return String(x.produit_id) === String(produit.id) && toBool_(x.active);
  });
  if (prix.length === 0) {
    return { price: Number(produit.avg_price) || 0, store_code: null, promo: false, entry: null };
  }
  var chosen = storeCode
    ? prix.filter(function (x) { return x.store_code === storeCode; })[0] || null
    : null;
  if (!chosen) {
    prix.sort(function (a, b) {
      return (Number(a.promo_price) || Number(a.price) || 999999)
           - (Number(b.promo_price) || Number(b.price) || 999999);
    });
    chosen = prix[0];
  }
  return {
    price: Number(chosen.promo_price) || Number(chosen.price) || 0,
    store_code: chosen.store_code,
    promo: !!Number(chosen.promo_price),
    entry: chosen
  };
}

// ============================ ROUTER GET ============================

function doGet(e) {
  try {
    var p = e.parameter || {};
    var action = p.action || "bootstrap";

    // Ping public (utile pour frontend AI Studio / monitoring)
    if (action === "ping") {
      return ok_({
        name: "SmartCart AI Backend",
        auth_required: toBool_(getConfig_("REQUIRE_TOKEN")),
        hint: "Use ?action=bootstrap with token if required"
      });
    }

    if (!checkToken_(p.token)) return err_("Token invalide ou manquant", "AUTH");

    switch (action) {
      case "bootstrap":   return doBootstrap_(p);
      case "items":       return doGetItems_();
      case "rayons":      return doGetRayons_();
      case "produits":    return doGetProduits_(p);
      case "magasins":    return doGetMagasins_();
      case "store":       return doGetStore_(p.code);
      case "catalog":     return doGetCatalog_(p.store);
      case "search":      return doSearch_(p.q);
      case "suggest":     return doSuggest_(p);
      case "stats":       return doGetStats_();
      case "prix_magasin": return doGetPrixMagasin_(p.store);
      case "prix_produit": return doGetPrixProduit_(p.name || p.produit_id);
      case "prix_compare": return doGetPrixCompare_(p.name);
      case "planning":    return doGetPlanning_();
      case "export":      return doExport_();
      default:            return err_("Action inconnue : " + action, "UNKNOWN");
    }
  } catch (e) {
    return err_(e.message || e, "EXCEPTION");
  }
}

function doBootstrap_(p) {
  var rayons = readAll_("RAYONS").sort(function (a, b) { return Number(a.order) - Number(b.order); });
  var produits = readAll_("PRODUITS");
  var magasins = readAll_("MAGASINS").filter(function (m) { return toBool_(m.active); });
  var items = readAll_("COURSES");
  var planning = readAll_("PLANNING");
  var prix = readAll_("PRIX_MAGASINS").filter(function (x) { return toBool_(x.active); });
  var config = readAll_("CONFIG").reduce(function (acc, r) {
    if (r.key !== "API_TOKEN") acc[r.key] = r.value;
    return acc;
  }, {});

  return ok_({
    meta: {
      api: "SmartCart AI",
      version: VERSION,
      endpoints: ["bootstrap","items","rayons","produits","magasins","store","catalog",
                  "search","suggest","stats","prix_magasin","prix_produit","prix_compare","planning","export"],
      post_actions: ["saveItems","syncItems","addItem","updateItem","deleteItem","toggleItem",
                     "clearChecked","addPrix","updatePrix","deletePrix","addRayon",
                     "addProduit","addMagasin","savePlanning","setConfig","resetCatalog"],
      frontend_hint: "POST avec Content-Type: text/plain;charset=utf-8 pour éviter le preflight CORS."
    },
    config: config,
    rayons: rayons,
    produits: produits,
    magasins: magasins,
    prix: prix,
    items: items,
    planning: planning,
    counts: {
      rayons: rayons.length,
      produits: produits.length,
      magasins: magasins.length,
      prix: prix.length,
      items: items.length,
      planning: planning.length
    }
  });
}

function doGetItems_() {
  var items = readAll_("COURSES");
  var rayonMap = {};
  readAll_("RAYONS").forEach(function (r) { rayonMap[r.code] = r; });

  var enriched = items.map(function (it) {
    var r = rayonMap[it.rayon_code] || null;
    return Object.assign({}, it, {
      rayon_name: r ? r.name_fr : "Divers",
      rayon_emoji: r ? r.emoji : "🛒",
      rayon_order: r ? Number(r.order) : 999,
      checked: toBool_(it.checked)
    });
  });
  enriched.sort(function (a, b) {
    if (a.checked !== b.checked) return a.checked ? 1 : -1;
    return a.rayon_order - b.rayon_order;
  });
  return ok_({ items: enriched, count: enriched.length });
}

function doGetRayons_() {
  var rayons = readAll_("RAYONS").sort(function (a, b) { return Number(a.order) - Number(b.order); });
  return ok_({ rayons: rayons, count: rayons.length });
}

function doGetProduits_(p) {
  var produits = readAll_("PRODUITS");
  if (p.rayon) produits = produits.filter(function (x) { return x.rayon_code === p.rayon; });
  return ok_({ produits: produits, count: produits.length });
}

function doGetMagasins_() {
  var magasins = readAll_("MAGASINS").filter(function (m) { return toBool_(m.active); });
  return ok_({ magasins: magasins, count: magasins.length });
}

function doGetStore_(code) {
  if (!code) return err_("Code magasin manquant", "MISSING_CODE");
  var magasin = readAll_("MAGASINS").filter(function (m) { return m.code === code; })[0];
  if (!magasin) return err_("Magasin introuvable : " + code, "NOT_FOUND");

  var rayonsOrder = [];
  try { rayonsOrder = JSON.parse(magasin.rayons_order || "[]"); } catch (e) {}

  var rayonMap = {};
  readAll_("RAYONS").forEach(function (r) { rayonMap[r.code] = r; });

  var ordered = rayonsOrder.map(function (c) { return rayonMap[c]; }).filter(Boolean);
  var allRayons = readAll_("RAYONS");
  var missing = allRayons.filter(function (r) { return rayonsOrder.indexOf(r.code) === -1; });

  return ok_({ magasin: magasin, rayons: ordered.concat(missing) });
}

/**
 * Catalogue complet d'un magasin : rayons ordonnés + produits + prix (promo inclus)
 */
function doGetCatalog_(storeCode) {
  if (!storeCode) return err_("Paramètre store requis", "MISSING_STORE");
  var storeResp = JSON.parse(doGetStore_(storeCode).getContent());
  if (!storeResp.ok) return jsonOut_(storeResp);

  var produits = readAll_("PRODUITS");
  var prix = readAll_("PRIX_MAGASINS").filter(function (x) {
    return x.store_code === storeCode && toBool_(x.active);
  });
  var prixByProduit = {};
  prix.forEach(function (x) {
    prixByProduit[String(x.produit_id)] = {
      price: Number(x.price) || 0,
      promo_price: Number(x.promo_price) || 0,
      promo_label: x.promo_label || "",
      display_price: Number(x.promo_price) || Number(x.price) || 0,
      unit: x.unit || ""
    };
  });

  var enriched = produits.map(function (p) {
    return Object.assign({}, p, prixByProduit[String(p.id)] || {});
  });
  var byRayon = {};
  enriched.forEach(function (p) {
    if (!byRayon[p.rayon_code]) byRayon[p.rayon_code] = [];
    byRayon[p.rayon_code].push(p);
  });

  return ok_({
    store: storeResp.magasin,
    rayons: storeResp.rayons,
    produits_by_rayon: byRayon,
    total_prix: prix.length,
    total_produits: produits.length
  });
}

function doSearch_(q) {
  if (!q) return err_("Paramètre q manquant", "MISSING_Q");
  var nq = normalize_(q);
  if (nq.length < 2) return err_("Requête trop courte", "Q_TOO_SHORT");

  var produits = readAll_("PRODUITS").filter(function (p) {
    return normalize_(p.name_fr + " " + p.name_derja + " " + (p.keywords || "")).indexOf(nq) !== -1;
  }).slice(0, 50);

  var rayons = readAll_("RAYONS").filter(function (r) {
    return normalize_(r.name_fr + " " + r.name_derja + " " + (r.keywords || "")).indexOf(nq) !== -1;
  });

  return ok_({ query: q, produits: produits, rayons: rayons });
}

function doSuggest_(p) {
  var produits = readAll_("PRODUITS");
  if (p.rayon) produits = produits.filter(function (x) { return x.rayon_code === p.rayon; });
  if (p.q) {
    var nq = normalize_(p.q);
    produits = produits.filter(function (x) {
      return normalize_(x.name_fr + " " + x.name_derja + " " + (x.keywords || "")).indexOf(nq) !== -1;
    });
  }
  return ok_({ suggestions: produits.slice(0, 20) });
}

function doGetStats_() {
  var items = readAll_("COURSES").map(function (i) {
    return Object.assign({}, i, { checked: toBool_(i.checked) });
  });
  var total = 0, remaining = 0, checked = 0;
  items.forEach(function (i) {
    var line = (Number(i.price) || 0) * (Number(i.qty) || 1);
    total += line;
    if (i.checked) checked++; else remaining += line;
  });
  return ok_({
    stats: {
      total_items: items.length,
      checked_items: checked,
      remaining_items: items.length - checked,
      total_price: Math.round(total * 100) / 100,
      remaining_price: Math.round(remaining * 100) / 100,
      currency: getConfig_("CURRENCY") || "TND"
    }
  });
}

function doGetPrixMagasin_(storeCode) {
  if (!storeCode) return err_("Paramètre store requis", "MISSING_STORE");
  var prix = readAll_("PRIX_MAGASINS").filter(function (x) {
    return x.store_code === storeCode && toBool_(x.active);
  });
  var prodMap = {};
  readAll_("PRODUITS").forEach(function (p) { prodMap[String(p.id)] = p; });

  var enriched = prix.map(function (x) {
    var p = prodMap[String(x.produit_id)] || {};
    return Object.assign({}, x, {
      produit_name_fr: p.name_fr || "?",
      produit_name_derja: p.name_derja || "",
      rayon_code: p.rayon_code || "",
      display_price: Number(x.promo_price) || Number(x.price) || 0
    });
  });
  return ok_({ store_code: storeCode, count: enriched.length, prix: enriched });
}

function doGetPrixProduit_(ref) {
  if (!ref) return err_("Paramètre name ou produit_id requis", "MISSING_REF");
  var produits = readAll_("PRODUITS");
  var produit = null;
  if (String(ref).match(/^\d+$/)) {
    produit = produits.filter(function (p) { return String(p.id) === String(ref); })[0];
  } else {
    var nn = normalize_(ref);
    produit = produits.filter(function (p) {
      return normalize_(p.name_fr).indexOf(nn) !== -1
          || normalize_(p.name_derja).indexOf(nn) !== -1;
    })[0];
  }
  if (!produit) return err_("Produit introuvable : " + ref, "NOT_FOUND");

  var prix = readAll_("PRIX_MAGASINS").filter(function (x) {
    return String(x.produit_id) === String(produit.id) && toBool_(x.active);
  }).map(function (x) {
    return Object.assign({}, x, {
      display_price: Number(x.promo_price) || Number(x.price) || 0
    });
  }).sort(function (a, b) {
    return Number(a.display_price) - Number(b.display_price);
  });
  return ok_({ produit: produit, prix: prix, count: prix.length });
}

function doGetPrixCompare_(name) {
  if (!name) return err_("Paramètre name requis", "MISSING_NAME");
  var resp = JSON.parse(doGetPrixProduit_(name).getContent());
  if (!resp.ok) return jsonOut_(resp);
  if (resp.prix.length === 0) return ok_({ name: name, cheapest: null, all: [] });
  var cheapest = resp.prix[0];
  var max = resp.prix[resp.prix.length - 1];
  return ok_({
    name: name,
    produit: resp.produit,
    cheapest: cheapest,
    savings_vs_max: (Number(max.display_price) - Number(cheapest.display_price)).toFixed(3),
    all: resp.prix
  });
}

function doExport_() {
  return ok_({
    export_at: new Date().toISOString(),
    courses:    readAll_("COURSES"),
    rayons:     readAll_("RAYONS"),
    produits:   readAll_("PRODUITS"),
    magasins:   readAll_("MAGASINS"),
    prix:       readAll_("PRIX_MAGASINS"),
    planning:   readAll_("PLANNING"),
    historique: readAll_("HISTORIQUE").slice(-200)
  });
}

// ============================ ROUTER POST ============================

function doPost(e) {
  var lock = LockService.getScriptLock();
  try {
    lock.waitLock(15000);
    if (!e || !e.postData || !e.postData.contents) return err_("Corps vide", "EMPTY_BODY");

    var payload;
    try { payload = JSON.parse(e.postData.contents); }
    catch (parseErr) { return err_("JSON invalide : " + parseErr.message, "BAD_JSON"); }

    if (!checkToken_(payload.token)) return err_("Token invalide", "AUTH");

    var action = payload.action || "saveItems";
    var user = payload.user || "family";

    switch (action) {
      case "saveItems":    return doSaveItems_(payload, user);
      case "syncItems":    return doSyncItems_(payload, user);
      case "addItem":      return doAddItem_(payload, user);
      case "updateItem":   return doUpdateItem_(payload, user);
      case "deleteItem":   return doDeleteItem_(payload, user);
      case "toggleItem":   return doToggleItem_(payload, user);
      case "clearChecked": return doClearChecked_(payload, user);
      case "addPrix":      return doAddPrix_(payload, user);
      case "updatePrix":   return doUpdatePrix_(payload, user);
      case "deletePrix":   return doDeletePrix_(payload, user);
      case "addRayon":     return doAddRayon_(payload, user);
      case "addProduit":   return doAddProduit_(payload, user);
      case "addMagasin":   return doAddMagasin_(payload, user);
      case "savePlanning": return doSavePlanning_(payload, user);
      case "setConfig":    return doSetConfig_(payload);
      case "resetCatalog": return doResetCatalog_(payload, user);
      default:             return err_("Action inconnue : " + action, "UNKNOWN");
    }
  } catch (err) {
    return err_(err.message || err, "EXCEPTION");
  } finally {
    try { lock.releaseLock(); } catch (e) {}
  }
}

function doSaveItems_(payload, user) {
  if (!Array.isArray(payload.items)) return err_("items doit être un tableau", "BAD_INPUT");
  if (payload.items.length > 500) return err_("Trop d'items (>500)", "TOO_MANY");
  var existing = readAll_("COURSES");
  var nextId = nextId_(existing);
  var now = new Date().toISOString();

  var clean = payload.items.map(function (it) {
    return {
      id: String(it.id || nextId++),
      name: String(it.name || "").slice(0, 120),
      name_derja: String(it.name_derja || "").slice(0, 120),
      qty: String(it.qty || "1").slice(0, 20),
      unit: String(it.unit || "pièce").slice(0, 20),
      price: Number(it.price) || 0,
      rayon_code: String(it.rayon_code || "EPICERIE").slice(0, 50),
      store_code: String(it.store_code || getConfig_("DEFAULT_STORE") || "CARREFOUR_MARKET").slice(0, 50),
      checked: toBool_(it.checked),
      note: String(it.note || "").slice(0, 300),
      added_by: String(it.added_by || user).slice(0, 50),
      added_at: it.added_at || now,
      checked_at: it.checked_at || (toBool_(it.checked) ? now : ""),
      updated_at: now
    };
  }).filter(function (it) { return it.name.length > 0; });

  writeAll_("COURSES", clean);
  logAction_("saveItems", { count: clean.length }, user);
  return ok_({ count: clean.length, items: clean });
}

/**
 * Sync batch (offline-first) : applique une liste d'opérations en une seule fois.
 * ops : [{type:"add", item:{...}}, {type:"update", id, updates:{}}, {type:"delete", id}, {type:"toggle", id}]
 */
function doSyncItems_(payload, user) {
  var ops = payload.ops;
  if (!Array.isArray(ops)) return err_("ops doit être un tableau", "BAD_INPUT");
  if (ops.length > 200) return err_("Trop d'opérations (>200)", "TOO_MANY");

  var rows = readAll_("COURSES");
  var results = [];
  var now = new Date().toISOString();
  var changed = false;

  ops.forEach(function (op) {
    try {
      if (op.type === "add" && op.item && op.item.name) {
        var newId = nextId_(rows);
        var auto = (!op.item.price || Number(op.item.price) === 0)
          ? lookupPrice_(op.item.name, op.item.store_code)
          : null;
        var row = {
          id: String(newId),
          name: String(op.item.name).slice(0, 120),
          name_derja: String(op.item.name_derja || "").slice(0, 120),
          qty: String(op.item.qty || "1").slice(0, 20),
          unit: String(op.item.unit || "pièce").slice(0, 20),
          price: auto ? auto.price : (Number(op.item.price) || 0),
          rayon_code: String(op.item.rayon_code || "EPICERIE").slice(0, 50),
          store_code: String(op.item.store_code || getConfig_("DEFAULT_STORE") || "CARREFOUR_MARKET").slice(0, 50),
          checked: false,
          note: String(op.item.note || "").slice(0, 300),
          added_by: String(op.item.added_by || user).slice(0, 50),
          added_at: now,
          checked_at: "",
          updated_at: now
        };
        rows.push(row);
        results.push({ ok: true, type: "add", id: row.id, item: row, auto_price: auto });
        changed = true;
      } else if (op.type === "update" && op.id) {
        for (var i = 0; i < rows.length; i++) {
          if (String(rows[i].id) === String(op.id)) {
            Object.assign(rows[i], op.updates || {});
            if (op.updates && "checked" in op.updates) {
              rows[i].checked = toBool_(op.updates.checked);
              rows[i].checked_at = rows[i].checked ? now : "";
            }
            rows[i].updated_at = now;
            results.push({ ok: true, type: "update", id: op.id, item: rows[i] });
            changed = true;
            break;
          }
        }
      } else if (op.type === "delete" && op.id) {
        var before = rows.length;
        rows = rows.filter(function (r) { return String(r.id) !== String(op.id); });
        if (rows.length < before) {
          results.push({ ok: true, type: "delete", id: op.id });
          changed = true;
        } else {
          results.push({ ok: false, type: "delete", id: op.id, error: "NOT_FOUND" });
        }
      } else if (op.type === "toggle" && op.id) {
        for (var j = 0; j < rows.length; j++) {
          if (String(rows[j].id) === String(op.id)) {
            rows[j].checked = !toBool_(rows[j].checked);
            rows[j].checked_at = rows[j].checked ? now : "";
            rows[j].updated_at = now;
            results.push({ ok: true, type: "toggle", id: op.id, checked: rows[j].checked });
            changed = true;
            break;
          }
        }
      } else {
        results.push({ ok: false, type: op.type || "?", error: "UNSUPPORTED_OP" });
      }
    } catch (e) {
      results.push({ ok: false, type: op.type, error: String(e) });
    }
  });

  if (changed) {
    writeAll_("COURSES", rows);
    logAction_("syncItems", { count: ops.length }, user);
  }
  return ok_({ results: results, items: rows });
}

function doAddItem_(payload, user) {
  var it = payload.item;
  if (!it || !it.name) return err_("item.name requis", "BAD_INPUT");
  var existing = readAll_("COURSES");
  var newId = nextId_(existing);
  var now = new Date().toISOString();
  var storeCode = String(it.store_code || getConfig_("DEFAULT_STORE") || "CARREFOUR_MARKET");

  var auto = null;
  var price = 0;
  if (!it.price || Number(it.price) === 0) {
    auto = lookupPrice_(it.name, storeCode);
    if (auto) price = auto.price;
  } else {
    price = Number(it.price);
  }

  var row = {
    id: String(newId),
    name: String(it.name).slice(0, 120),
    name_derja: String(it.name_derja || "").slice(0, 120),
    qty: String(it.qty || "1").slice(0, 20),
    unit: String(it.unit || "pièce").slice(0, 20),
    price: price,
    rayon_code: String(it.rayon_code || "EPICERIE").slice(0, 50),
    store_code: storeCode,
    checked: false,
    note: String(it.note || "").slice(0, 300),
    added_by: String(it.added_by || user).slice(0, 50),
    added_at: now,
    checked_at: "",
    updated_at: now
  };
  getSheet_("COURSES").appendRow(H.COURSES.map(function (h) { return row[h]; }));
  logAction_("addItem", { row: row, auto_price: auto }, user);
  return ok_({ item: row, auto_price: auto });
}

function doUpdateItem_(payload, user) {
  var id = payload.id;
  if (!id) return err_("id requis", "MISSING_ID");
  var sheet = getSheet_("COURSES");
  var rows = readAll_("COURSES");
  var now = new Date().toISOString();
  for (var i = 0; i < rows.length; i++) {
    if (String(rows[i].id) === String(id)) {
      Object.assign(rows[i], payload.updates || {});
      if (payload.updates && "checked" in payload.updates) {
        rows[i].checked = toBool_(payload.updates.checked);
        rows[i].checked_at = rows[i].checked ? now : "";
      }
      rows[i].updated_at = now;
      sheet.getRange(i + 2, 1, 1, H.COURSES.length).setValues([
        H.COURSES.map(function (h) { return rows[i][h] !== undefined ? rows[i][h] : ""; })
      ]);
      logAction_("updateItem", { id: id, updates: payload.updates }, user);
      return ok_({ item: rows[i] });
    }
  }
  return err_("Item introuvable", "NOT_FOUND");
}

function doDeleteItem_(payload, user) {
  var id = payload.id;
  if (!id) return err_("id requis", "MISSING_ID");
  var sheet = getSheet_("COURSES");
  var rows = readAll_("COURSES");
  for (var i = 0; i < rows.length; i++) {
    if (String(rows[i].id) === String(id)) {
      sheet.deleteRow(i + 2);
      logAction_("deleteItem", { id: id }, user);
      return ok_({ deleted: id });
    }
  }
  return err_("Item introuvable", "NOT_FOUND");
}

function doToggleItem_(payload, user) {
  var id = payload.id;
  if (!id) return err_("id requis", "MISSING_ID");
  var rows = readAll_("COURSES");
  for (var i = 0; i < rows.length; i++) {
    if (String(rows[i].id) === String(id)) {
      var checked = !toBool_(rows[i].checked);
      return doUpdateItem_({ id: id, updates: { checked: checked } }, user);
    }
  }
  return err_("Item introuvable", "NOT_FOUND");
}

function doClearChecked_(payload, user) {
  var rows = readAll_("COURSES").filter(function (r) { return !toBool_(r.checked); });
  writeAll_("COURSES", rows);
  logAction_("clearChecked", { remaining: rows.length }, user);
  return ok_({ remaining: rows.length });
}

function doAddPrix_(payload, user) {
  var p = payload.prix;
  if (!p || !p.produit_id || !p.store_code || p.price == null) {
    return err_("produit_id, store_code et price requis", "BAD_INPUT");
  }
  var existing = readAll_("PRIX_MAGASINS");
  var newId = existing.length
    ? Math.max.apply(null, existing.map(function (r) { return Number(r.id) || 0; })) + 1 : 1;
  var row = {
    id: newId,
    produit_id: Number(p.produit_id),
    store_code: String(p.store_code),
    price: Number(p.price) || 0,
    promo_price: Number(p.promo_price) || "",
    promo_label: p.promo_label || "",
    unit: p.unit || "",
    catalog_name: p.catalog_name || "",
    catalog_date: p.catalog_date || new Date().toISOString().slice(0, 10),
    active: p.active !== false
  };
  getSheet_("PRIX_MAGASINS").appendRow(H.PRIX_MAGASINS.map(function (h) { return row[h]; }));
  logAction_("addPrix", row, user);
  return ok_({ prix: row });
}

function doUpdatePrix_(payload, user) {
  var id = payload.id;
  if (!id) return err_("id requis", "MISSING_ID");
  var sheet = getSheet_("PRIX_MAGASINS");
  var rows = readAll_("PRIX_MAGASINS");
  for (var i = 0; i < rows.length; i++) {
    if (String(rows[i].id) === String(id)) {
      Object.assign(rows[i], payload.updates || {});
      sheet.getRange(i + 2, 1, 1, H.PRIX_MAGASINS.length).setValues([
        H.PRIX_MAGASINS.map(function (h) { return rows[i][h] !== undefined ? rows[i][h] : ""; })
      ]);
      logAction_("updatePrix", { id: id }, user);
      return ok_({ prix: rows[i] });
    }
  }
  return err_("Prix introuvable", "NOT_FOUND");
}

function doDeletePrix_(payload, user) {
  var id = payload.id;
  if (!id) return err_("id requis", "MISSING_ID");
  var sheet = getSheet_("PRIX_MAGASINS");
  var rows = readAll_("PRIX_MAGASINS");
  for (var i = 0; i < rows.length; i++) {
    if (String(rows[i].id) === String(id)) {
      sheet.deleteRow(i + 2);
      logAction_("deletePrix", { id: id }, user);
      return ok_({ deleted: id });
    }
  }
  return err_("Prix introuvable", "NOT_FOUND");
}

function doAddRayon_(payload, user) {
  var r = payload.rayon;
  if (!r || !r.code || !r.name_fr) return err_("code et name_fr requis", "BAD_INPUT");
  var existing = readAll_("RAYONS");
  if (existing.some(function (x) { return x.code === r.code; })) {
    return err_("Ce code rayon existe déjà", "DUPLICATE");
  }
  var row = {
    code: r.code,
    name_fr: r.name_fr,
    name_derja: r.name_derja || "",
    emoji: r.emoji || "🛒",
    order: Number(r.order) || (existing.length + 1),
    color: r.color || "#4A6728",
    keywords: r.keywords || "",
    description_fr: r.description_fr || ""
  };
  getSheet_("RAYONS").appendRow(H.RAYONS.map(function (h) { return row[h]; }));
  logAction_("addRayon", row, user);
  return ok_({ rayon: row });
}

function doAddProduit_(payload, user) {
  var p = payload.produit;
  if (!p || !p.name_fr || !p.rayon_code) return err_("name_fr et rayon_code requis", "BAD_INPUT");
  var existing = readAll_("PRODUITS");
  var newId = nextId_(existing);
  var row = {
    id: newId,
    name_fr: p.name_fr,
    name_derja: p.name_derja || "",
    rayon_code: p.rayon_code,
    unit: p.unit || "pièce",
    avg_price: Number(p.avg_price) || 0,
    keywords: p.keywords || "",
    popular: p.popular === true
  };
  getSheet_("PRODUITS").appendRow(H.PRODUITS.map(function (h) { return row[h]; }));
  logAction_("addProduit", row, user);
  return ok_({ produit: row });
}

function doAddMagasin_(payload, user) {
  var m = payload.magasin;
  if (!m || !m.code || !m.name) return err_("code et name requis", "BAD_INPUT");
  var existing = readAll_("MAGASINS");
  if (existing.some(function (x) { return x.code === m.code; })) {
    return err_("Ce code magasin existe déjà", "DUPLICATE");
  }
  var row = {
    code: m.code,
    name: m.name,
    type: m.type || "Supermarché",
    city: m.city || "",
    address: m.address || "",
    rayons_order: JSON.stringify(m.rayons_order || []),
    active: m.active !== false
  };
  getSheet_("MAGASINS").appendRow(H.MAGASINS.map(function (h) { return row[h]; }));
  logAction_("addMagasin", row, user);
  return ok_({ magasin: row });
}

function doResetCatalog_(payload, user) {
  if (payload.confirm !== "RESET") return err_("Ajoutez confirm:'RESET' pour confirmer", "CONFIRM_REQUIRED");
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  [SH.RAYONS, SH.PRODUITS, SH.MAGASINS, SH.PRIX_MAGASINS].forEach(function (name) {
    var sh = ss.getSheetByName(name);
    if (sh) ss.deleteSheet(sh);
  });
  setup();
  logAction_("resetCatalog", {}, user);
  return ok_({ reset: true });
}

function doSetConfig_(payload) {
  if (!payload.key) return err_("key requis", "BAD_INPUT");
  setConfig_(payload.key, payload.value, payload.description);
  return ok_({ key: payload.key, value: payload.value });
}

function doGetPlanning_() {
  var slots = readAll_("PLANNING");
  return ok_({ slots: slots, count: slots.length });
}

function doSavePlanning_(payload, user) {
  var slots = payload.slots;
  if (!Array.isArray(slots)) return err_("slots doit être un tableau", "BAD_INPUT");
  if (slots.length > 28) return err_("Trop de créneaux (>28)", "TOO_MANY");
  var now = new Date().toISOString();

  var clean = slots.map(function (s) {
    return {
      day: String(s.day || "").slice(0, 20),
      meal_slot: String(s.meal_slot || "").slice(0, 30),
      recipe_title: String(s.recipe_title || "").slice(0, 120),
      cuisine: String(s.cuisine || "").slice(0, 30),
      servings: Number(s.servings) || 4,
      ingredients_summary: String(s.ingredients_summary || "").slice(0, 500),
      updated_by: String(s.updated_by || user).slice(0, 50),
      updated_at: now
    };
  }).filter(function (s) { return s.day.length > 0 && s.recipe_title.length > 0; });

  writeAll_("PLANNING", clean);
  logAction_("savePlanning", { count: clean.length }, user);
  return ok_({ count: clean.length, slots: clean });
}

// ============================ MENU ACTIONS ============================

function showStats_() {
  var r = JSON.parse(doGetStats_().getContent());
  SpreadsheetApp.getUi().alert(
    "📊 Statistiques SmartCart AI v" + VERSION + "\n\n" +
    "• Articles : " + r.stats.total_items + "\n" +
    "• Cochés : " + r.stats.checked_items + "\n" +
    "• Restants : " + r.stats.remaining_items + "\n" +
    "• Budget total : " + r.stats.total_price + " " + r.stats.currency + "\n" +
    "• Budget restant : " + r.stats.remaining_price + " " + r.stats.currency
  );
}

function showToken_() {
  SpreadsheetApp.getUi().alert("🔑 Token API :\n\n" + getConfig_("API_TOKEN") +
    "\n\nÀ copier dans le frontend (API_TOKEN).");
}

function showCataloguePrix_() {
  var prix = readAll_("PRIX_MAGASINS");
  var promos = prix.filter(function (x) { return Number(x.promo_price) > 0; });
  var stores = {};
  prix.forEach(function (x) { stores[x.store_code] = (stores[x.store_code] || 0) + 1; });
  SpreadsheetApp.getUi().alert(
    "📥 Prix catalogues\n\n" +
    "• Entrées de prix : " + prix.length + "\n" +
    "• En promotion : " + promos.length + "\n" +
    "• Par magasin :\n" +
    Object.keys(stores).map(function (k) { return "  - " + k + " : " + stores[k]; }).join("\n")
  );
}

function resetCatalog_() {
  var ui = SpreadsheetApp.getUi();
  var resp = ui.alert(
    "♻️ Réinitialiser le catalogue ?",
    "Rayons, produits, magasins et prix seront supprimés et recréés. La liste de courses et l'historique sont conservés. Continuer ?",
    ui.ButtonSet.YES_NO
  );
  if (resp === ui.Button.YES) {
    doResetCatalog_({ confirm: "RESET" }, "admin");
    ui.alert("✅ Catalogue réinitialisé.");
  }
}

function showPlanning_() {
  var slots = readAll_("PLANNING");
  if (!slots.length) {
    SpreadsheetApp.getUi().alert("📅 Planning vide\n\nPlanifiez vos repas depuis l'application SmartCart pour les synchroniser ici.");
    return;
  }
  var preview = slots.slice(0, 12).map(function (s) {
    return "• " + s.day + " (" + s.meal_slot + ") : " + s.recipe_title;
  }).join("\n");
  SpreadsheetApp.getUi().alert("📅 Planning de la semaine (" + slots.length + " repas)\n\n" + preview);
}
