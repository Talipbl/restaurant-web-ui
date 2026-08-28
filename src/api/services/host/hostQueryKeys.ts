export const hostQueryKeys = {
  all: ["host"] as const,
  quotaUsage: () => [...hostQueryKeys.all, "quota-usage"] as const,
  moduleAdoption: () => [...hostQueryKeys.all, "module-adoption"] as const,
};
