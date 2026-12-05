import React, { useCallback, useEffect, useState } from 'react';
import {
  Banknote,
  BarChart3,
  Plus,
  RefreshCw,
  WalletCards,
  ArrowUpRight,
  ArrowDownLeft,
  Lock,
  DollarSign,
  TrendingUp,
  TrendingDown,
  Clock,
  User,
} from 'lucide-react';
import { useNavigate } from '@tanstack/react-router';
import PageHeader from '../../components/common/PageHeader';
import Toast from '../../components/common/Toast';
import StatusBadge from '../../components/common/StatusBadge';
import { StatsGrid, StatCard } from '../../components/common/StatsCard';
import { Modal, ModalHeader, ModalBody, ModalFooter } from '../../components/common/Modal';
import FormField from '../../components/common/FormField';
import BranchRequiredNotice from '../../components/common/BranchRequiredNotice';
import EmptyState from '../../components/common/EmptyState';
import { usePermission } from '../../context/AbpContext';
import { useRestaurant } from '../../context/RestaurantContext';
import {
  cashSessionService,
  CashMovementType,
  type CashMovementDto,
  type CashSessionDto,
} from '../../api/services';
import { parseApiError } from '../../utils/apiErrorHandler';

const formatMoney = (value?: number | null) =>
  new Intl.NumberFormat('tr-TR', { style: 'currency', currency: 'TRY' }).format(value ?? 0);

const formatDateTime = (value?: string | null) =>
  value ? new Date(value).toLocaleString('tr-TR', { dateStyle: 'short', timeStyle: 'short' }) : '—';

const MOVEMENT_LABELS: Record<CashMovementType, { label: string; isIncome: boolean }> = {
  [CashMovementType.ExpensePayment]: { label: 'Gider Ödemesi', isIncome: false },
  [CashMovementType.StaffAdvance]: { label: 'Personel Avansı', isIncome: false },
  [CashMovementType.CashWithdrawal]: { label: 'Kasadan Nakit Çekim', isIncome: false },
  [CashMovementType.CashTopUp]: { label: 'Bozuk Para / Nakit Takviyesi', isIncome: true },
};

export const CashSessionView: React.FC = () => {
  const { isGranted } = usePermission();
  const { isBranchSelected } = useRestaurant();
  const navigate = useNavigate();

  const [sessions, setSessions] = useState<CashSessionDto[]>([]);
  const [current, setCurrent] = useState<CashSessionDto | null>(null);
  const [selected, setSelected] = useState<CashSessionDto | null>(null);
  const [movements, setMovements] = useState<CashMovementDto[]>([]);
  const [loading, setLoading] = useState(true);

  // Form states
  const [openingFloat, setOpeningFloat] = useState<number | string>('');
  const [countedCash, setCountedCash] = useState<number | string>('');
  const [movementForm, setMovementForm] = useState<{
    type: CashMovementType;
    amount: number | string;
    description: string;
  }>({
    type: CashMovementType.CashTopUp,
    amount: '',
    description: '',
  });

  const [showOpenModal, setShowOpenModal] = useState(false);
  const [showCloseModal, setShowCloseModal] = useState(false);
  const [showMovementModal, setShowMovementModal] = useState(false);
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null);

  const canOpen = isGranted('Shared.CashSessions.Open');
  const canClose = isGranted('Shared.CashSessions.Close');
  const canRecordMovement = isGranted('Shared.CashSessions.RecordMovement');

  const load = useCallback(
    async (id?: string) => {
      if (!isBranchSelected) return;
      setLoading(true);
      try {
        const [openSessions, ownSession] = await Promise.all([
          cashSessionService.getOpen(),
          cashSessionService.getCurrent(),
        ]);
        setSessions(openSessions);
        setCurrent(ownSession);
        const next =
          openSessions.find((x) => x.id === (id ?? selected?.id ?? ownSession?.id)) ??
          ownSession ??
          openSessions[0] ??
          null;
        setSelected(next);
        setMovements(next ? await cashSessionService.getMovements(next.id) : []);
      } catch (error) {
        setToast({
          message: parseApiError(error, 'Kasa oturumları alınamadı.').message,
          type: 'error',
        });
      } finally {
        setLoading(false);
      }
    },
    [isBranchSelected, selected?.id]
  );

  useEffect(() => {
    void load();
  }, [load]);

  const handleOpenSession = async () => {
    const floatVal = Number(openingFloat) || 0;
    setSaving(true);
    try {
      await cashSessionService.open(floatVal);
      setToast({ message: 'Kasa oturumu başarıyla açıldı.', type: 'success' });
      setShowOpenModal(false);
      setOpeningFloat('');
      await load();
    } catch (error) {
      setToast({
        message: parseApiError(error, 'Kasa oturumu açılamadı.').message,
        type: 'error',
      });
    } finally {
      setSaving(false);
    }
  };

  const handleCloseSession = async () => {
    if (!selected) return;
    const countedVal = Number(countedCash) || 0;
    setSaving(true);
    try {
      const closed = await cashSessionService.close(selected.id, countedVal);
      setToast({
        message: `Kasa oturumu kapatıldı. Beklenen: ${formatMoney(closed.expectedCash)}, Fark: ${formatMoney(closed.difference)}.`,
        type: 'success',
      });
      setShowCloseModal(false);
      setCountedCash('');
      await load();
    } catch (error) {
      setToast({
        message: parseApiError(error, 'Kasa oturumu kapatılamadı.').message,
        type: 'error',
      });
    } finally {
      setSaving(false);
    }
  };

  const handleAddMovement = async () => {
    if (!selected) return;
    const amountVal = Number(movementForm.amount);
    if (!amountVal || amountVal <= 0) {
      setToast({ message: 'Lütfen geçerli bir tutar girin.', type: 'error' });
      return;
    }
    setSaving(true);
    try {
      await cashSessionService.addMovement(selected.id, {
        type: movementForm.type,
        amount: amountVal,
        description: movementForm.description.trim(),
      });
      setToast({ message: 'Nakit hareketi başarıyla kaydedildi.', type: 'success' });
      setMovementForm({ type: CashMovementType.CashTopUp, amount: '', description: '' });
      setShowMovementModal(false);
      await load(selected.id);
    } catch (error) {
      setToast({
        message: parseApiError(error, 'Nakit hareketi kaydedilemedi.').message,
        type: 'error',
      });
    } finally {
      setSaving(false);
    }
  };

  if (!isBranchSelected) {
    return <BranchRequiredNotice moduleName="Kasa Oturumları" />;
  }

  const totalInMovements = movements
    .filter((x) => x.type === CashMovementType.CashTopUp)
    .reduce((sum, x) => sum + x.amount, 0);

  const totalOutMovements = movements
    .filter((x) => x.type !== CashMovementType.CashTopUp)
    .reduce((sum, x) => sum + x.amount, 0);

  return (
    <div className="operational-page-container space-y-6">
      {toast && (
        <Toast
          message={toast.message}
          type={toast.type}
          onClose={() => setToast(null)}
        />
      )}

      <PageHeader
        icon={WalletCards}
        iconColor="text-emerald-600"
        badgeBgClass="bg-emerald-50"
        badgeBorderClass="border-emerald-200"
        title="Kasa Oturumları"
        description="Açılış florası, nakit giriş/çıkış hareketleri ve vardiya sonu kasa mutabakatı yönetimi."
        actions={
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => navigate({ to: '/reports/cash-sessions' })}
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border border-slate-200 text-sm font-semibold text-slate-700 bg-white hover:bg-slate-50 transition-colors shadow-2xs"
            >
              <BarChart3 size={15} />
              <span>Mutabakat Raporu</span>
            </button>
            <button
              type="button"
              onClick={() => void load()}
              disabled={loading}
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border border-slate-200 text-sm font-semibold text-slate-700 bg-white hover:bg-slate-50 transition-colors shadow-2xs"
            >
              <RefreshCw size={15} className={loading ? 'animate-spin' : ''} />
              <span>Yenile</span>
            </button>
          </div>
        }
      />

      {/* Own Session Status Banner */}
      {!current && canOpen && (
        <section className="rounded-2xl border border-sky-200 bg-sky-50/80 p-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 shadow-2xs">
          <div className="flex items-center gap-3.5">
            <div className="p-2.5 rounded-xl bg-sky-100 text-sky-700">
              <Banknote size={24} />
            </div>
            <div>
              <h2 className="font-bold text-sky-950 text-base">Açık Kasa Oturumunuz Bulunmuyor</h2>
              <p className="text-sm text-sky-800 mt-0.5">
                Nakit ödeme tahsilatı alabilmek ve adisyon kapatabilmek için kendi kasa oturumunuzu başlatın.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setShowOpenModal(true)}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold text-white bg-sky-600 hover:bg-sky-500 active:bg-sky-700 transition-all shadow-md shadow-sky-600/20 shrink-0"
          >
            <Plus size={16} />
            <span>Kasa Aç</span>
          </button>
        </section>
      )}

      {current && (
        <section className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 shadow-2xs">
          <div className="flex items-center gap-3.5">
            <div className="p-2.5 rounded-xl bg-emerald-100 text-emerald-700">
              <Banknote size={24} />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <StatusBadge status="active" label="Kendi Kasanız Açık" />
                <span className="font-bold text-emerald-950">
                  {formatMoney(current.openingFloat)} Açılış Florası
                </span>
              </div>
              <p className="text-xs text-emerald-800 mt-1 flex items-center gap-1.5">
                <Clock size={13} />
                <span>Açılış Zamanı: {formatDateTime(current.openedAt)}</span>
              </p>
            </div>
          </div>
          {canClose && (
            <button
              type="button"
              onClick={() => {
                setSelected(current);
                setShowCloseModal(true);
              }}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold text-rose-700 bg-white border border-rose-200 hover:bg-rose-50 transition-colors shadow-2xs shrink-0"
            >
              <Lock size={15} />
              <span>Kasayı Kapat (Mutabakat)</span>
            </button>
          )}
        </section>
      )}

      {/* Open Sessions List */}
      <section className="rounded-2xl border border-slate-200 bg-white shadow-xs overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <WalletCards size={18} className="text-emerald-600" />
            <h2 className="font-bold text-slate-900">Şubedeki Açık Oturumlar</h2>
          </div>
          <span className="text-xs text-slate-500 font-medium">
            {sessions.length} aktif oturum
          </span>
        </div>

        <div className="divide-y divide-slate-100">
          {sessions.length === 0 ? (
            <div className="p-8 text-center">
              <p className="text-sm text-slate-500">Şubede şu anda açık kasa oturumu bulunmuyor.</p>
            </div>
          ) : (
            sessions.map((session) => {
              const isCurrent = selected?.id === session.id;
              return (
                <button
                  type="button"
                  key={session.id}
                  onClick={() => void load(session.id)}
                  className={`w-full text-left p-4.5 flex flex-wrap items-center justify-between gap-3 transition-colors ${
                    isCurrent ? 'bg-sky-50/70 border-l-4 border-l-sky-600' : 'hover:bg-slate-50'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <div className="p-2 rounded-xl bg-slate-100 text-slate-700">
                      <User size={16} />
                    </div>
                    <div>
                      <strong className="text-slate-900 text-sm">
                        {session.cashierUserName || `Kasiyer (${session.cashierUserId.slice(0, 8)})`}
                      </strong>
                      <p className="text-xs text-slate-500 mt-0.5">
                        Açılış: {formatDateTime(session.openedAt)} · Başlangıç: {formatMoney(session.openingFloat)}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <StatusBadge status="active" label="Açık" />
                  </div>
                </button>
              );
            })
          )}
        </div>
      </section>

      {/* Selected Session Movements & Summary */}
      {selected && (
        <section className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          {/* Movement Table */}
          <div className="lg:col-span-2 rounded-2xl border border-slate-200 bg-white shadow-xs overflow-hidden">
            <div className="p-5 border-b border-slate-100 flex items-center justify-between gap-3">
              <div>
                <h2 className="font-bold text-slate-900">Nakit Hareketleri</h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  {selected.cashierUserName || 'Kasiyer'} oturumuna ait ek nakit giriş/çıkışları
                </p>
              </div>
              {canRecordMovement && (
                <button
                  type="button"
                  onClick={() => setShowMovementModal(true)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 bg-white hover:bg-slate-50 transition-colors shadow-2xs"
                >
                  <Plus size={14} />
                  <span>Hareket Ekle</span>
                </button>
              )}
            </div>

            <div className="divide-y divide-slate-100">
              {movements.length === 0 ? (
                <p className="p-8 text-center text-sm text-slate-500">
                  Bu oturuma ait kaydedilmiş ek nakit hareketi bulunmuyor.
                </p>
              ) : (
                movements.map((item) => {
                  const meta = MOVEMENT_LABELS[item.type] || { label: 'Diğer Hareket', isIncome: true };
                  return (
                    <div
                      key={item.id}
                      className="p-4 flex items-center justify-between gap-4 hover:bg-slate-50/50 transition-colors"
                    >
                      <div className="flex items-center gap-3">
                        <div
                          className={`p-2 rounded-xl ${
                            meta.isIncome
                              ? 'bg-emerald-50 text-emerald-600'
                              : 'bg-rose-50 text-rose-600'
                          }`}
                        >
                          {meta.isIncome ? <ArrowDownLeft size={16} /> : <ArrowUpRight size={16} />}
                        </div>
                        <div>
                          <strong className="text-sm text-slate-900">{meta.label}</strong>
                          <p className="text-xs text-slate-500 mt-0.5">
                            {item.description || 'Açıklama belirtilmemiş'} · {formatDateTime(item.creationTime)}
                          </p>
                        </div>
                      </div>

                      <span
                        className={`text-sm font-bold ${
                          meta.isIncome ? 'text-emerald-700' : 'text-rose-700'
                        }`}
                      >
                        {meta.isIncome ? '+' : '-'}
                        {formatMoney(item.amount)}
                      </span>
                    </div>
                  );
                })
              )}
            </div>
          </div>

          {/* Session Financial Summary Card */}
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs space-y-4">
            <h2 className="font-bold text-slate-900 border-b border-slate-100 pb-3">
              Oturum Özeti
            </h2>
            <dl className="space-y-3.5 text-sm">
              <div className="flex justify-between items-center">
                <dt className="text-slate-500">Açılış Florası</dt>
                <dd className="font-semibold text-slate-900">{formatMoney(selected.openingFloat)}</dd>
              </div>
              <div className="flex justify-between items-center">
                <dt className="text-slate-500 flex items-center gap-1.5">
                  <TrendingUp size={14} className="text-emerald-600" />
                  Nakit Girişleri
                </dt>
                <dd className="font-bold text-emerald-700">+{formatMoney(totalInMovements)}</dd>
              </div>
              <div className="flex justify-between items-center">
                <dt className="text-slate-500 flex items-center gap-1.5">
                  <TrendingDown size={14} className="text-rose-600" />
                  Nakit Çıkışları
                </dt>
                <dd className="font-bold text-rose-700">-{formatMoney(totalOutMovements)}</dd>
              </div>
              <div className="border-t border-slate-100 pt-3 flex justify-between items-center">
                <dt className="font-bold text-slate-900">Net Kasa Değişimi</dt>
                <dd className="font-bold text-slate-900">
                  {formatMoney(selected.openingFloat + totalInMovements - totalOutMovements)}
                </dd>
              </div>
            </dl>

            {canClose && selected.id === current?.id && (
              <button
                type="button"
                onClick={() => setShowCloseModal(true)}
                className="w-full mt-4 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold text-rose-700 bg-rose-50 hover:bg-rose-100 transition-colors border border-rose-200"
              >
                <Lock size={15} />
                <span>Bu Oturumu Kapat</span>
              </button>
            )}
          </div>
        </section>
      )}

      {/* Open Session Modal */}
      <Modal
        isOpen={showOpenModal}
        onClose={() => setShowOpenModal(false)}
        maxWidthClass="max-w-md"
      >
        <ModalHeader
          title="Kasa Oturumu Aç"
          subtitle="Vardiya başlangıcında kasaya konulan açılış nakit florasını girin."
          icon={WalletCards}
          iconColor="text-emerald-600"
          badgeBgClass="bg-emerald-50"
          badgeBorderClass="border-emerald-200"
          onClose={() => setShowOpenModal(false)}
        />
        <ModalBody>
          <FormField
            label="Açılış Nakit Florası (₺)"
            description="Kasadaki bozukluk ve başlangıç nakit tutarı."
          >
            <input
              autoFocus
              type="number"
              min="0"
              step="0.01"
              value={openingFloat}
              onChange={(e) => setOpeningFloat(e.target.value)}
              placeholder="0.00"
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-base font-semibold bg-white text-slate-900 focus:outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20"
            />
          </FormField>
        </ModalBody>
        <ModalFooter
          onCancel={() => setShowOpenModal(false)}
          onSubmit={handleOpenSession}
          submitText="Kasayı Başlat"
          submitting={saving}
        />
      </Modal>

      {/* Close Session Modal */}
      <Modal
        isOpen={showCloseModal}
        onClose={() => setShowCloseModal(false)}
        maxWidthClass="max-w-md"
      >
        <ModalHeader
          title="Kasa Kapatma & Mutabakat"
          subtitle="Kasadaki fiziksel nakdi sayarak mutabakatı tamamlayın."
          icon={Lock}
          iconColor="text-rose-600"
          badgeBgClass="bg-rose-50"
          badgeBorderClass="border-rose-200"
          onClose={() => setShowCloseModal(false)}
        />
        <ModalBody>
          <div className="space-y-4">
            <p className="text-xs text-slate-600 leading-relaxed">
              Kasadaki fiili nakit tutarını girin. Sistem beklenen nakdi (açılış florası + nakit ödemeler + girişler - çıkışlar) otomatik hesaplayarak farkı kaydedecektir.
            </p>
            <FormField label="Sayılan Nakit Tutarı (₺)" required>
              <input
                autoFocus
                type="number"
                min="0"
                step="0.01"
                value={countedCash}
                onChange={(e) => setCountedCash(e.target.value)}
                placeholder="0.00"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-base font-bold bg-white text-slate-900 focus:outline-none focus:border-rose-500 focus:ring-2 focus:ring-rose-500/20"
              />
            </FormField>
          </div>
        </ModalBody>
        <ModalFooter
          onCancel={() => setShowCloseModal(false)}
          onSubmit={handleCloseSession}
          submitText="Mutabakatı Tamamla & Kapat"
          submitting={saving}
          submitDisabled={countedCash === ''}
        />
      </Modal>

      {/* Add Movement Modal */}
      <Modal
        isOpen={showMovementModal}
        onClose={() => setShowMovementModal(false)}
        maxWidthClass="max-w-md"
      >
        <ModalHeader
          title="Nakit Hareketi Ekle"
          subtitle="Kasaya nakit ilavesi veya kasadan yapılan harcamayı kaydedin."
          icon={Banknote}
          iconColor="text-sky-600"
          badgeBgClass="bg-sky-50"
          badgeBorderClass="border-sky-200"
          onClose={() => setShowMovementModal(false)}
        />
        <ModalBody>
          <div className="space-y-4">
            <FormField label="Hareket Türü" required>
              <select
                value={movementForm.type}
                onChange={(e) =>
                  setMovementForm((prev) => ({
                    ...prev,
                    type: Number(e.target.value) as CashMovementType,
                  }))
                }
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-medium bg-white text-slate-900 focus:outline-none focus:border-sky-500 focus:ring-2 focus:ring-sky-500/20"
              >
                {Object.entries(MOVEMENT_LABELS).map(([val, info]) => (
                  <option key={val} value={val}>
                    {info.label} {info.isIncome ? '(+ Giriş)' : '(- Çıkış)'}
                  </option>
                ))}
              </select>
            </FormField>

            <FormField label="Tutar (₺)" required>
              <input
                autoFocus
                type="number"
                min="0.01"
                step="0.01"
                value={movementForm.amount}
                onChange={(e) =>
                  setMovementForm((prev) => ({ ...prev, amount: e.target.value }))
                }
                placeholder="0.00"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-semibold bg-white text-slate-900 focus:outline-none focus:border-sky-500 focus:ring-2 focus:ring-sky-500/20"
              />
            </FormField>

            <FormField label="Açıklama / Not">
              <input
                type="text"
                maxLength={500}
                value={movementForm.description}
                onChange={(e) =>
                  setMovementForm((prev) => ({ ...prev, description: e.target.value }))
                }
                placeholder="Örn: Market alışverişi, bozuk para takviyesi..."
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-medium bg-white text-slate-900 focus:outline-none focus:border-sky-500 focus:ring-2 focus:ring-sky-500/20"
              />
            </FormField>
          </div>
        </ModalBody>
        <ModalFooter
          onCancel={() => setShowMovementModal(false)}
          onSubmit={handleAddMovement}
          submitText="Hareketi Kaydet"
          submitting={saving}
          submitDisabled={!movementForm.amount || Number(movementForm.amount) <= 0}
        />
      </Modal>
    </div>
  );
};

export default CashSessionView;
