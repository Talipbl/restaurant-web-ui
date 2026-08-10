import { QueryClient } from '@tanstack/react-query';

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 1000 * 60 * 5, // 5 dakika önbellek süresi
      gcTime: 1000 * 60 * 15,    // 15 dakika bellek süresi
      refetchOnWindowFocus: false,
      retry: 1,
    },
  },
});

export default queryClient;
