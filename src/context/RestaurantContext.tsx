import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import {
  organizationUnitService,
  type OrganizationUnitLookupDto,
  type OrganizationUnitContextDto,
} from '../api/services/shared/organizationUnitService';
import queryClient from '../api/queryClient';

interface RestaurantContextType {
  currentOuId: string | null;
  currentOu: OrganizationUnitLookupDto | null;
  accessibleOus: OrganizationUnitLookupDto[];
  loading: boolean;
  isBranchSelected: boolean;
  selectBranch: (ouId: string) => Promise<void>;
  clearBranch: () => Promise<void>;
  refreshBranchContext: () => Promise<void>;
}

const RestaurantContext = createContext<RestaurantContextType | undefined>(undefined);

export const RestaurantProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [contextData, setContextData] = useState<OrganizationUnitContextDto | null>(null);
  const [loading, setLoading] = useState(true);

  const loadContext = useCallback(async () => {
    setLoading(true);
    try {
      organizationUnitService.resetContextCache();
      const data = await organizationUnitService.getContext();
      setContextData(data);
    } catch (err) {
      console.warn('RestaurantProvider: OU context okunamadı', err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadContext();
  }, [loadContext]);

  const accessibleOus = contextData?.accessibleOrganizationUnits || [];
  const storedOuId = localStorage.getItem('__ou_id');

  const currentOuId =
    contextData?.currentOrganizationUnitId ||
    storedOuId ||
    null;

  const currentOu =
    accessibleOus.find((o) => o.id === currentOuId) ||
    (currentOuId
      ? {
          id: currentOuId,
          displayName: contextData?.currentOrganizationUnitDisplayName || 'Seçili Şube',
        }
      : null);

  const isBranchSelected = !!currentOuId;

  const selectBranch = useCallback(
    async (ouId: string) => {
      await organizationUnitService.setCurrentOrganizationUnit(ouId);
      queryClient.resetQueries();
      window.location.reload();
    },
    []
  );

  const clearBranch = useCallback(async () => {
    await organizationUnitService.clearCurrentOrganizationUnit();
    queryClient.resetQueries();
    window.location.reload();
  }, []);

  return (
    <RestaurantContext.Provider
      value={{
        currentOuId,
        currentOu,
        accessibleOus,
        loading,
        isBranchSelected,
        selectBranch,
        clearBranch,
        refreshBranchContext: loadContext,
      }}
    >
      {children}
    </RestaurantContext.Provider>
  );
};

export const useRestaurant = () => {
  const context = useContext(RestaurantContext);
  if (!context) {
    throw new Error('useRestaurant must be used within a RestaurantProvider');
  }
  return context;
};

export default RestaurantContext;
