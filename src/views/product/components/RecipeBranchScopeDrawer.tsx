import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  Building2,
  CheckCircle2,
  AlertTriangle,
  Search,
  Check,
  X,
  Loader2,
  Globe,
  Store,
  Layers,
  ArrowUpRight,
  ArrowDownRight,
  Minus,
  Info,
  ShieldCheck,
} from 'lucide-react';
import {
  organizationUnitService,
  type OrganizationUnitLookupDto,
} from '../../../api/services';
import { recipeService } from '../../../api/services/product/recipeService';
import Drawer from '../../../components/common/Drawer';
import ConfirmDialog from '../../../components/common/ConfirmDialog';
import { parseApiError } from '../../../utils/apiErrorHandler';
import { useLocalization } from '../../../context/AbpContext';

export interface RecipeBranchScopeDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  recipeId?: string;
  recipeName?: string;
  initialBranchScope: 'tenant-wide' | 'specific';
  initialBranchIds: string[];
  onSave: (scope: 'tenant-wide' | 'specific', branchIds: string[]) => void;
  onErrorToast?: (message: string) => void;
}

type FilterTab = 'all' | 'selected' | 'unselected';

export const RecipeBranchScopeDrawer: React.FC<RecipeBranchScopeDrawerProps> = ({
  isOpen,
  onClose,
  recipeId,
  recipeName = 'Reçete',
  initialBranchScope,
  initialBranchIds,
  onSave,
  onErrorToast,
}) => {
  const { l } = useLocalization();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [activeTab, setActiveTab] = useState<FilterTab>('all');

  // Accessible Branches
  const [accessibleOus, setAccessibleOus] = useState<OrganizationUnitLookupDto[]>([]);

  // Form State
  const [scopeMode, setScopeMode] = useState<'tenant-wide' | 'specific'>(initialBranchScope);
  const [selectedOuIds, setSelectedOuIds] = useState<string[]>(initialBranchIds);

  // Initial Snapshot for diff and unsaved check
  const [initialScopeSnapshot, setInitialScopeSnapshot] = useState<'tenant-wide' | 'specific'>(initialBranchScope);
  const [initialOuIdsSnapshot, setInitialOuIdsSnapshot] = useState<string[]>(initialBranchIds);

  // Unsaved dialog
  const [showUnsavedDialog, setShowUnsavedDialog] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const ouCtx = await organizationUnitService.getContext(true).catch(() => ({
        accessibleOrganizationUnits: [],
        currentOrganizationUnitId: null,
      }));

      const ous = ouCtx.accessibleOrganizationUnits || [];
      setAccessibleOus(ous);

      // Normalize initial selection
      const filtered = (initialBranchIds || []).filter((id) => ous.some((ou) => ou.id === id));
      setSelectedOuIds(filtered);
      setInitialOuIdsSnapshot(filtered);
      setScopeMode(initialBranchScope);
      setInitialScopeSnapshot(initialBranchScope);
    } catch (err) {
      console.error('Failed to load branches for recipe scope drawer:', err);
    } finally {
      setLoading(false);
    }
  }, [initialBranchScope, initialBranchIds]);

  useEffect(() => {
    if (isOpen) {
      loadData();
      setSearchQuery('');
      setActiveTab('all');
    }
  }, [isOpen, loadData]);

  // Diff Calculations
  const diff = useMemo(() => {
    const isInitialTenant = initialScopeSnapshot === 'tenant-wide';
    const isCurrentTenant = scopeMode === 'tenant-wide';

    if (isInitialTenant && isCurrentTenant) {
      return { addedCount: 0, removedCount: 0, unchangedCount: accessibleOus.length, hasChanges: false };
    }

    const initialSet = new Set(isInitialTenant ? accessibleOus.map((ou) => ou.id) : initialOuIdsSnapshot);
    const currentSet = new Set(isCurrentTenant ? accessibleOus.map((ou) => ou.id) : selectedOuIds);

    const added = [...currentSet].filter((id) => !initialSet.has(id));
    const removed = [...initialSet].filter((id) => !currentSet.has(id));
    const unchanged = accessibleOus.filter(
      (ou) => (initialSet.has(ou.id) && currentSet.has(ou.id)) || (!initialSet.has(ou.id) && !currentSet.has(ou.id))
    );

    const hasChanges = isInitialTenant !== isCurrentTenant || added.length > 0 || removed.length > 0;

    return {
      addedCount: added.length,
      removedCount: removed.length,
      unchangedCount: unchanged.length,
      hasChanges,
    };
  }, [initialScopeSnapshot, scopeMode, initialOuIdsSnapshot, selectedOuIds, accessibleOus]);

  // Filtered branches
  const filteredOus = useMemo(() => {
    let result = accessibleOus;

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      result = result.filter(
        (ou) =>
          ou.displayName.toLowerCase().includes(q) ||
          (ou.code ? ou.code.toLowerCase().includes(q) : false)
      );
    }

    if (scopeMode === 'specific') {
      const selectedSet = new Set(selectedOuIds);
      if (activeTab === 'selected') {
        result = result.filter((ou) => selectedSet.has(ou.id));
      } else if (activeTab === 'unselected') {
        result = result.filter((ou) => !selectedSet.has(ou.id));
      }
    }

    return result;
  }, [accessibleOus, searchQuery, scopeMode, activeTab, selectedOuIds]);

  // Toggle Branch selection
  const handleToggleBranch = (ouId: string) => {
    setSelectedOuIds((prev) => {
      if (prev.includes(ouId)) {
        return prev.filter((id) => id !== ouId);
      } else {
        return [...prev, ouId];
      }
    });
  };

  const handleSelectAll = () => {
    const allIds = accessibleOus.map((ou) => ou.id);
    setSelectedOuIds(allIds);
  };

  const handleDeselectAll = () => {
    setSelectedOuIds([]);
  };

  // Safe Close with unsaved changes check
  const handleSafeClose = () => {
    if (diff.hasChanges) {
      setShowUnsavedDialog(true);
    } else {
      onClose();
    }
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      const targetScope = scopeMode;
      const targetOuIds = scopeMode === 'tenant-wide' ? [] : selectedOuIds;

      // If in edit mode and recipeId exists, save immediately via API
      if (recipeId) {
        await recipeService.setOrganizationUnits(recipeId, targetOuIds);
      }

      onSave(targetScope, targetOuIds);
      onClose();
    } catch (err: any) {
      const parsed = parseApiError(err, 'Şube kapsamı kaydedilirken bir hata oluştu.');
      if (onErrorToast) {
        onErrorToast(`${parsed.title}: ${parsed.message}`);
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <Drawer
        isOpen={isOpen}
        onClose={saving ? () => {} : handleSafeClose}
        title={l('RecipeBranchScope', 'Reçete Şube Kapsamı')}
        subtitle={`"${recipeName}" reçetesinin geçerli olacağı restoran şubelerini belirleyin`}
        icon={Building2}
        widthClass="max-w-xl"
        footer={
          <div className="flex items-center justify-between w-full">
            <button
              type="button"
              disabled={saving}
              onClick={handleSafeClose}
              className="px-4 py-2.5 rounded-xl text-sm font-semibold text-slate-600 bg-slate-100 hover:bg-slate-200 transition-colors cursor-pointer disabled:opacity-50"
            >
              Vazgeç
            </button>
            <button
              type="button"
              disabled={saving || (scopeMode === 'specific' && selectedOuIds.length === 0)}
              onClick={handleSave}
              className="flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-bold text-white bg-blue-600 hover:bg-blue-500 active:bg-blue-700 transition-all shadow-md shadow-blue-600/20 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {saving ? (
                <>
                  <Loader2 className="size-4 animate-spin" />
                  <span>Kaydediliyor...</span>
                </>
              ) : (
                <>
                  <Check className="size-4" />
                  <span>{l('SaveScope', 'Kapsamı Kaydet')}</span>
                </>
              )}
            </button>
          </div>
        }
      >
        <div className="p-6 space-y-6">
          {loading ? (
            <div className="py-16 text-center text-slate-400 space-y-3">
              <Loader2 className="size-8 animate-spin mx-auto text-blue-600" />
              <p className="text-sm">{l('LoadingAccessibleBranches', 'Erişilebilir şubeler yükleniyor...')}</p>
            </div>
          ) : (
            <>
              {/* ── 1. KAPSAM TÜRÜ SEÇİMİ ─────────────────────────────────── */}
              <div className="space-y-3">
                <label className="text-xs font-bold text-slate-500 uppercase tracking-wider block">
                  Kapsam Modeli
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {/* Tenant-Wide (Merkezi) */}
                  <button
                    type="button"
                    onClick={() => setScopeMode('tenant-wide')}
                    className={`p-4 rounded-2xl border text-left transition-all cursor-pointer relative ${
                      scopeMode === 'tenant-wide'
                        ? 'border-blue-500 bg-blue-50/50 ring-2 ring-blue-500/20'
                        : 'border-slate-200 bg-white hover:border-slate-300'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <div className="p-2 rounded-xl bg-blue-100/80 text-blue-700">
                        <Globe className="size-5" />
                      </div>
                      {scopeMode === 'tenant-wide' && (
                        <div className="size-5 rounded-full bg-blue-600 text-white flex items-center justify-center">
                          <Check className="size-3 stroke-[3]" />
                        </div>
                      )}
                    </div>
                    <div className="mt-3">
                      <h4 className="text-sm font-bold text-slate-900">{l('AllBranchesOption', 'Tüm Şubeler')}</h4>
                      <p className="text-xs text-slate-500 mt-0.5">
                        Tenant genelindeki tüm şubelerde geçerli merkezi reçete
                      </p>
                    </div>
                  </button>

                  {/* Specific (Özel Şubeler) */}
                  <button
                    type="button"
                    onClick={() => setScopeMode('specific')}
                    className={`p-4 rounded-2xl border text-left transition-all cursor-pointer relative ${
                      scopeMode === 'specific'
                        ? 'border-blue-500 bg-blue-50/50 ring-2 ring-blue-500/20'
                        : 'border-slate-200 bg-white hover:border-slate-300'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <div className="p-2 rounded-xl bg-emerald-100/80 text-emerald-700">
                        <Store className="size-5" />
                      </div>
                      {scopeMode === 'specific' && (
                        <div className="size-5 rounded-full bg-blue-600 text-white flex items-center justify-center">
                          <Check className="size-3 stroke-[3]" />
                        </div>
                      )}
                    </div>
                    <div className="mt-3">
                      <h4 className="text-sm font-bold text-slate-900">{l('SpecificBranches', 'Belirli Şubeler')}</h4>
                      <p className="text-xs text-slate-500 mt-0.5">
                        Yalnızca seçilen restoran şubelerine özel reçete
                      </p>
                    </div>
                  </button>
                </div>
              </div>

              {/* ── 2. DEĞİŞİKLİK FARKI ÖZETİ (DIFF) ───────────────────────── */}
              {diff.hasChanges && (
                <div className="p-4 rounded-xl border border-blue-200 bg-blue-50/50 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-blue-900 uppercase tracking-wider">
                      Değişiklik Özeti
                    </span>
                    <span className="text-[11px] font-semibold text-blue-700">
                      Kaydedilmemiş Değişiklikler Var
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    {diff.addedCount > 0 && (
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-100 text-emerald-800 font-bold border border-emerald-200">
                        <ArrowUpRight className="size-3.5" />
                        +{diff.addedCount} Eklenecek
                      </span>
                    )}
                    {diff.removedCount > 0 && (
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-rose-100 text-rose-800 font-bold border border-rose-200">
                        <ArrowDownRight className="size-3.5" />
                        -{diff.removedCount} Kaldırılacak
                      </span>
                    )}
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-100 text-slate-700 font-medium border border-slate-200">
                      <Minus className="size-3.5" />
                      {diff.unchangedCount} Değişmeyen
                    </span>
                  </div>
                </div>
              )}

              {/* ── 3. ŞUBE SEÇİM LİSTESİ (SPECIFIC MODDA) ────────────────── */}
              {scopeMode === 'specific' ? (
                <div className="space-y-4">
                  {/* Arama & Hızlı Aksiyonlar */}
                  <div className="space-y-3">
                    <div className="relative">
                      <Search className="size-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
                      <input
                        type="text"
                        placeholder={l('SearchByBranchNameOrCode2', 'Şube adı veya koduyla ara...')}
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 bg-slate-50/50"
                      />
                      {searchQuery && (
                        <button
                          type="button"
                          onClick={() => setSearchQuery('')}
                          className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                        >
                          <X className="size-4" />
                        </button>
                      )}
                    </div>

                    {/* Filtre Sekmeleri & Toplu Seçim */}
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-xl text-xs font-semibold text-slate-600">
                        <button
                          type="button"
                          onClick={() => setActiveTab('all')}
                          className={`px-3 py-1 rounded-lg transition-all ${
                            activeTab === 'all' ? 'bg-white text-slate-900 shadow-2xs font-bold' : 'hover:text-slate-900'
                          }`}
                        >
                          Tümü ({accessibleOus.length})
                        </button>
                        <button
                          type="button"
                          onClick={() => setActiveTab('selected')}
                          className={`px-3 py-1 rounded-lg transition-all ${
                            activeTab === 'selected'
                              ? 'bg-white text-blue-700 shadow-2xs font-bold'
                              : 'hover:text-slate-900'
                          }`}
                        >
                          Seçili ({selectedOuIds.length})
                        </button>
                        <button
                          type="button"
                          onClick={() => setActiveTab('unselected')}
                          className={`px-3 py-1 rounded-lg transition-all ${
                            activeTab === 'unselected'
                              ? 'bg-white text-slate-900 shadow-2xs font-bold'
                              : 'hover:text-slate-900'
                          }`}
                        >
                          Seçilmemiş ({accessibleOus.length - selectedOuIds.length})
                        </button>
                      </div>

                      <div className="flex items-center gap-2 text-xs font-semibold">
                        <button
                          type="button"
                          onClick={handleSelectAll}
                          className="text-blue-600 hover:text-blue-800 transition-colors cursor-pointer"
                        >
                          Tümünü Seç
                        </button>
                        <span className="text-slate-300">|</span>
                        <button
                          type="button"
                          onClick={handleDeselectAll}
                          className="text-slate-500 hover:text-slate-700 transition-colors cursor-pointer"
                        >
                          Tümünü Kaldır
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* Şube Kartları Listesi */}
                  <div className="space-y-2 max-h-[380px] overflow-y-auto pr-1">
                    {filteredOus.length === 0 ? (
                      <div className="py-8 text-center text-slate-400 space-y-1">
                        <Building2 className="size-8 mx-auto stroke-1 text-slate-300" />
                        <p className="text-xs font-medium">{l('NoBranchMatchesSearch', 'Aramanızla eşleşen şube bulunamadı.')}</p>
                      </div>
                    ) : (
                      filteredOus.map((ou) => {
                        const isSelected = selectedOuIds.includes(ou.id);
                        return (
                          <label
                            key={ou.id}
                            className={`flex items-center justify-between p-3.5 rounded-xl border transition-all cursor-pointer select-none ${
                              isSelected
                                ? 'border-blue-300 bg-blue-50/40 ring-1 ring-blue-400'
                                : 'border-slate-200 bg-white hover:bg-slate-50'
                            }`}
                          >
                            <div className="flex items-center gap-3 min-w-0">
                              <input
                                type="checkbox"
                                checked={isSelected}
                                onChange={() => handleToggleBranch(ou.id)}
                                className="rounded border-slate-300 text-blue-600 focus:ring-blue-500 size-4 shrink-0"
                              />
                              <div className="min-w-0">
                                <div className="flex items-center gap-2">
                                  <h5 className="text-sm font-bold text-slate-900 truncate">
                                    {ou.displayName}
                                  </h5>
                                  <span className="text-[10px] font-mono font-semibold px-2 py-0.5 rounded bg-slate-100 text-slate-600 border border-slate-200">
                                    {ou.code}
                                  </span>
                                </div>
                                <p className="text-xs text-slate-500 truncate mt-0.5">
                                  Yetkili Restoran Birimi
                                </p>
                              </div>
                            </div>

                            <span
                              className={`px-2 py-0.5 rounded-full text-[11px] font-bold border shrink-0 ${
                                isSelected
                                  ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                  : 'bg-slate-100 text-slate-500 border-slate-200'
                              }`}
                            >
                              {isSelected ? 'Kapsamda' : 'Hariç'}
                            </span>
                          </label>
                        );
                      })
                    )}
                  </div>
                </div>
              ) : (
                /* Tenant-Wide Bilgi Banner'ı */
                <div className="p-4 rounded-xl border border-blue-200 bg-blue-50/60 flex items-start gap-3 text-xs text-blue-900">
                  <Globe className="size-5 text-blue-600 shrink-0 mt-0.5" />
                  <div className="space-y-1">
                    <p className="font-bold">{l('CentralRecipeScope', 'Merkezi Reçete Kapsamı')}</p>
                    <p className="text-blue-800 leading-relaxed">
                      Reçete restoran zincirinizdeki mevcut tüm şubelerde ve ileride açılacak yeni şubelerde otomatik olarak geçerli olacaktır.
                    </p>
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </Drawer>

      {/* ── TERK ETME UYARISI DİYALOĞU ──────────────────────────────────── */}
      <ConfirmDialog
        isOpen={showUnsavedDialog}
        onClose={() => setShowUnsavedDialog(false)}
        onConfirm={() => {
          setShowUnsavedDialog(false);
          onClose();
        }}
        title={l('UnsavedChanges', 'Kaydedilmemiş Değişiklikler')}
        message="Şube seçimlerinizde kaydedilmemiş değişiklikler var. Çıkmak istediğinize emin misiniz? Yapılan değişiklikler kaybolacaktır."
        confirmText="Değişiklikleri Yok Say ve Çık"
        cancelText="Düzenlemeye Devam Et"
        variant="warning"
      />
    </>
  );
};

export default RecipeBranchScopeDrawer;
