import apiClient from './apiClient';
import type { AbpApplicationConfigurationResponse } from '../types/abp';
import { FALLBACK_LOCALIZATION } from './fallbackLocalization';

const CULTURE_KEY = 'abp_culture';

export function getStoredCulture(): string {
  return localStorage.getItem(CULTURE_KEY) || 'tr';
}

export function setStoredCulture(culture: string): void {
  localStorage.setItem(CULTURE_KEY, culture);
}

/** Demo / offline izin matrisi fallback */
const DEFAULT_FALLBACK_POLICIES: Record<string, boolean> = {
  // Product permissions
  "Product.Products": true,
  "Product.Products.Create": true,
  "Product.Products.Update": true,
  "Product.Products.Delete": true,
  "Product.ProductCategories": true,
  "Product.ProductCategories.Create": true,
  "Product.ProductCategories.Update": true,
  "Product.ProductCategories.Delete": true,
  "Product.Settings": true,
  "Product.Settings.Manage": true,

  // Inventory permissions
  "Inventory.Ingredients": true,
  "Inventory.Ingredients.View": true,
  "Inventory.Ingredients.Create": true,
  "Inventory.Ingredients.Update": true,
  "Inventory.Ingredients.Delete": true,
  "Inventory.Suppliers": true,
  "Inventory.Suppliers.Create": true,
  "Inventory.Suppliers.Update": true,
  "Inventory.Suppliers.Delete": true,
  "Inventory.PurchaseOrders": true,
  "Inventory.PurchaseOrders.Create": true,
  "Inventory.PurchaseOrders.Update": true,
  "Inventory.PurchaseOrders.Approve": true,
  "Inventory.GoodsReceipts": true,
  "Inventory.GoodsReceipts.Create": true,
  "Inventory.OrderSuggestions": true,
  "Inventory.StockCounts": true,
  "Inventory.StockCounts.Create": true,
  "Inventory.StockCounts.Approve": true,
  "Inventory.StockTransactions": true,
  "Inventory.StockTransactions.View": true,
  "Inventory.ProductionOrders": true,
  "Inventory.ProductionOrders.Create": true,

  // Recipe permissions
  "Recipe.Recipes": true,
  "Recipe.Recipes.Create": true,
  "Recipe.Recipes.Update": true,
  "Recipe.Recipes.Delete": true,

  // Order / POS permissions
  "Order.Orders": true,
  "Order.Orders.Create": true,
  "Order.Orders.Update": true,
  "Order.Orders.Delete": true,
  "Order.Tables": true,
  "Order.Tables.Create": true,
  "Order.Tables.Update": true,
  "Order.Tables.Delete": true,
  "Restaurant.Pos": true
};

export async function fetchApplicationConfiguration(culture?: string): Promise<AbpApplicationConfigurationResponse> {
  const activeCulture = culture || getStoredCulture();

  try {
    const response = await apiClient.get<AbpApplicationConfigurationResponse>(
      '/abp/application-configuration',
      {
        headers: {
          'Accept-Language': activeCulture
        }
      }
    );

    if (response.data && response.data.localization && response.data.auth) {
      return response.data;
    }
  } catch (error) {
    console.warn('ABP application-configuration endpointine erişilemedi, fallback yapılandırması kullanılıyor:', error);
  }

  // Fallback / Offline Configuration
  const fallbackValues = FALLBACK_LOCALIZATION[activeCulture] || FALLBACK_LOCALIZATION.tr;

  return {
    auth: {
      grantedPolicies: DEFAULT_FALLBACK_POLICIES
    },
    localization: {
      currentCulture: {
        cultureName: activeCulture,
        name: activeCulture,
        displayName: activeCulture === 'en' ? 'English' : activeCulture === 'ru' ? 'Русский' : 'Türkçe',
        englishName: activeCulture === 'en' ? 'English' : activeCulture === 'ru' ? 'Russian' : 'Turkish',
        nativeName: activeCulture === 'en' ? 'English' : activeCulture === 'ru' ? 'Русский' : 'Türkçe',
        isRightToLeft: false,
        threeLetterWindowsLanguageName: activeCulture.toUpperCase(),
        twoLetterIsoLanguageName: activeCulture
      },
      languages: [
        { cultureName: 'tr', displayName: 'Türkçe', flagIcon: 'tr' },
        { cultureName: 'en', displayName: 'English', flagIcon: 'gb' },
        { cultureName: 'ru', displayName: 'Русский', flagIcon: 'ru' }
      ],
      values: fallbackValues
    },
    currentUser: {
      isAuthenticated: true,
      name: 'Admin'
    }
  };
}
