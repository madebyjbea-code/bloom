// src/lib/nourishPrefs.js
// How Nourish should feel for this person: gentle (no numbers) or detailed,
// plus what they eat. Stored on this device only — food can be a sensitive
// topic, so none of this is sent to the server.

const KEY = 'well-nourish-prefs';

export const DEFAULT_PREFS = { mode: 'gentle', diet: 'any', avoid: [], setupDone: false };

export function loadNourishPrefs() {
  try { return { ...DEFAULT_PREFS, ...(JSON.parse(localStorage.getItem(KEY)) || {}) }; }
  catch { return { ...DEFAULT_PREFS }; }
}
export function saveNourishPrefs(p) {
  try { localStorage.setItem(KEY, JSON.stringify(p)); } catch {}
}

export const MODES = [
  { key: 'gentle',   emoji: '🌿', label: 'Gentle',   desc: 'No numbers. Just what you ate, variety and ideas.' },
  { key: 'detailed', emoji: '🔬', label: 'Detailed', desc: 'Protein, fibre, sugar and vitamin estimates.' },
];

export const DIETS = [
  { key: 'any',         label: 'I eat everything' },
  { key: 'flexitarian', label: 'Mostly plants' },
  { key: 'pescatarian', label: 'Pescatarian' },
  { key: 'vegetarian',  label: 'Vegetarian' },
  { key: 'vegan',       label: 'Vegan' },
  { key: 'no_pork',     label: 'No pork' },
  { key: 'halal',       label: 'Halal' },
];

// "Leave out of suggestions" — no reason asked, so nothing medical is stored.
export const AVOID = [
  { key: 'gluten', label: 'Gluten' },
  { key: 'dairy',  label: 'Dairy' },
  { key: 'eggs',   label: 'Eggs' },
  { key: 'nuts',   label: 'Nuts' },
  { key: 'fish',   label: 'Fish & shellfish' },
  { key: 'soy',    label: 'Soy' },
];

const RX = {
  meat:   /\b(chicken|beef|steak|mince|pork|bacon|ham|lamb|turkey|sausage|chorizo|salami|prosciutto|duck|veal|gelatin)\b/i,
  pork:   /\b(pork|bacon|ham|chorizo|salami|prosciutto|lard|pancetta)\b/i,
  fish:   /\b(fish|salmon|tuna|cod|mackerel|sardine|herring|anchov|prawn|shrimp|mussel|crab|lobster|haddock|pollock|hake|trout|oyster|scallop|squid)\w*/i,
  dairy:  /\b(milk|cheese|cheddar|feta|parmesan|mozzarella|butter|cream|yogh?urt|skyr|kefir|ricotta|ghee|whey)\b/i,
  eggs:   /\beggs?\b/i,
  honey:  /\bhoney\b/i,
  alcohol:/\b(wine|beer|rum|brandy|vodka|sake|mirin)\b/i,
  gluten: /\b(wheat|flour|bread|pasta|spaghetti|noodle|couscous|barley|rye|spelt|bulgur|seitan|tortilla|pita|cracker|breadcrumb|soy sauce)\w*/i,
  nuts:   /\b(almond|cashew|walnut|pecan|hazelnut|pistachio|macadamia|brazil nut|peanut|nut butter)\w*/i,
  soy:    /\b(soy|soya|tofu|tempeh|edamame|miso)\w*/i,
};

function blocked(prefs) {
  const out = new Set(prefs.avoid || []);
  switch (prefs.diet) {
    case 'pescatarian': out.add('meat'); break;
    case 'vegetarian':  out.add('meat'); out.add('fish'); break;
    case 'vegan':       ['meat', 'fish', 'dairy', 'eggs', 'honey'].forEach((k) => out.add(k)); break;
    case 'no_pork':     out.add('pork'); break;
    case 'halal':       out.add('pork'); out.add('alcohol'); break;
    default: break;
  }
  return [...out];
}

// Does a single food or ingredient name fit this person's diet?
// Plant versions that look like dairy words ("coconut milk", "butter beans").
const PLANT_DAIRY = /\b(coconut|oat|almond|soy|soya|rice|cashew|plant|vegan|hemp|pea)[ -]?(milk|cream|yog\w*|butter|cheese|drink)\b|\b(butter ?beans?|peanut butter|nut butter|cocoa butter|apple butter)\b/gi;

export function foodFits(name, prefs) {
  const n = String(name || '');
  return !blocked(prefs).some((k) => RX[k] && RX[k].test(k === 'dairy' ? n.replace(PLANT_DAIRY, '') : n));
}

function ingredientNames(r) {
  if (Array.isArray(r.ingredients) && r.ingredients.length) return r.ingredients.map((i) => i.name || i);
  if (Array.isArray(r.ingredient_amounts) && r.ingredient_amounts.length) return r.ingredient_amounts.map((i) => i.name || i);
  return r.ingredient_names || [];
}

// Does a recipe fit? Checks the title and every ingredient.
export function recipeFits(recipe, prefs) {
  if (!recipe) return false;
  if (prefs.diet === 'any' && !(prefs.avoid || []).length) return true;
  return [recipe.name || recipe.title || '', ...ingredientNames(recipe)].every((n) => foodFits(n, prefs));
}

// Food-group chips adjusted to the diet (renamed or hidden).
export function categoriesFor(categories, prefs) {
  const b = new Set(blocked(prefs));
  return categories
    .filter((c) => !(c.key === 'oily_fish' && b.has('fish')))
    .filter((c) => !(c.key === 'meat_fish_eggs' && b.has('meat') && b.has('fish') && b.has('eggs')))
    .map((c) => {
      if (c.key === 'meat_fish_eggs') {
        const parts = [!b.has('meat') && 'Meat', !b.has('fish') && 'Fish', !b.has('eggs') && 'Eggs'].filter(Boolean);
        return { ...c, name: parts.length === 1 ? parts[0] : parts.slice(0, -1).join(', ') + ' & ' + parts.slice(-1), emoji: b.has('meat') ? (b.has('fish') ? '🥚' : '🐟') : c.emoji };
      }
      if (c.key === 'dairy' && b.has('dairy')) return { ...c, name: 'Dairy alternatives' };
      return c;
    });
}

// Meal "how did it feel" options. Gentle mode drops the red/processed framing
// and rewards logging itself rather than the kind of food.
export const GENTLE_QUALITY = [
  { key: 'whole',     emoji: '🌱', label: 'Mostly fresh',  color: '#5a7a5a', bg: '#f0f7f0', border: '#8aad8a', coins: 5 },
  { key: 'mixed',     emoji: '🌗', label: 'A bit of both', color: '#7a6a3a', bg: '#fbf7ea', border: '#d8c98a', coins: 5 },
  { key: 'processed', emoji: '🥡', label: 'Quick & easy',  color: '#6a5a7e', bg: '#f4f1f8', border: '#c3b6d6', coins: 5 },
  { key: 'skipped',   emoji: '⏭',  label: 'Skipped',       color: '#aaa',    bg: '#f7f7f7', border: '#ddd',    coins: 0 },
];
