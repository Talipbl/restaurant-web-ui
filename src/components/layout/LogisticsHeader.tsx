import React from 'react';
import OperationalHeader from './OperationalHeader';
import {
  LOGISTICS_TABS,
  useVisibleLogisticsTabs,
  LogisticsTabsNav,
  type LogisticsTab,
} from './OperationalTabs';

export { LOGISTICS_TABS, useVisibleLogisticsTabs, LogisticsTabsNav, type LogisticsTab };

/**
 * Depo & Mal Kabul üst menüsü.
 * POS/Operasyon ve /home ekranları ile aynı ortak üst menü altyapısını (OperationalHeader) kullanır.
 */
export const LogisticsHeader: React.FC = () => {
  return <OperationalHeader mode="logistics" />;
};

export default LogisticsHeader;