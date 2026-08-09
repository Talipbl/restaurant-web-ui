import apiClient, { BASE_API_URL } from './apiClient';
import type { AbpApplicationConfigurationResponse, LocalizationConfig } from '../types/abp';

const CULTURE_KEY = 'abp_culture';

export function getStoredCulture(): string {
  return localStorage.getItem(CULTURE_KEY) || 'tr';
}

export function setStoredCulture(culture: string): void {
  localStorage.setItem(CULTURE_KEY, culture);
}

/** TR, EN, RU fallback dil kaynakları */
const FALLBACK_LOCALIZATION: Record<string, LocalizationConfig['values']> = {
  tr: {
    Product: {
      "Menu:Product": "Ürün",
      "Permission:Product": "Ürün",
      "Permission:Products": "Ürünler",
      "Permission:ProductCategories": "Ürün Kategorileri",
      "ProductCategories": "Ürün Kategorileri",
      "NewProductCategory": "Yeni Kategori",
      "EditProductCategory": "Kategori Düzenle",
      "Products": "Ürünler",
      "NewProduct": "Yeni Ürün",
      "EditProduct": "Ürün Düzenle",
      "NoProductCategoriesFound": "Ürün kategorisi bulunamadı.",
      "NoProductsFound": "Ürün bulunamadı.",
      "SearchByNameOrCode": "Ad veya koda göre ara",
      "InMenu": "Menüde",
      "ProductSettings": "Ürün Ayarları",
      "Category": "Kategori",
      "SelectCategory": "Kategori seçin",
      "Price": "Fiyat",
      "Unit": "Birim",
      "Code": "Kod",
      "Description": "Açıklama",
      "DisplayOrder": "Sıra",
      "ColorCode": "Renk",
      "IconUrl": "İkon URL"
    },
    Inventory: {
      "Menu:Inventory": "Envanter",
      "Permission:Inventory": "Envanter",
      "Permission:Ingredients": "Malzemeler",
      "Ingredients": "Malzemeler",
      "NewIngredient": "Yeni Malzeme",
      "EditIngredient": "Malzeme Düzenle",
      "NoIngredientsFound": "Malzeme bulunamadı.",
      "CostPerUnit": "Birim Maliyet",
      "MinStockLevel": "Min. Stok Seviyesi",
      "CurrentStock": "Mevcut Stok",
      "Supplier": "Tedarikçi",
      "StorageCondition": "Depolama Koşulu",
      "CriticalStockAlert": "Kritik Stok Uyarısı",
      "SearchIngredients": "Malzeme ara..."
    },
    Recipe: {
      "Menu:Recipe": "Reçete",
      "Permission:Recipe": "Reçete",
      "Permission:Recipes": "Reçeteler",
      "Recipes": "Reçeteler",
      "NewRecipe": "Yeni Reçete",
      "EditRecipe": "Reçete Düzenle",
      "NoRecipesFound": "Reçete bulunamadı.",
      "PreparationTime": "Hazırlama Süresi (dk)",
      "ServingSize": "Porsiyon Miktarı",
      "TotalCost": "Toplam Maliyet",
      "ProfitMargin": "Kâr Marjı",
      "TargetPrice": "Hedef Satış Fiyatı",
      "IngredientsList": "Malzeme Listesi",
      "AddIngredient": "Malzeme Ekle",
      "Quantity": "Miktar",
      "WastePercentage": "Fire Oranı (%)"
    },
    Order: {
      "Menu:Order": "Sipariş / POS",
      "Permission:Order": "Sipariş",
      "PosTerminal": "POS Terminali",
      "Tables": "Masalar",
      "ActiveOrders": "Aktif Siparişler",
      "NewOrder": "Yeni Sipariş",
      "Cart": "Sepet",
      "TotalAmount": "Toplam Tutar",
      "Checkout": "Ödeme Al",
      "PaymentMethod": "Ödeme Yöntemi",
      "Cash": "Nakit",
      "CreditCard": "Kredi Kartı",
      "OrderSummary": "Sipariş Özeti",
      "TableNumber": "Masa No",
      "CompleteOrder": "Siparişi Tamamla",
      "EmptyCart": "Sepetiniz boş"
    },
    Shared: {
      "Name": "Ad",
      "Code": "Kod",
      "Description": "Açıklama",
      "Status": "Durum",
      "Active": "Aktif",
      "Passive": "Pasif",
      "Actions": "İşlemler",
      "Save": "Kaydet",
      "Cancel": "İptal",
      "Edit": "Düzenle",
      "Delete": "Sil",
      "Search": "Ara",
      "Filter": "Filtre",
      "All": "Tümü",
      "Clear": "Temizle",
      "Yes": "Evet",
      "No": "Hayır",
      "AreYouSureToDelete": "Bu kaydı silmek istediğinize emin misiniz?",
      "SuccessfullyDeleted": "Başarıyla silindi.",
      "SuccessfullySaved": "Başarıyla kaydedildi.",
      "UnexpectedErrorOccurred": "Beklenmeyen bir hata oluştu.",
      "Login": "Giriş Yap",
      "Logout": "Çıkış Yap",
      "Welcome": "Hoş Geldiniz",
      "Username": "Kullanıcı Adı",
      "Password": "Şifre",
      "Tenant": "Kiracı (Tenant)",
      "RememberMe": "Beni Hatırla",
      "SelectedCount": "{0} seçili"
    }
  },
  en: {
    Product: {
      "Menu:Product": "Product",
      "Permission:Product": "Product",
      "Permission:Products": "Products",
      "Permission:ProductCategories": "Product Categories",
      "ProductCategories": "Product Categories",
      "NewProductCategory": "New Category",
      "EditProductCategory": "Edit Category",
      "Products": "Products",
      "NewProduct": "New Product",
      "EditProduct": "Edit Product",
      "NoProductCategoriesFound": "No product categories found.",
      "NoProductsFound": "No products found.",
      "SearchByNameOrCode": "Search by name or code",
      "InMenu": "In Menu",
      "ProductSettings": "Product Settings",
      "Category": "Category",
      "SelectCategory": "Select category",
      "Price": "Price",
      "Unit": "Unit",
      "Code": "Code",
      "Description": "Description",
      "DisplayOrder": "Order",
      "ColorCode": "Color",
      "IconUrl": "Icon URL"
    },
    Inventory: {
      "Menu:Inventory": "Inventory",
      "Permission:Inventory": "Inventory",
      "Permission:Ingredients": "Ingredients",
      "Ingredients": "Ingredients",
      "NewIngredient": "New Ingredient",
      "EditIngredient": "Edit Ingredient",
      "NoIngredientsFound": "No ingredients found.",
      "CostPerUnit": "Cost Per Unit",
      "MinStockLevel": "Min Stock Level",
      "CurrentStock": "Current Stock",
      "Supplier": "Supplier",
      "StorageCondition": "Storage Condition",
      "CriticalStockAlert": "Critical Stock Alert",
      "SearchIngredients": "Search ingredients..."
    },
    Recipe: {
      "Menu:Recipe": "Recipe",
      "Permission:Recipe": "Recipe",
      "Permission:Recipes": "Recipes",
      "Recipes": "Recipes",
      "NewRecipe": "New Recipe",
      "EditRecipe": "Edit Recipe",
      "NoRecipesFound": "No recipes found.",
      "PreparationTime": "Preparation Time (min)",
      "ServingSize": "Serving Size",
      "TotalCost": "Total Cost",
      "ProfitMargin": "Profit Margin",
      "TargetPrice": "Target Selling Price",
      "IngredientsList": "Ingredients List",
      "AddIngredient": "Add Ingredient",
      "Quantity": "Quantity",
      "WastePercentage": "Waste %"
    },
    Order: {
      "Menu:Order": "Orders / POS",
      "Permission:Order": "Orders",
      "PosTerminal": "POS Terminal",
      "Tables": "Tables",
      "ActiveOrders": "Active Orders",
      "NewOrder": "New Order",
      "Cart": "Cart",
      "TotalAmount": "Total Amount",
      "Checkout": "Checkout",
      "PaymentMethod": "Payment Method",
      "Cash": "Cash",
      "CreditCard": "Credit Card",
      "OrderSummary": "Order Summary",
      "TableNumber": "Table No",
      "CompleteOrder": "Complete Order",
      "EmptyCart": "Your cart is empty"
    },
    Shared: {
      "Name": "Name",
      "Code": "Code",
      "Description": "Description",
      "Status": "Status",
      "Active": "Active",
      "Passive": "Passive",
      "Actions": "Actions",
      "Save": "Save",
      "Cancel": "Cancel",
      "Edit": "Edit",
      "Delete": "Delete",
      "Search": "Search",
      "Filter": "Filter",
      "All": "All",
      "Clear": "Clear",
      "Yes": "Yes",
      "No": "No",
      "AreYouSureToDelete": "Are you sure you want to delete this record?",
      "SuccessfullyDeleted": "Successfully deleted.",
      "SuccessfullySaved": "Successfully saved.",
      "UnexpectedErrorOccurred": "An unexpected error occurred.",
      "Login": "Log In",
      "Logout": "Log Out",
      "Welcome": "Welcome",
      "Username": "Username",
      "Password": "Password",
      "Tenant": "Tenant",
      "RememberMe": "Remember Me",
      "SelectedCount": "{0} selected"
    }
  },
  ru: {
    Product: {
      "Menu:Product": "Товар",
      "Permission:Product": "Товары",
      "Permission:Products": "Товары",
      "Permission:ProductCategories": "Категории товаров",
      "ProductCategories": "Категории товаров",
      "NewProductCategory": "Новая категория",
      "EditProductCategory": "Редактировать категорию",
      "Products": "Товары",
      "NewProduct": "Новый товар",
      "EditProduct": "Редактировать товар",
      "NoProductCategoriesFound": "Категории товаров не найдены.",
      "NoProductsFound": "Товары не найдены.",
      "SearchByNameOrCode": "Поиск по названию или коду",
      "InMenu": "В меню",
      "ProductSettings": "Настройки товаров",
      "Category": "Категория",
      "SelectCategory": "Выберите категорию",
      "Price": "Цена",
      "Unit": "Единица",
      "Code": "Код",
      "Description": "Описание",
      "DisplayOrder": "Порядок",
      "ColorCode": "Цвет",
      "IconUrl": "URL иконки"
    },
    Inventory: {
      "Menu:Inventory": "Инвентарь",
      "Permission:Inventory": "Инвентарь",
      "Permission:Ingredients": "Ингредиенты",
      "Ingredients": "Ингредиенты",
      "NewIngredient": "Новый ингредиент",
      "EditIngredient": "Редактировать ингредиент",
      "NoIngredientsFound": "Ингредиенты не найдены.",
      "CostPerUnit": "Себестоимость",
      "MinStockLevel": "Мин. остаток",
      "CurrentStock": "Текущий остаток",
      "Supplier": "Поставщик",
      "StorageCondition": "Условия хранения",
      "CriticalStockAlert": "Критический остаток",
      "SearchIngredients": "Поиск ингредиентов..."
    },
    Recipe: {
      "Menu:Recipe": "Рецепты",
      "Permission:Recipe": "Рецепты",
      "Permission:Recipes": "Рецепты",
      "Recipes": "Рецепты",
      "NewRecipe": "Новый рецепт",
      "EditRecipe": "Редактировать рецепт",
      "NoRecipesFound": "Рецепты не найдены.",
      "PreparationTime": "Время приготовления (мин)",
      "ServingSize": "Размер порции",
      "TotalCost": "Общая стоимость",
      "ProfitMargin": "Маржа прибыли",
      "TargetPrice": "Целевая цена",
      "IngredientsList": "Список ингредиентов",
      "AddIngredient": "Добавить ингредиент",
      "Quantity": "Количество",
      "WastePercentage": "Процент потерь %"
    },
    Order: {
      "Menu:Order": "Заказы / POS",
      "Permission:Order": "Заказы",
      "PosTerminal": "POS Терминал",
      "Tables": "Столы",
      "ActiveOrders": "Активные заказы",
      "NewOrder": "Новый заказ",
      "Cart": "Корзина",
      "TotalAmount": "Итоговая сумма",
      "Checkout": "Оплатить",
      "PaymentMethod": "Способ оплаты",
      "Cash": "Наличные",
      "CreditCard": "Банковская карта",
      "OrderSummary": "Сводка заказа",
      "TableNumber": "Стол №",
      "CompleteOrder": "Завершить заказ",
      "EmptyCart": "Ваша корзина пуста"
    },
    Shared: {
      "Name": "Название",
      "Code": "Код",
      "Description": "Описание",
      "Status": "Статус",
      "Active": "Активный",
      "Passive": "Неактивный",
      "Actions": "Действия",
      "Save": "Сохранить",
      "Cancel": "Отмена",
      "Edit": "Редактировать",
      "Delete": "Удалить",
      "Search": "Поиск",
      "Filter": "Фильтр",
      "All": "Все",
      "Clear": "Очистить",
      "Yes": "Да",
      "No": "Нет",
      "AreYouSureToDelete": "Вы уверены, что хотите удалить эту запись?",
      "SuccessfullyDeleted": "Успешно удалено.",
      "SuccessfullySaved": "Успешно сохранено.",
      "UnexpectedErrorOccurred": "Произошла непредвиденная ошибка.",
      "Login": "Войти",
      "Logout": "Выйти",
      "Welcome": "Добро пожаловать",
      "Username": "Имя пользователя",
      "Password": "Пароль",
      "Tenant": "Арендатор (Tenant)",
      "RememberMe": "Запомнить меня",
      "SelectedCount": "Выбрано: {0}"
    }
  }
};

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
      `${BASE_API_URL}/api/abp/application-configuration`,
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
