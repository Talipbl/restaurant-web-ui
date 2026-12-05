import React, { useEffect, useState } from 'react';
import { LockKeyhole } from 'lucide-react';
import { branchOperationService, type FrozenBranchWarningDto } from '../../api/services';
import { useRestaurant } from '../../context/RestaurantContext';
import { useLocalization } from '../../context/AbpContext';

/** Visible reminder that the backend is rejecting stock-affecting operations for this branch. */
const BranchFreezeAlert: React.FC = () => {
  const { currentOuId, isBranchSelected } = useRestaurant();
  const { l } = useLocalization();
  const [frozenBranch, setFrozenBranch] = useState<FrozenBranchWarningDto | null>(null);

  useEffect(() => {
    let active = true;

    if (!isBranchSelected || !currentOuId) {
      setFrozenBranch(null);
      return () => { active = false; };
    }

    const load = async () => {
      try {
        const branches = await branchOperationService.getFrozenBranches();
        if (active) {
          setFrozenBranch(branches.find((branch) => branch.organizationUnitId === currentOuId) || null);
        }
      } catch {
        // The warning is advisory. Business operations remain protected by the API.
        if (active) setFrozenBranch(null);
      }
    };

    void load();
    const intervalId = window.setInterval(load, 60_000);
    return () => {
      active = false;
      window.clearInterval(intervalId);
    };
  }, [currentOuId, isBranchSelected]);

  if (!frozenBranch) return null;

  const frozenSince = frozenBranch.frozenAt
    ? new Date(frozenBranch.frozenAt).toLocaleString('tr-TR')
    : undefined;

  return (
    <div className="mx-5 mt-4 flex items-start gap-3 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-amber-950 shadow-sm" role="alert">
      <LockKeyhole size={18} className="mt-0.5 shrink-0 text-amber-700" />
      <div className="text-xs leading-relaxed">
        <strong className="block">{l('BranchFrozenTitle', 'Şube stok sayımı nedeniyle donduruldu.')}</strong>
        <span>
          {l('BranchFrozenDetail', 'Stok hareketi, mal kabul, transfer, üretim ve yeni satış işlemleri geçici olarak yapılamaz. Mevcut adisyonların ödeme ve kapatma işlemleri devam eder.')}
          {frozenSince ? ` ${l('FrozenTime', 'Dondurma zamanı')}: ${frozenSince}.` : ''}
        </span>
      </div>
    </div>
  );
};

export default BranchFreezeAlert;
