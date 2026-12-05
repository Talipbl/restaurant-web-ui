import apiClient from '../../apiClient';
import {
  orderService,
  OrderStatus,
  ServiceType,
  type OrderDto,
} from '../order/orderService';
import { businessDayService, BusinessDayStatus } from './businessDayService';
import { ingredientService, type LowStockIngredientDto } from '../inventory/ingredientService';
import { cashSessionService, type CashSessionDto } from './cashSessionService';
import { kitchenPerformanceReportService } from './kitchenPerformanceReportService';
import { isBoxEnvironment } from '../../../config/env';

export interface DashboardBusinessDayDto {
  businessDate: string;
  isOpen: boolean;
  openedAt?: string | null;
  openedByUserName?: string | null;
  dayStartHour?: number;
}

export interface DashboardKpisDto {
  openOrderCount: number;
  closedOrderCount: number;
  grossRevenue: number;
  netRevenue: number;
  averageTicketAmount: number;
  avgFiredToReadyMinutes?: number | null;
  avgReadyToDeliveredMinutes?: number | null;
  criticalStockCount: number;
  activeCashSessionCount: number;
  isCashSessionOpen: boolean;
  comparison?: {
    grossRevenueGrowthPercent?: number | null;
    orderCountGrowthPercent?: number | null;
    hasReliableBaseline: boolean;
  } | null;
}

export interface DashboardHourlySalesDto {
  hour: number;
  label: string;
  revenue: number;
  orderCount: number;
}

export interface DashboardRecentOrderDto {
  id: string;
  orderNumber: string;
  tableNumber?: string | null;
  serviceType: ServiceType;
  status: OrderStatus;
  totalAmount: number;
  creationTime: string;
}

export interface DashboardCriticalStockDto {
  ingredientId: string;
  ingredientName: string;
  currentStock: number;
  minThreshold: number;
  unitName: string;
  isDepleted: boolean;
}

export interface DashboardAlertDto {
  id: string;
  type: 'kitchen_delay' | 'unclosed_day' | 'cash_session' | 'system_alert';
  message: string;
  severity: 'warning' | 'error' | 'info';
  targetRoute?: string;
}

export interface DashboardSnapshotDto {
  businessDay: DashboardBusinessDayDto;
  kpis: DashboardKpisDto;
  hourlySales: DashboardHourlySalesDto[];
  recentOrders: DashboardRecentOrderDto[];
  criticalStocks: DashboardCriticalStockDto[];
  alerts: DashboardAlertDto[];
}

export interface DashboardPermissionsInput {
  canViewOrders?: boolean;
  canViewIngredients?: boolean;
  canViewDailyOps?: boolean;
  canViewCashSessions?: boolean;
  canViewKitchen?: boolean;
}

export interface GetDashboardSnapshotInput {
  organizationUnitId?: string;
  permissions?: DashboardPermissionsInput;
}

export const dashboardService = {
  /**
   * Şube ve aktif iş gününe ait tekil dashboard snapshot verisini getirir.
   * Yalnızca izin verilen servisleri güvenle çağırır ve oturum düşmelerini engeller.
   */
  async getSnapshot(input: GetDashboardSnapshotInput): Promise<DashboardSnapshotDto> {
    const { organizationUnitId, permissions } = input;
    const todayStr = new Date().toISOString().split('T')[0];

    // İzin kontrolleri (varsayılan: true)
    const canViewDailyOps = permissions?.canViewDailyOps ?? true;
    const canViewOrders = permissions?.canViewOrders ?? true;
    const canViewIngredients = permissions?.canViewIngredients ?? true;
    const canViewCashSessions = permissions?.canViewCashSessions ?? true;
    const canViewKitchen = permissions?.canViewKitchen ?? true;

    // Paralel güvenli veri çekimi
    const [currentDayRes, openOrdersRes, recentOrdersRes, ingredientsRes, openCashSessionsRes] =
      await Promise.allSettled([
        canViewDailyOps
          ? businessDayService.getCurrent().catch(() => null)
          : Promise.resolve(null),
        canViewOrders
          ? orderService.getList({ status: OrderStatus.Open, maxResultCount: 50 }).catch(() => ({ totalCount: 0, items: [] }))
          : Promise.resolve({ totalCount: 0, items: [] }),
        canViewOrders
          ? orderService
              .getList({
                fromDate: todayStr,
                toDate: todayStr,
                maxResultCount: 50,
              })
              .catch(() => ({ totalCount: 0, items: [] }))
          : Promise.resolve({ totalCount: 0, items: [] }),
        canViewIngredients
          ? ingredientService.getLowStock({ maxResultCount: 20 }).catch(() => ({ totalCount: 0, items: [] }))
          : Promise.resolve({ totalCount: 0, items: [] }),
        canViewCashSessions
          ? cashSessionService.getOpen().catch(() => [])
          : Promise.resolve([]),
      ]);

    const businessDayData = currentDayRes.status === 'fulfilled' ? currentDayRes.value : null;
    const isDayOpen = Number(businessDayData?.status) === BusinessDayStatus.Open;
    const businessDate = businessDayData?.businessDate || todayStr;

    // Açık ve kapalı siparişler
    const openOrders: OrderDto[] =
      openOrdersRes.status === 'fulfilled' && openOrdersRes.value?.items
        ? openOrdersRes.value.items
        : [];

    const recentOrdersData: OrderDto[] =
      recentOrdersRes.status === 'fulfilled' && recentOrdersRes.value?.items
        ? recentOrdersRes.value.items
        : [];

    const closedOrders = recentOrdersData.filter(
      (o: OrderDto) => Number(o.status) === OrderStatus.Closed
    );

    const grossRevenue = closedOrders.reduce((sum: number, o: OrderDto) => sum + (o.totalAmount || 0), 0);
    const netRevenue = closedOrders.reduce(
      (sum: number, o: OrderDto) => sum + (o.totalAmount - (o.totalTaxAmount || 0)),
      0
    );
    const orderCount = closedOrders.length;
    const averageTicket = orderCount > 0 ? grossRevenue / orderCount : 0;

    // Kritik Stoklar
    const lowStockItems: LowStockIngredientDto[] =
      ingredientsRes.status === 'fulfilled' && ingredientsRes.value?.items
        ? ingredientsRes.value.items
        : [];

    const criticalStocks: DashboardCriticalStockDto[] = lowStockItems.slice(0, 5).map((ing: LowStockIngredientDto) => {
      const current = ing.currentStock ?? 0;
      const min = ing.reorderPoint ?? 1;
      return {
        ingredientId: ing.id,
        ingredientName: ing.name,
        currentStock: current,
        minThreshold: min,
        unitName: ing.baseUnitCode || 'Birim',
        isDepleted: current <= 0,
      };
    });

    // Açık Kasa Oturumları
    const openSessions: CashSessionDto[] =
      openCashSessionsRes.status === 'fulfilled' && Array.isArray(openCashSessionsRes.value)
        ? openCashSessionsRes.value
        : [];

    // Saatlik Satış Dağılımı (08:00 - 23:00)
    const hourlyMap: Record<number, { revenue: number; orderCount: number }> = {};
    for (let h = 8; h <= 23; h++) {
      hourlyMap[h] = { revenue: 0, orderCount: 0 };
    }

    recentOrdersData.forEach((order: OrderDto) => {
      if (order.creationTime) {
        const orderHour = new Date(order.creationTime).getHours();
        if (hourlyMap[orderHour]) {
          hourlyMap[orderHour].revenue += order.totalAmount || 0;
          hourlyMap[orderHour].orderCount += 1;
        }
      }
    });

    const hourlySales: DashboardHourlySalesDto[] = Object.entries(hourlyMap).map(([h, val]) => ({
      hour: Number(h),
      label: `${String(h).padStart(2, '0')}:00`,
      revenue: val.revenue,
      orderCount: val.orderCount,
    }));

    // Son Siparişler Listesi
    const combinedOrders: DashboardRecentOrderDto[] = [
      ...openOrders.map((o: OrderDto) => ({
        id: o.id,
        orderNumber: o.id ? `#${o.id.slice(0, 6).toUpperCase()}` : '#ORD',
        tableNumber: o.tableNumber || (o.tableId ? `Masa` : null),
        serviceType: o.serviceType || ServiceType.Table,
        status: OrderStatus.Open,
        totalAmount: o.totalAmount || 0,
        creationTime: o.creationTime || new Date().toISOString(),
      })),
      ...recentOrdersData
        .filter((o: OrderDto) => Number(o.status) !== OrderStatus.Open)
        .map((o: OrderDto) => ({
          id: o.id,
          orderNumber: o.id ? `#${o.id.slice(0, 6).toUpperCase()}` : '#ORD',
          tableNumber: o.tableNumber || (o.tableId ? `Masa` : null),
          serviceType: o.serviceType || ServiceType.Table,
          status: o.status || OrderStatus.Closed,
          totalAmount: o.totalAmount || 0,
          creationTime: o.creationTime || new Date().toISOString(),
        })),
    ]
      .sort((a, b) => new Date(b.creationTime).getTime() - new Date(a.creationTime).getTime())
      .slice(0, 10);

    // Mutfak Süreleri
    let avgFiredToReady: number | null = null;
    let avgReadyToDelivered: number | null = null;
    // Mutfak performansı bulut otoritesindedir; kutunun beyaz listesinde olmadığı için orada
    // istek 404 döner. Hata yutulduğundan ekran bozulmuyordu ama her açılışta boşuna bir 404
    // üretiliyordu — kutuda kart zaten "—" gösteriyor.
    if (canViewKitchen && !isBoxEnvironment()) {
      try {
        const kitchenData = await kitchenPerformanceReportService.get({
          organizationUnitId,
          fromBusinessDate: businessDate,
          toBusinessDate: businessDate,
        });
        if (kitchenData?.overall) {
          avgFiredToReady = kitchenData.overall.averagePrepMinutes ?? null;
          avgReadyToDelivered = kitchenData.overall.averageServiceDelayMinutes ?? null;
        }
      } catch {
        // İsteğe bağlı mutfak metriği hatası yutulur
      }
    }

    // Sistem ve Operasyon Uyarıları
    const alerts: DashboardAlertDto[] = [];
    if (canViewDailyOps && !isDayOpen) {
      alerts.push({
        id: 'unclosed-day-alert',
        type: 'unclosed_day',
        message: 'Şube için aktif iş günü açık değil. Satış ve mutfak işlemleri için iş gününü açın.',
        severity: 'warning',
        targetRoute: '/daily-operations',
      });
    }

    if (canViewCashSessions && openSessions.length === 0 && isDayOpen) {
      alerts.push({
        id: 'no-cash-session-alert',
        type: 'cash_session',
        message: 'Bugün için açık bir kasa oturumu bulunmuyor.',
        severity: 'info',
        targetRoute: '/cash-sessions',
      });
    }

    if (canViewIngredients && criticalStocks.length > 0) {
      alerts.push({
        id: 'critical-stock-alert',
        type: 'system_alert',
        message: `${criticalStocks.length} hammadde kritik stok eşiğinin altında.`,
        severity: 'warning',
        targetRoute: '/ingredients',
      });
    }

    return {
      businessDay: {
        businessDate,
        isOpen: isDayOpen,
        openedAt: businessDayData?.openedAt,
        openedByUserName: businessDayData?.openedByUserName,
      },
      kpis: {
        openOrderCount: openOrders.length,
        closedOrderCount: closedOrders.length,
        grossRevenue,
        netRevenue,
        averageTicketAmount: averageTicket,
        avgFiredToReadyMinutes: avgFiredToReady,
        avgReadyToDeliveredMinutes: avgReadyToDelivered,
        criticalStockCount: lowStockItems.length,
        activeCashSessionCount: openSessions.length,
        isCashSessionOpen: openSessions.length > 0,
        comparison: null, // Veri güvenilir biçimde karşılaştırılamıyorsa yanıltıcı trend üretilmez
      },
      hourlySales,
      recentOrders: combinedOrders,
      criticalStocks,
      alerts,
    };
  },
};

export default dashboardService;
