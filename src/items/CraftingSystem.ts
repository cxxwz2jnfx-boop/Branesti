import type { InventorySystem } from '../player/InventorySystem';
import { ITEM_DB, type ItemId } from './ItemDatabase';

export interface CraftingRecipe {
  id: string;
  result: ItemId;
  ingredients: [ItemId, ItemId];
}

export const CRAFTING_RECIPES: CraftingRecipe[] = [
  {
    id: 'craft_torta',
    result: 'torta_improvizata',
    ingredients: ['carpa', 'canistra_benzina'],
  },
  {
    id: 'craft_sare_sfintita',
    result: 'sare_sfintita',
    ingredients: ['sare', 'apa_sfintita'],
  },
  {
    id: 'craft_momeala',
    result: 'momeala_sonora',
    ingredients: ['baterie_uzata', 'conserva_goala'],
  },
];

/**
 * Simple 2-ingredient field crafting system.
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
    inv.addItem(recipe.result, 1);
    return true;
  }

  public getRecipes(): { recipe: CraftingRecipe; resultName: string; desc: string; ingNames: [string, string] }[] {
    return CRAFTING_RECIPES.map((recipe) => ({
      recipe,
      resultName: ITEM_DB[recipe.result].nameRo,
      desc: ITEM_DB[recipe.result].descRo,
      ingNames: [ITEM_DB[recipe.ingredients[0]].nameRo, ITEM_DB[recipe.ingredients[1]].nameRo],
    }));
  }
}
