export const hostQueryKeys = {
  all: ["host"] as const,
  quotaUsage: () => [...hostQueryKeys.all, "quota-usage"] as const,
  moduleAdoption: () => [...hostQueryKeys.all, "module-adoption"] as const,
  settings: () => [...hostQueryKeys.all, "settings"] as const,
  emailSettings: () => [...hostQueryKeys.all, "settings", "email"] as const,
  timeZoneSettings: () => [...hostQueryKeys.all, "settings", "timezone"] as const,
};
