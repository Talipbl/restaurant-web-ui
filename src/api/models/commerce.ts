/** Backend ile paylaşılan satış kanalı sözleşmesi. */
export enum SalesChannel {
  InStore = 1,
  Phone = 2,
  OnlinePlatform = 3,
}

/** Ürünün satışta stok tüketimini nasıl çözeceğini belirler. */
export enum ProductStockMode {
  Recipe = 0,
  DirectStockLink = 1,
  None = 2,
  Composite = 3,
}

export enum ModifierSelectionType {
  Single = 1,
  Multi = 2,
}

export enum CampaignDiscountType {
  Percentage = 1,
  FixedAmount = 2,
}

/** Backend [Flags] MenuDaysOfWeek değerleri. */
export enum MenuDaysOfWeek {
  None = 0,
  Monday = 1,
  Tuesday = 2,
  Wednesday = 4,
  Thursday = 8,
  Friday = 16,
  Saturday = 32,
  Sunday = 64,
  All = 127,
}
