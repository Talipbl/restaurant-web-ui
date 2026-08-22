import { useLocalization } from '../../../context/AbpContext';
import React, { useState, useEffect } from 'react';
import {
  Truck,
  Edit,
  Power,
  Phone,
  Mail,
  MapPin,
  User,
  Building2,
  Hash,
  FileText,
  Star,
  ExternalLink,
  Calendar,
  Loader2,
  AlertTriangle,
  RefreshCw,
  DollarSign,
  Package,
  Plus,
  Trash2,
  Scale,
  Clock,
} from 'lucide-react';
import { useNavigate } from '@tanstack/react-router';
import { Drawer } from '../../../components/common/Drawer';
import StatusBadge from '../../../components/common/StatusBadge';
import Toast from '../../../components/common/Toast';
import ConfirmDialog from '../../../components/common/ConfirmDialog';
import {
  supplierService,
  supplierIngredientService,
  type SupplierDto,
  type SupplierDetailDto,
  type SupplierIngredientDto,
} from '../../../api/services';
import { parseApiError } from '../../../utils/apiErrorHandler';
import SupplierIngredientFormDrawer from './SupplierIngredientFormDrawer';
import SupplierPriceComparisonDrawer from './SupplierPriceComparisonDrawer';

interface SupplierDetailDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  supplier: SupplierDto | null;
  onEdit?: (supplier: SupplierDto) => void;
  onToggleStatus?: (supplier: SupplierDto) => Promise<void>;
  onRefreshList?: () => void;
}

const InfoRow: React.FC<{
  icon: React.ElementType;
  label: string;
  value?: string | null;
  href?: string;
  mono?: boolean;
}> = ({ icon: Icon, label, value, href, mono }) => {
  if (!value) return null;
  return (
    <div className="flex items-start gap-3 py-2.5 border-b border-slate-100 last:border-0">
      <div className="w-7 h-7 rounded-lg bg-slate-100 flex items-center justify-center shrink-0 mt-0.5">
        <Icon size={13} className="text-slate-500" />
      </div>
      <div className="flex-1 min-w-0">
        <span className="text-[11px] text-slate-400 font-semibold uppercase tracking-wider block">{label}</span>
        {href ? (
          <a
            href={href}
            className="text-sm font-semibold text-emerald-600 hover:text-emerald-700 hover:underline transition-colors break-words"
          >
            {value}
          </a>
        ) : (
          <span className={`text-sm text-slate-900 font-semibold break-words ${mono ? 'font-mono' : ''}`}>
            {value}
          </span>
        )}
      </div>
    </div>
  );
};

export const SupplierDetailDrawer: React.FC<SupplierDetailDrawerProps> = ({
  isOpen,
  onClose,
  supplier,
  onEdit,
  onToggleStatus,
  onRefreshList,
}) => {
  const { l } = useLocalization();
  const navigate = useNavigate();

  const [detail, setDetail] = useState<SupplierDetailDto | null>(null);
  const [pricedIngredients, setPricedIngredients] = useState<SupplierIngredientDto[]>([]);
  const [loading, setLoading] = useState(false);
  const [togglingStatus, setTogglingStatus] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null);

  // Price Form Drawer State
  const [isPriceFormOpen, setIsPriceFormOpen] = useState(false);
  const [priceFormMode, setPriceFormMode] = useState<'create' | 'edit'>('create');
  const [editingPriceItem, setEditingPriceItem] = useState<SupplierIngredientDto | null>(null);

  // Price Comparison Drawer State
  const [isCompareOpen, setIsCompareOpen] = useState(false);
  const [compareTarget, setCompareTarget] = useState<{
    id: string;
    name: string;
    unit: string;
  } | null>(null);

  // Delete Price Dialog State
  const [deletingPriceItem, setDeletingPriceItem] = useState<SupplierIngredientDto | null>(null);
  const [isDeletingPrice, setIsDeletingPrice] = useState(false);

  const activeId = supplier?.id;

  const fetchDetail = async () => {
    if (!activeId) return;
    setLoading(true);
    setError(null);
    try {
      const [detailData, pricingData] = await Promise.all([
        supplierService.getDetail(activeId),
        supplierIngredientService.getList({ supplierId: activeId, maxResultCount: 100 }),
      ]);
      setDetail(detailData);
      setPricedIngredients(pricingData.items || []);
    } catch (err: any) {
      const parsed = parseApiError(err, 'Tedarikçi detayları yüklenemedi.');
      setError(parsed.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isOpen && activeId) {
      fetchDetail();
    } else {
      setDetail(null);
      setPricedIngredients([]);
      setError(null);
    }
  }, [isOpen, activeId]);

  const handleToggleStatus = async () => {
    if (!detail || !onToggleStatus) return;
    setTogglingStatus(true);
    try {
      await onToggleStatus(detail);
      await fetchDetail();
      if (onRefreshList) onRefreshList();
      setToast({
        message: detail.isActive
          ? `"${detail.title}" pasif duruma alındı.`
          : `"${detail.title}" aktif duruma getirildi.`,
        type: 'success',
      });
    } catch (err: any) {
      const parsed = parseApiError(err);
      setToast({ message: parsed.message, type: 'error' });
    } finally {
      setTogglingStatus(false);
    }
  };

  const handleOpenAddPrice = () => {
    setPriceFormMode('create');
    setEditingPriceItem(null);
    setIsPriceFormOpen(true);
  };

  const handleOpenEditPrice = (item: SupplierIngredientDto) => {
    setPriceFormMode('edit');
    setEditingPriceItem(item);
    setIsPriceFormOpen(true);
  };

  const handleOpenCompare = (item: SupplierIngredientDto) => {
    setCompareTarget({
      id: item.ingredientDefinitionId,
      name: item.ingredientName || 'Malzeme',
      unit: item.baseUnitCode || item.purchaseUnitCode || 'birim',
    });
    setIsCompareOpen(true);
  };

  const handleConfirmDeletePrice = async () => {
    if (!deletingPriceItem) return;
    setIsDeletingPrice(true);
    try {
      await supplierIngredientService.delete(deletingPriceItem.id);
      setToast({ message: 'Fiyat tanımı başarıyla silindi.', type: 'success' });
      setDeletingPriceItem(null);
      await fetchDetail();
      if (onRefreshList) onRefreshList();
    } catch (err: any) {
      const parsed = parseApiError(err, 'Fiyat kaydı silinemedi.');
      setToast({ message: parsed.message, type: 'error' });
      setDeletingPriceItem(null);
    } finally {
      setIsDeletingPrice(false);
    }
  };

  const currentSupplier = detail || supplier;
  if (!isOpen || !currentSupplier) return null;

  const formatDate = (dateStr?: string | null) => {
    if (!dateStr) return null;
    return new Date(dateStr).toLocaleDateString('tr-TR', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    });
  };

  const drawerFooter = (
    <div className="flex items-center justify-between gap-4 w-full">
      <div className="flex items-center gap-2">
        <StatusBadge
          status={currentSupplier.isActive ? 'active' : 'passive'}
          label={currentSupplier.isActive ? 'Aktif' : 'Pasif'}
        />
        {pricedIngredients.length > 0 && (
          <span className="inline-flex items-center gap-1 px-2 py-1 rounded-full bg-emerald-50 text-emerald-700 text-[11px] font-bold border border-emerald-200">
            <DollarSign size={11} />
            {pricedIngredients.length} Fiyatlı Malzeme
          </span>
        )}
      </div>

      <div className="flex items-center gap-2">
        {onToggleStatus && (
          <button
            type="button"
            onClick={handleToggleStatus}
            disabled={togglingStatus}
            className={`btn btn-icon ${
              currentSupplier.isActive
                ? 'btn-secondary text-amber-600 hover:text-amber-700'
                : 'btn-secondary text-emerald-600 hover:text-emerald-700'
            }`}
            title={currentSupplier.isActive ? 'Pasife Al' : 'Aktifleştir'}
          >
            {togglingStatus ? <Loader2 size={14} className="animate-spin" /> : <Power size={14} />}
          </button>
        )}
        {onEdit && (
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => {
              onClose();
              onEdit(currentSupplier);
            }}
          >
            <Edit size={14} />
            <span>{l('EditSupplier', 'Tedarikçiyi Düzenle')}</span>
          </button>
        )}
      </div>
    </div>
  );

  return (
    <>
      {toast && (
        <Toast message={toast.message} type={toast.type} onClose={() => setToast(null)} />
      )}

      <Drawer
        isOpen={isOpen}
        onClose={onClose}
        title={currentSupplier.title}
        subtitle={currentSupplier.code ? `Tedarikçi Kodu: ${currentSupplier.code}` : 'Tedarikçi Kartı'}
        icon={Truck}
        widthClass="max-w-2xl"
        footer={drawerFooter}
      >
        {loading ? (
          <div className="py-16 flex flex-col items-center justify-center gap-3 text-slate-500">
            <Loader2 className="w-8 h-8 text-emerald-600 animate-spin" />
            <p className="text-sm font-medium">{l('LoadingSupplierDetails', 'Tedarikçi detayları yükleniyor...')}</p>
          </div>
        ) : error ? (
          <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 space-y-3">
            <div className="flex items-center gap-2 text-sm font-semibold">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>{l('DataLoadError', 'Veri Yükleme Hatası')}</span>
            </div>
            <p className="text-xs">{error}</p>
            <button
              type="button"
              onClick={fetchDetail}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-white border border-rose-300 text-rose-700 hover:bg-rose-100 transition-colors cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Tekrar Dene</span>
            </button>
          </div>
        ) : (
          <div className="space-y-5">
            {/* 1. Temel Kimlik Bilgileri */}
            <section className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-0.5">
              <h4 className="text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-3 flex items-center gap-1.5">
                <Building2 size={13} className="text-emerald-600" />
                Firma & Kimlik Bilgileri
              </h4>
              <InfoRow icon={Hash} label={l('SupplierCode', 'Tedarikçi Kodu')} value={currentSupplier.code} mono />
              <InfoRow icon={Hash} label="VKN / TCKN" value={currentSupplier.identityNumber} mono />
              <InfoRow icon={Building2} label="Vergi Dairesi" value={currentSupplier.taxOffice} />
              <InfoRow
                icon={Calendar}
                label={l('RecordDate', 'Kayıt Tarihi')}
                value={formatDate(currentSupplier.creationTime) ?? undefined}
              />
              {currentSupplier.description && (
                <div className="flex items-start gap-3 pt-3 border-t border-slate-200 mt-2">
                  <div className="w-7 h-7 rounded-lg bg-slate-100 flex items-center justify-center shrink-0 mt-0.5">
                    <FileText size={13} className="text-slate-500" />
                  </div>
                  <div>
                    <span className="text-[11px] text-slate-400 font-semibold uppercase tracking-wider block">{l('Description', 'Açıklama')}</span>
                    <p className="text-sm text-slate-700 leading-relaxed mt-0.5">{currentSupplier.description}</p>
                  </div>
                </div>
              )}
            </section>

            {/* 2. İletişim Bilgileri */}
            <section className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-0.5">
              <h4 className="text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-3 flex items-center gap-1.5">
                <User size={13} className="text-emerald-600" />
                İletişim Bilgileri
              </h4>
              <InfoRow icon={User} label={l('AuthorizedPerson', 'Yetkili Kişi')} value={currentSupplier.contactPerson} />
              <InfoRow
                icon={Phone}
                label="Telefon"
                value={currentSupplier.phoneNumber}
                href={currentSupplier.phoneNumber ? `tel:${currentSupplier.phoneNumber}` : undefined}
                mono
              />
              <InfoRow
                icon={Mail}
                label="E-posta"
                value={currentSupplier.email}
                href={currentSupplier.email ? `mailto:${currentSupplier.email}` : undefined}
              />
              <InfoRow icon={MapPin} label="Adres" value={currentSupplier.address} />
              {!currentSupplier.contactPerson &&
                !currentSupplier.phoneNumber &&
                !currentSupplier.email &&
                !currentSupplier.address && (
                  <p className="text-xs text-slate-400 italic py-2">{l('NoContactInfoEntered', 'İletişim bilgisi girilmemiş.')}</p>
                )}
            </section>

            {/* 3. Malzeme & Fiyat Listesi Sekmesi */}
            <section className="p-4 rounded-2xl bg-white border border-slate-200 shadow-xs space-y-4">
              <div className="flex items-center justify-between flex-wrap gap-2">
                <div className="flex items-center gap-2">
                  <h4 className="text-[11px] font-bold text-slate-800 uppercase tracking-wider flex items-center gap-1.5">
                    <Package size={13} className="text-emerald-600" />
                    Fiyat Listesi
                  </h4>
                  <span className="px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 text-xs font-bold border border-emerald-200">
                    {pricedIngredients.length} Malzeme
                  </span>
                </div>

                <button
                  type="button"
                  onClick={handleOpenAddPrice}
                  className="btn btn-primary btn-sm"
                >
                  <Plus size={14} />
                  <span>Fiyat Ekle</span>
                </button>
              </div>

              {pricedIngredients.length === 0 ? (
                <div className="py-8 text-center rounded-xl bg-slate-50 border border-slate-100 p-4 space-y-2">
                  <p className="text-xs text-slate-400">
                    Bu tedarikçi için henüz fiyatlandırılmış malzeme bulunmuyor.
                  </p>
                  <button
                    type="button"
                    onClick={handleOpenAddPrice}
                    className="btn btn-secondary btn-sm inline-flex items-center gap-1"
                  >
                    <Plus size={13} />
                    <span>{l('DefineFirstPrice', 'İlk Fiyatı Tanımla')}</span>
                  </button>
                </div>
              ) : (
                <div className="rounded-xl border border-slate-200 overflow-hidden">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 text-[11px] font-semibold text-slate-500 border-b border-slate-200">
                      <tr>
                        <th className="px-3 py-2.5">Malzeme</th>
                        <th className="px-3 py-2.5">Birim Fiyat</th>
                        <th className="px-3 py-2.5">{l('Validity', 'Geçerlilik')}</th>
                        <th className="px-3 py-2.5">Min. / Teslim</th>
                        <th className="px-3 py-2.5 text-center">Durum</th>
                        <th className="px-3 py-2.5 text-right">Aksiyonlar</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {pricedIngredients.map((item) => (
                        <tr key={item.id} className="hover:bg-slate-50/60 transition-colors">
                          <td className="px-3 py-2.5">
                            <span className="font-semibold text-slate-900 block leading-tight">
                              {item.ingredientName || item.ingredientDefinitionId}
                            </span>
                            <div className="flex items-center gap-2 mt-0.5">
                              <span className="font-mono text-[10px] text-slate-400 bg-slate-100 px-1 rounded">
                                {item.purchaseUnitCode}
                              </span>
                              {item.supplierProductCode && (
                                <span className="font-mono text-[10px] text-slate-400 truncate max-w-[120px]">
                                  {item.supplierProductCode}
                                </span>
                              )}
                            </div>
                          </td>
                          <td className="px-3 py-2.5">
                            <span className="font-bold text-emerald-700 block">
                              {(item.unitPrice ?? 0).toFixed(2)} {item.currency || 'TRY'}
                            </span>
                            <span className="text-[10px] text-slate-400">
                              +%{item.taxRate} KDV
                            </span>
                          </td>
                          <td className="px-3 py-2.5 text-slate-600">
                            <span className="block">{formatDate(item.validFrom)}</span>
                            <span className="text-[10px] text-slate-400 block">
                              → {item.validTo ? formatDate(item.validTo) : 'Açık Uçlu'}
                            </span>
                          </td>
                          <td className="px-3 py-2.5 text-slate-600">
                            <span className="block">
                              {item.minimumOrderQuantity
                                ? `${item.minimumOrderQuantity} ${item.purchaseUnitCode}`
                                : '—'}
                            </span>
                            {item.leadTimeDays ? (
                              <span className="text-[10px] text-slate-400 block">
                                {item.leadTimeDays} gün teslim
                              </span>
                            ) : null}
                          </td>
                          <td className="px-3 py-2.5 text-center">
                            <StatusBadge
                              size="sm"
                              status={item.isActive ? 'active' : 'passive'}
                              label={item.isActive ? 'Aktif' : 'Pasif'}
                            />
                          </td>
                          <td className="px-3 py-2.5 text-right">
                            <div className="flex items-center justify-end gap-1">
                              <button
                                type="button"
                                className="btn btn-secondary btn-icon"
                                title={l('ComparePricesAction', 'Fiyatları Karşılaştır')}
                                onClick={() => handleOpenCompare(item)}
                              >
                                <Scale size={13} />
                              </button>
                              <button
                                type="button"
                                className="btn btn-secondary btn-icon"
                                title={l('Edit', 'Düzenle')}
                                onClick={() => handleOpenEditPrice(item)}
                              >
                                <Edit size={13} />
                              </button>
                              <button
                                type="button"
                                className="btn btn-secondary btn-icon text-rose-600 hover:text-rose-700"
                                title="Sil"
                                onClick={() => setDeletingPriceItem(item)}
                              >
                                <Trash2 size={13} />
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              <button
                type="button"
                className="w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl border border-emerald-300 text-emerald-700 text-sm font-semibold hover:bg-emerald-50 transition-colors cursor-pointer"
                onClick={() => {
                  onClose();
                  navigate({
                    to: '/supplier-pricing',
                    search: { supplierId: currentSupplier.id } as any,
                  });
                }}
              >
                <ExternalLink size={15} />
                <span>{l('GoToGeneralPriceListScreen', 'Genel Fiyat Listesi Ekranına Git')}</span>
              </button>
            </section>
          </div>
        )}
      </Drawer>

      {/* Price Form Drawer */}
      <SupplierIngredientFormDrawer
        isOpen={isPriceFormOpen}
        onClose={() => {
          setIsPriceFormOpen(false);
          setEditingPriceItem(null);
        }}
        mode={priceFormMode}
        item={editingPriceItem}
        fixedSupplierId={currentSupplier.id}
        fixedSupplierTitle={currentSupplier.title}
        onSuccess={() => {
          setToast({
            message:
              priceFormMode === 'create'
                ? 'Fiyat tanımı başarıyla eklendi.'
                : 'Fiyat tanımı güncellendi.',
            type: 'success',
          });
          fetchDetail();
          if (onRefreshList) onRefreshList();
        }}
        onErrorToast={(msg) => setToast({ message: msg, type: 'error' })}
      />

      {/* Price Comparison Drawer */}
      {compareTarget && (
        <SupplierPriceComparisonDrawer
          isOpen={isCompareOpen}
          onClose={() => {
            setIsCompareOpen(false);
            setCompareTarget(null);
          }}
          ingredientId={compareTarget.id}
          ingredientName={compareTarget.name}
          baseUnitCode={compareTarget.unit}
          onAddPrice={() => {
            setIsCompareOpen(false);
            handleOpenAddPrice();
          }}
        />
      )}

      {/* Delete Price Confirm Dialog */}
      <ConfirmDialog
        isOpen={Boolean(deletingPriceItem)}
        title={l('DeletePriceDefinition', 'Fiyat Tanımını Sil')}
        message={
          <span>
            <strong>"{deletingPriceItem?.ingredientName || 'Seçili malzeme'}"</strong> için belirlenen fiyat tanımını
            silmek istediğinize emin misiniz?
          </span>
        }
        confirmText="Evet, Sil"
        cancelText="Vazgeç"
        variant="danger"
        loading={isDeletingPrice}
        onConfirm={handleConfirmDeletePrice}
        onClose={() => setDeletingPriceItem(null)}
      />
    </>
  );
};

export default SupplierDetailDrawer;
