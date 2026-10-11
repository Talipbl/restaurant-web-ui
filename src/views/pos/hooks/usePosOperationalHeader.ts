import { useMemo } from 'react';
import { useLocalization } from '../../../context/AbpContext';
import { useSetOperationalHeader } from '../../../components/layout/OperationalHeaderContext';
import { ServiceType, type TableDto } from '../../../api/services';
import { type ActiveOrder, formatTableLabel } from '../types';

export function usePosOperationalHeader(
  currentOrder: ActiveOrder | null | undefined,
  selectedServiceType: ServiceType,
  tables: TableDto[]
) {
  const { l } = useLocalization();

  const operationalHeaderInfo = useMemo(() => {
    if (!currentOrder) return null;
    const serviceType = currentOrder.isDraft ? selectedServiceType : currentOrder.serviceType;
    const orderState = currentOrder.isDraft ? l('PosHeaderDraft', 'Yeni sipariş') : l('PosHeaderOpenOrder', 'Açık sipariş');
    let title = '';
    let subtitle = orderState;

    if (serviceType === ServiceType.Table) {
      title = currentOrder.tableNumber ? formatTableLabel(currentOrder.tableNumber, l('Table', 'Masa')) : l('TableService', 'Masa Servisi');
      const tableObj = tables.find((t) => t.id === currentOrder.tableId);
      const section = tableObj?.zone || l('MainDiningRoom', 'Salon');
      const capacity = tableObj?.capacity ? ` · ${tableObj.capacity} ${l('Guests', 'kişi')}` : '';
      subtitle = `${section}${capacity}`;
    } else if (serviceType === ServiceType.Takeout) {
      title = `${l('Takeout', 'Gel-Al')} ${currentOrder.orderNumber ?? ''}`.trim();
    } else {
      title = `${l('Delivery', 'Paket')} ${currentOrder.orderNumber ?? ''}`.trim();
    }
    return { title, subtitle };
  }, [currentOrder, selectedServiceType, tables, l]);

  useSetOperationalHeader(operationalHeaderInfo);
}

export default usePosOperationalHeader;
