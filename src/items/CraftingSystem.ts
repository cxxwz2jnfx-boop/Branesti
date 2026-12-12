import type { InventorySystem } from '../player/InventorySystem';
import { ITEM_DB, type ItemId } from './ItemDatabase';

export type CraftStationId = 'atelier' | 'bucatarie' | 'medical';

export interface CraftingRecipe {
  id: string;
  station: CraftStationId;
  titleRo?: string;
  result: ItemId;
  resultQty?: number;
  ingredients: [ItemId, ItemId];
}

/**
 * 26 Survival Crafting, Cooking & Medical Recipes across 3 stations:
 * - Banc de Atelier (weapons, ammo, car repair, batteries, flares, lures)
 * - Plita Bucatarie (hot rations, hydration, brews)
 * - Masa Medicala & Ritual (bandages, medkits, sedatives, blessed salt, incense)
 */
export const CRAFTING_RECIPES: CraftingRecipe[] = [
  // Original 3 core recipes preserved verbatim
  { id: 'craft_torta', station: 'atelier', result: 'torta_improvizata', ingredients: ['carpa', 'canistra_benzina'] },
  { id: 'craft_sare_sfintita', station: 'medical', result: 'sare_sfintita', ingredients: ['sare', 'apa_sfintita'] },
  { id: 'craft_momeala', station: 'atelier', result: 'momeala_sonora', ingredients: ['baterie_uzata', 'conserva_goala'] },

  // Banc de Atelier (10 more -> 12 total)
  { id: 'craft_baterie_reciclata', station: 'atelier', titleRo: 'Celula AA Reincarcata', result: 'baterie_aa', resultQty: 2, ingredients: ['baterie_uzata', 'piese_upgrade'] },
  { id: 'craft_fumigena_atelier', station: 'atelier', titleRo: 'Fumigena Improvizata', result: 'fumigena', ingredients: ['conserva_goala', 'canistra_benzina'] },
  { id: 'craft_munitie_9mm', station: 'atelier', titleRo: 'Lot Cartușe 9mm (x8)', result: 'munitie_9mm', resultQty: 8, ingredients: ['piese_upgrade', 'conserva_goala'] },
  { id: 'craft_munitie_12g', station: 'atelier', titleRo: 'Cartușe Calibru 12G (x6)', result: 'munitie_12g', resultQty: 6, ingredients: ['piese_upgrade', 'baterie_uzata'] },
  { id: 'craft_munitie_ar', station: 'atelier', titleRo: 'Muniție AR 5.56 (x12)', result: 'munitie_ar', resultQty: 12, ingredients: ['piese_upgrade', 'piese_upgrade'] },
  { id: 'craft_baterie_auto', station: 'atelier', titleRo: 'Acumulator Auto Reconditionat', result: 'baterie_auto', ingredients: ['baterie_aa', 'piese_upgrade'] },
  { id: 'craft_siguranta', station: 'atelier', titleRo: 'Siguranta Panou 40A', result: 'siguranta_40a', ingredients: ['baterie_uzata', 'carpa'] },
  { id: 'craft_ranga', station: 'atelier', titleRo: 'Ranga din Fier Forjat', result: 'ranga', ingredients: ['piese_upgrade', 'siguranta_40a'] },
  { id: 'craft_lumanare', station: 'atelier', titleRo: 'Lumânare de Ceara', result: 'lumanare', resultQty: 2, ingredients: ['carpa', 'biscuiti'] },
  { id: 'craft_canistra', station: 'atelier', titleRo: 'Combustibil Filtrat', result: 'canistra_benzina', ingredients: ['apa_minerala', 'piese_upgrade'] },

  // Plita Bucatarie (7 recipes)
  { id: 'cook_ciorba_conserva', station: 'bucatarie', titleRo: 'Tocanita Caldă (Conserva x2)', result: 'conserva', resultQty: 2, ingredients: ['conserva', 'apa_minerala'] },
  { id: 'cook_ratii_biscuiti', station: 'bucatarie', titleRo: 'Pachet Ratii Teren (x2)', result: 'biscuiti', resultQty: 2, ingredients: ['biscuiti', 'apa_minerala'] },
  { id: 'cook_apa_purificata', station: 'bucatarie', titleRo: 'Apa Purificata la Foc (x2)', result: 'apa_minerala', resultQty: 2, ingredients: ['conserva_goala', 'lumanare'] },
  { id: 'cook_bere_casa', station: 'bucatarie', titleRo: 'Bere Artizanala Brănești', result: 'bere_blonda', resultQty: 2, ingredients: ['apa_minerala', 'biscuiti'] },
  { id: 'cook_ceai_calmant', station: 'bucatarie', titleRo: 'Ceai Fierbinte de Padure', result: 'calmante', ingredients: ['apa_minerala', 'tamaie'] },
  { id: 'cook_supa_sarata', station: 'bucatarie', titleRo: 'Supa Caldă Energizanta', result: 'conserva', resultQty: 2, ingredients: ['biscuiti', 'sare'] },
  { id: 'cook_tigari_rulate', station: 'bucatarie', titleRo: 'Pachet Rulat Manual', result: 'pachet_tigari', ingredients: ['carpa', 'tamaie'] },

  // Masa Medicala & Ritual (6 more -> 7 total)
  { id: 'med_bandaj_steril', station: 'medical', titleRo: 'Bandaj Steril Improvizat (x2)', result: 'bandaj', resultQty: 2, ingredients: ['carpa', 'apa_minerala'] },
  { id: 'med_trusa_completa', station: 'medical', titleRo: 'Trusă Medicală Completă', result: 'trusa_prim_ajutor', ingredients: ['bandaj', 'calmante'] },
  { id: 'med_trusa_alcool', station: 'medical', titleRo: 'Trusă de Teren cu Alcool', result: 'trusa_prim_ajutor', ingredients: ['bandaj', 'bere_blonda'] },
  { id: 'med_calmante_puternice', station: 'medical', titleRo: 'Calmante Concentrata (x2)', result: 'calmante', resultQty: 2, ingredients: ['apa_sfintita', 'biscuiti'] },
  { id: 'med_tamaie_ritual', station: 'medical', titleRo: 'Tămâie de Pustnicu (x2)', result: 'tamaie', resultQty: 2, ingredients: ['lumanare', 'sare'] },
  { id: 'med_apa_sfintita', station: 'medical', titleRo: 'Sticla Apă Sfințită', result: 'apa_sfintita', ingredients: ['apa_minerala', 'sare_sfintita'] },
];

/**
 * 3-Station Survival Crafting, Cooking & Medical System (26 recipes).
 */
export class CraftingSystem {
  public canCraft(recipe: CraftingRecipe, inv: InventorySystem): boolean {
    const [a, b] = recipe.ingredients;
    if (a === b) return inv.countItem(a) >= 2;
    return inv.countItem(a) >= 1 && inv.countItem(b) >= 1;
  }

  public craft(recipe: CraftingRecipe, inv: InventorySystem): boolean {
    if (!this.canCraft(recipe, inv)) return false;
    const [a, b] = recipe.ingredients;
    inv.consumeItem(a, 1);
    inv.consumeItem(b, 1);
    inv.addItem(recipe.result, recipe.resultQty ?? 1);
    return true;
  }

  public getRecipes(station?: CraftStationId): {
    recipe: CraftingRecipe;
    resultName: string;
    desc: string;
    ingNames: [string, string];
  }[] {
    const filtered = station ? CRAFTING_RECIPES.filter((r) => r.station === station) : CRAFTING_RECIPES;
    return filtered.map((recipe) => ({
      recipe,
      resultName: recipe.titleRo ?? ITEM_DB[recipe.result].nameRo,
      desc: ITEM_DB[recipe.result].descRo,
      ingNames: [ITEM_DB[recipe.ingredients[0]].nameRo, ITEM_DB[recipe.ingredients[1]].nameRo],
    }));
  }
}
