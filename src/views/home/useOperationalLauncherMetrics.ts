import { useQuery } from '@tanstack/react-query';
import { useRestaurant } from '../../context/RestaurantContext';
import { useLocalization } from '../../context/AbpContext';
import { businessDayService, BusinessDayStatus } from '../../api/services/shared/businessDayService';
import { cashSessionService, CashSessionStatus } from '../../api/services/shared/cashSessionService';
import { orderService, OrderStatus, ServiceType, OrderLineStatus } from '../../api/services/order/orderService';
import { tableService } from '../../api/services/order/tableService';
import { parseApiError } from '../../utils/apiErrorHandler';

export interface OperationalMetrics {
  // 1. İş Günü
  businessDay: {
    isOpen: boolean;
    openedAtTime: string | null;
    hasError: boolean;
  };
  // 2. Kasa Oturumu
  cashSession: {
    isOpen: boolean;
    sessionName: string | null;
    hasError: boolean;
  };
  // 3. Açık Adisyon
  openOrders: {
    count: number | null;
    hasError: boolean;
  };
  // 4. Mutfakta Bekleyen
  kitchenPending: {
    count: number | null;
    hasError: boolean;
  };
  // 5. Paket Sipariş
  deliveryPending: {
    count: number | null;
    hasError: boolean;
  };
  // 6. Masa Doluluğu
  tableOccupancy: {
    occupiedCount: number | null;
    totalCount: number | null;
    hasError: boolean;
  };
  isLoading: boolean;
}

const POLLING_INTERVAL_MS = 20_000; // 20 saniye

export function useOperationalLauncherMetrics(): OperationalMetrics {
  const { currentOuId, isBranchSelected } = useRestaurant();
  const { l } = useLocalization();

  // 1. İş Günü Sorgusu
  const businessDayQuery = useQuery({
    queryKey: ['operational', 'business-day', currentOuId],
    queryFn: async () => {
      try {
        return await businessDayService.getCurrent();
      } catch (error) {
        const parsed = parseApiError(error);
        console.error('businessDayService.getCurrent hatası:', parsed);
        throw error;
      }
    },
    enabled: isBranchSelected,
    refetchInterval: POLLING_INTERVAL_MS,
    refetchIntervalInBackground: false,
    retry: 1,
  });

  // 2. Kasa Oturumu Sorgusu
  const cashSessionQuery = useQuery({
    queryKey: ['operational', 'cash-session', currentOuId],
    queryFn: async () => {
      try {
        return await cashSessionService.getCurrent();
      } catch (error) {
        const parsed = parseApiError(error);
        console.error('cashSessionService.getCurrent hatası:', parsed);
        throw error;
      }
    },
    enabled: isBranchSelected,
    refetchInterval: POLLING_INTERVAL_MS,
    refetchIntervalInBackground: false,
    retry: 1,
  });

  // 3. Açık Siparişler ve Mutfak Kuyruğu Sorgusu
  const openOrdersQuery = useQuery({
    queryKey: ['operational', 'open-orders', currentOuId],
    queryFn: async () => {
      try {
        const res = await orderService.getList({
          status: OrderStatus.Open,
          maxResultCount: 200,
        });
        return res.items || [];
      } catch (error) {
        const parsed = parseApiError(error);
        console.error('orderService.getList(Open) hatası:', parsed);
        throw error;
      }
    },
    enabled: isBranchSelected,
    refetchInterval: POLLING_INTERVAL_MS,
    refetchIntervalInBackground: false,
    retry: 1,
  });

  // 4. Masa Listesi Sorgusu
  const tablesQuery = useQuery({
    queryKey: ['operational', 'tables', currentOuId],
    queryFn: async () => {
      try {
        const res = await tableService.getList({
          maxResultCount: 1000,
        });
        return res.items || [];
      } catch (error) {
        const parsed = parseApiError(error);
        console.error('tableService.getList hatası:', parsed);
        throw error;
      }
    },
    enabled: isBranchSelected,
    refetchInterval: POLLING_INTERVAL_MS,
    refetchIntervalInBackground: false,
    retry: 1,
  });

  // ── 1. İş Günü Metriği ──
  const currentBusinessDay = businessDayQuery.data;
  const isBusinessDayOpen = Boolean(
    currentBusinessDay && (currentBusinessDay.status === BusinessDayStatus.Open || currentBusinessDay.status === 1)
  );
  let businessDayTime: string | null = null;
  if (isBusinessDayOpen && currentBusinessDay?.openedAt) {
    try {
      const date = new Date(currentBusinessDay.openedAt);
      if (!Number.isNaN(date.getTime())) {
        businessDayTime = date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
      }
    } catch {
      businessDayTime = null;
    }
  }

  // ── 2. Kasa Oturumu Metriği ──
  const currentCashSession = cashSessionQuery.data;
  const isCashSessionOpen = Boolean(
    currentCashSession && (currentCashSession.status === CashSessionStatus.Open || currentCashSession.status === 1)
  );
  const sessionName = isCashSessionOpen ? (currentCashSession?.cashierUserName || l('CashRegister1', 'Kasa 1')) : null;

  // ── 3. Açık Adisyon & 4. Mutfak & 5. Paket Sipariş Sayıları ──
  const ordersList = openOrdersQuery.data;
  const openOrdersCount = ordersList ? ordersList.length : null;

  let kitchenPendingCount: number | null = null;
  let deliveryPendingCount: number | null = null;

  if (ordersList) {
    // Mutfakta bekleyen / hazırlanan ürün satırları
    let inKitchenCount = 0;
    for (const order of ordersList) {
      if (order.lines && Array.isArray(order.lines)) {
        for (const line of order.lines) {
          if (line.status === OrderLineStatus.InKitchen || line.status === OrderLineStatus.New) {
            inKitchenCount += line.quantity || 1;
          }
        }
      }
    }
    kitchenPendingCount = inKitchenCount;

    // Bekleyen paket siparişler
    deliveryPendingCount = ordersList.filter(
      (o) => o.serviceType === ServiceType.Delivery
    ).length;
  }

  // ── 6. Masa Doluluğu Metriği ──
  const tablesList = tablesQuery.data;
  const totalTables = tablesList ? tablesList.length : null;
  const occupiedTables = tablesList ? tablesList.filter((t) => t.isOccupied).length : null;

  return {
    businessDay: {
      isOpen: isBusinessDayOpen,
      openedAtTime: businessDayTime,
      hasError: businessDayQuery.isError,
    },
    cashSession: {
      isOpen: isCashSessionOpen,
      sessionName,
      hasError: cashSessionQuery.isError,
    },
    openOrders: {
      count: openOrdersCount,
      hasError: openOrdersQuery.isError,
    },
    kitchenPending: {
      count: kitchenPendingCount,
      hasError: openOrdersQuery.isError,
    },
    deliveryPending: {
      count: deliveryPendingCount,
      hasError: openOrdersQuery.isError,
    },
    tableOccupancy: {
      occupiedCount: occupiedTables,
      totalCount: totalTables,
      hasError: tablesQuery.isError,
    },
    isLoading:
      businessDayQuery.isLoading ||
      cashSessionQuery.isLoading ||
      openOrdersQuery.isLoading ||
      tablesQuery.isLoading,
  };
}

export default useOperationalLauncherMetrics;
