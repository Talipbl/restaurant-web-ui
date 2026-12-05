import React, { useState, useEffect } from 'react';
import {
  RefreshCw,
  Copy,
  Check,
  AlertTriangle,
  Clock,
  Building2,
  FileCode,
  ShieldAlert,
  GitCommit,
  CheckCircle2,
  ExternalLink,
  ChevronRight,
  Info,
} from 'lucide-react';
import Drawer from '../../../../components/common/Drawer';
import { Button } from '../../../../components/ui/button';
import { useLocalization } from '../../../../context/AbpContext';
import type { SyncExceptionDto, ResolveSyncExceptionInput } from '../../../../api/services/sync/syncExceptionService';

interface SyncExceptionDetailDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  exception: SyncExceptionDto | null;
  onResolve: (id: string, input: ResolveSyncExceptionInput) => Promise<void>;
}

export const SyncExceptionDetailDrawer: React.FC<SyncExceptionDetailDrawerProps> = ({
  isOpen,
  onClose,
  exception,
  onResolve,
}) => {
  const { l } = useLocalization();
  const [copied, setCopied] = useState(false);
  const [selectedAction, setSelectedAction] = useState<string>('');
  const [reason, setReason] = useState('');
  const [remapProductId, setRemapProductId] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Modal açıldığında form durumunu temizle veya var olan aksiyona göre hazırla
  useEffect(() => {
    if (exception) {
      setSelectedAction(exception.selectedAction || getDefaultActionForError(exception.errorCode));
      setReason(exception.resolutionReason || '');
      setRemapProductId('');
      setErrorMsg(null);
      setCopied(false);
    }
  }, [exception]);

  if (!exception) return null;

  const handleCopyPayload = async () => {
    try {
      await navigator.clipboard.writeText(exception.payloadJson);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Fallback kopyalama
      const textarea = document.createElement('textarea');
      textarea.value = exception.payloadJson;
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const calculateAgeInHours = (isoDate: string): number => {
    const diffMs = Date.now() - new Date(isoDate).getTime();
    return Math.max(0, Math.floor(diffMs / (3600 * 1000)));
  };

  const ageHours = calculateAgeInHours(exception.firstAttemptAt);
  const isAgingCritical = ageHours >= 12;
  const isAgingWarning = ageHours >= 2 && ageHours < 12;

  // Hata koduna göre aksiyon seçenekleri
  const isCatalogMismatch = exception.errorCode.includes('CatalogMismatch');
  const isProductDeleted = exception.errorCode.includes('ProductDeleted') || exception.errorCode.includes('Inactive');
  const isLeaseLost = exception.errorCode.includes('Lease') || exception.errorCode.includes('Conflict');
  const isRejected = exception.errorCode.includes('Rejected') || exception.errorCode.includes('Invariant');
  const isCashMismatch = exception.errorCode.includes('CashSession');
  const isUnknownError = !isCatalogMismatch && !isProductDeleted && !isLeaseLost && !isRejected && !isCashMismatch;

  const isReasonValid = reason.trim().length >= 10;
  const isActionValid = Boolean(selectedAction);
  const canSubmit = !exception.resolved && isActionValid && isReasonValid && !submitting;

  const handleSubmitResolution = async () => {
    if (!canSubmit) return;
    setSubmitting(true);
    setErrorMsg(null);
    try {
      await onResolve(exception.id, {
        action: selectedAction,
        reason: reason.trim(),
        remapProductId: remapProductId || undefined,
      });
      onClose();
    } catch (err: any) {
      setErrorMsg(err?.message || l('ResolutionFailed', 'Çözümleme işlemi kaydedilemedi.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Drawer
      isOpen={isOpen}
      onClose={onClose}
      title={l('SyncExceptionDetails', 'Senkron İstisna Detayı')}
      subtitle={`${exception.branchName || exception.organizationUnitId} • ${exception.aggregateId}`}
      icon={RefreshCw}
      width="max-w-2xl"
      footer={
        <div className="flex items-center justify-between w-full">
          <Button variant="outline" onClick={onClose} disabled={submitting}>
            {l('Close', 'Kapat')}
          </Button>
          {!exception.resolved && (
            <Button
              variant="primary"
              onClick={handleSubmitResolution}
              disabled={!canSubmit}
              title={!isReasonValid ? l('ReasonRequiredTooltip', 'En az 10 karakter gerekçe yazmalısınız') : undefined}
            >
              {submitting ? l('Applying', 'Uygulanıyor...') : l('ConfirmAndResolve', 'Çözümle ve Uygula')}
            </Button>
          )}
        </div>
      }
    >
      <div className="space-y-6 text-sm">
        {/* Yaşlanma Uyarısı (Critical Banner) */}
        {isAgingCritical && !exception.resolved && (
          <div className="p-3.5 bg-rose-50 border border-rose-200 rounded-xl flex items-start gap-3">
            <ShieldAlert className="size-5 text-rose-600 shrink-0 mt-0.5" />
            <div>
              <p className="font-semibold text-rose-900">
                {l('CriticalAgingAlert', 'Kritik Yaşlanma Uyarısı')} ({ageHours} {l('HoursAgo', 'saat önce oluştu')})
              </p>
              <p className="text-xs text-rose-700 mt-0.5">
                {l(
                  'CriticalAgingDesc',
                  'Bu işlem 12 saatten uzun süredir kuyrukta bekliyor ve arkasındaki sipariş komutlarını blokluyor olabilir. Acil çözümleme gereklidir.'
                )}
              </p>
            </div>
          </div>
        )}

        {/* Özet Kartı */}
        <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 grid grid-cols-2 gap-4">
          <div>
            <span className="text-xs text-slate-500 font-medium block">{l('Branch', 'Şube')}</span>
            <span className="font-semibold text-slate-800 flex items-center gap-1.5 mt-0.5">
              <Building2 className="size-4 text-slate-400" />
              {exception.branchName || exception.organizationUnitId}
            </span>
          </div>
          <div>
            <span className="text-xs text-slate-500 font-medium block">{l('AggregateRef', 'İlgili Kayıt / Sipariş')}</span>
            <span className="font-mono text-xs font-semibold text-slate-800 mt-0.5 block">{exception.aggregateId}</span>
          </div>
          <div>
            <span className="text-xs text-slate-500 font-medium block">{l('FirstAttempt', 'İlk Deneme')}</span>
            <span className="text-xs text-slate-700 flex items-center gap-1.5 mt-0.5">
              <Clock className="size-3.5 text-slate-400" />
              {new Date(exception.firstAttemptAt).toLocaleString()} ({ageHours} sa. önce)
            </span>
          </div>
          <div>
            <span className="text-xs text-slate-500 font-medium block">{l('AttemptCount', 'Deneme Sayısı')}</span>
            <span className="font-semibold text-slate-800 mt-0.5 block">
              {exception.attemptCount} {l('Attempts', 'deneme')}
            </span>
          </div>
        </div>

        {/* Hata Kodu ve Teknik Açıklama */}
        <div className="border border-slate-200 rounded-xl p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
              {l('ErrorCode', 'Hata Kodu')}
            </span>
            <span className="px-2 py-0.5 rounded-md font-mono text-xs font-semibold bg-amber-50 text-amber-700 border border-amber-200">
              {exception.errorCode}
            </span>
          </div>
          {exception.errorMessage && (
            <p className="text-xs text-slate-600 mt-2 bg-slate-50 p-2.5 rounded-lg border border-slate-100">
              {exception.errorMessage}
            </p>
          )}
        </div>

        {/* Bloklu Komut Zinciri Paneli */}
        <div className="border border-slate-200 rounded-xl p-4 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <GitCommit className="size-4 text-indigo-600" />
              <h4 className="font-semibold text-slate-900 text-xs uppercase tracking-wider">
                {l('BlockedCommandChain', 'Bloklu Komut Zinciri')}
              </h4>
            </div>
            <span
              className={`px-2 py-0.5 text-xs font-bold rounded-full ${
                exception.blockedChainCount > 0
                  ? 'bg-rose-100 text-rose-700 border border-rose-200'
                  : 'bg-emerald-100 text-emerald-700 border border-emerald-200'
              }`}
            >
              {exception.blockedChainCount > 0
                ? `${exception.blockedChainCount} ${l('CommandsWaiting', 'komut bekliyor')}`
                : l('NoBlockedCommands', 'Blokaj yok')}
            </span>
          </div>

          {exception.blockedChainCount > 0 ? (
            <div className="space-y-2">
              <p className="text-xs text-slate-500">
                {l(
                  'BlockedChainNotice',
                  'Bu istisna çözülene kadar aynı aggregate üzerindeki aşağıdaki sıralı komutlar bekletilmektedir:'
                )}
              </p>
              <div className="divide-y divide-slate-100 border border-slate-100 rounded-lg overflow-hidden bg-slate-50">
                {exception.blockedCommands.map((cmd) => (
                  <div key={cmd.commandId} className="px-3 py-2 flex items-center justify-between text-xs">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-slate-400">#{cmd.seq}</span>
                      <span className="font-semibold text-slate-800">{cmd.commandType}</span>
                    </div>
                    <span className="font-mono text-slate-400 text-[11px]">{cmd.commandId}</span>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <p className="text-xs text-slate-400 italic">
              {l('NoPendingChainDesc', 'Bu sipariş/kayıt üzerinde bekleyen başka bir komut bulunmuyor.')}
            </p>
          )}
        </div>

        {/* Ham Payload İnceleme ve Kopyalama */}
        <div className="border border-slate-200 rounded-xl p-4 space-y-2">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <FileCode className="size-4 text-slate-500" />
              <h4 className="font-semibold text-slate-900 text-xs uppercase tracking-wider">
                {l('RawPayload', 'Ham Komut Payload')}
              </h4>
            </div>
            <button
              type="button"
              onClick={handleCopyPayload}
              className="inline-flex items-center gap-1 text-xs font-medium text-slate-600 hover:text-slate-900 bg-slate-100 hover:bg-slate-200 px-2.5 py-1 rounded-md transition-colors"
            >
              {copied ? <Check className="size-3.5 text-emerald-600" /> : <Copy className="size-3.5" />}
              <span>{copied ? l('Copied', 'Kopyalandı') : l('CopyJson', 'JSON Kopyala')}</span>
            </button>
          </div>
          <pre
            data-testid="raw-payload-json"
            className="p-3 bg-slate-900 text-slate-100 text-xs font-mono rounded-lg overflow-x-auto max-h-48 scrollbar-thin"
          >
            {exception.payloadJson}
          </pre>
        </div>

        {/* Çözümleme Aksiyonları Bölümü */}
        {exception.resolved ? (
          <div className="border border-emerald-200 bg-emerald-50/70 rounded-xl p-4 space-y-2">
            <div className="flex items-center gap-2 text-emerald-800 font-semibold">
              <CheckCircle2 className="size-4" />
              <span>{l('ResolvedAuditTitle', 'Bu İstisna Çözümlendi')}</span>
            </div>
            <div className="text-xs text-emerald-900 space-y-1">
              <p>
                <strong>{l('ResolvedBy', 'Çözen')}:</strong> {exception.resolvedByUserName || 'Operatör'}
              </p>
              <p>
                <strong>{l('ResolutionTime', 'Zaman')}:</strong>{' '}
                {exception.resolvedAt ? new Date(exception.resolvedAt).toLocaleString() : '—'}
              </p>
              <p>
                <strong>{l('SelectedAction', 'Seçilen Aksiyon')}:</strong> {exception.selectedAction}
              </p>
              <p>
                <strong>{l('Reason', 'Gerekçe')}:</strong> {exception.resolutionReason}
              </p>
            </div>
          </div>
        ) : (
          <div className="border border-indigo-100 bg-indigo-50/40 rounded-xl p-4 space-y-4">
            <div>
              <h4 className="font-semibold text-slate-900 text-xs uppercase tracking-wider mb-1">
                {l('ActionSelection', 'Çözümleme Aksiyonu')}
              </h4>
              <p className="text-xs text-slate-500">
                {l('ActionSelectionDesc', 'Hata türüne uygun aksiyonu seçin:')}
              </p>
            </div>

            {/* Hata Türüne Göre Aksiyon Setleri */}
            <div className="space-y-2">
              {isCatalogMismatch && (
                <>
                  <label className="flex items-start gap-3 p-3 bg-white border border-slate-200 rounded-lg cursor-pointer hover:border-indigo-400 transition-colors">
                    <input
                      type="radio"
                      name="resolutionAction"
                      value="AcceptBranchPrice"
                      checked={selectedAction === 'AcceptBranchPrice'}
                      onChange={(e) => setSelectedAction(e.target.value)}
                      className="mt-1"
                    />
                    <div>
                      <p className="font-semibold text-slate-800 text-xs">
                        {l('AcceptBranchPriceTitle', 'Şube Fiyatını Kabul Et')}
                      </p>
                      <p className="text-[11px] text-slate-500 mt-0.5">
                        {l('AcceptBranchPriceDesc', 'Müşteriye verilen fiyatı onayla ve siparişi şube fiyatıyla merkeze işlet.')}
                      </p>
                    </div>
                  </label>

                  <label className="flex items-start gap-3 p-3 bg-white border border-slate-200 rounded-lg cursor-pointer hover:border-indigo-400 transition-colors">
                    <input
                      type="radio"
                      name="resolutionAction"
                      value="OverrideWithCloudPrice"
                      checked={selectedAction === 'OverrideWithCloudPrice'}
                      onChange={(e) => setSelectedAction(e.target.value)}
                      className="mt-1"
                    />
                    <div>
                      <p className="font-semibold text-slate-800 text-xs">
                        {l('OverrideWithCloudPriceTitle', 'Merkez Fiyatına Düzelt')}
                      </p>
                      <p className="text-[11px] text-slate-500 mt-0.5">
                        {l('OverrideWithCloudPriceDesc', 'Siparişteki ürün fiyatlarını güncel merkez katalog fiyatlarına güncelle.')}
                      </p>
                    </div>
                  </label>
                </>
              )}

              {isProductDeleted && (
                <>
                  <label className="flex items-start gap-3 p-3 bg-white border border-slate-200 rounded-lg cursor-pointer hover:border-indigo-400 transition-colors">
                    <input
                      type="radio"
                      name="resolutionAction"
                      value="AcceptAsIs"
                      checked={selectedAction === 'AcceptAsIs'}
                      onChange={(e) => setSelectedAction(e.target.value)}
                      className="mt-1"
                    />
                    <div>
                      <p className="font-semibold text-slate-800 text-xs">
                        {l('AcceptAsIsTitle', 'Satırı Olduğu Gibi Kabul Et')}
                      </p>
                      <p className="text-[11px] text-slate-500 mt-0.5">
                        {l('AcceptAsIsDesc', 'Pasif/silinmiş ürünü sipariş geçmişi için özel satır olarak kaydet.')}
                      </p>
                    </div>
                  </label>

                  <label className="flex items-start gap-3 p-3 bg-white border border-slate-200 rounded-lg cursor-pointer hover:border-indigo-400 transition-colors">
                    <input
                      type="radio"
                      name="resolutionAction"
                      value="RemapProduct"
                      checked={selectedAction === 'RemapProduct'}
                      onChange={(e) => setSelectedAction(e.target.value)}
                      className="mt-1"
                    />
                    <div className="flex-1">
                      <p className="font-semibold text-slate-800 text-xs">
                        {l('RemapProductTitle', 'Farklı Bir Ürünle Eşle (Manuel Seçim)')}
                      </p>
                      <p className="text-[11px] text-slate-500 mt-0.5">
                        {l('RemapProductDesc', 'Satılan ürünü mevcut aktif bir ürünle eşleştirerek kaydet.')}
                      </p>
                      {selectedAction === 'RemapProduct' && (
                        <div className="mt-2">
                          <input
                            type="text"
                            placeholder={l('TargetProductIdPlaceholder', 'Hedef Ürün ID veya Kodu...')}
                            value={remapProductId}
                            onChange={(e) => setRemapProductId(e.target.value)}
                            className="w-full text-xs px-2.5 py-1.5 rounded border border-slate-300 focus:outline-none focus:ring-1 focus:ring-indigo-500 bg-slate-50"
                          />
                        </div>
                      )}
                    </div>
                  </label>
                </>
              )}

              {isLeaseLost && (
                <>
                  <label className="flex items-start gap-3 p-3 bg-white border border-slate-200 rounded-lg cursor-pointer hover:border-indigo-400 transition-colors">
                    <input
                      type="radio"
                      name="resolutionAction"
                      value="BranchWins"
                      checked={selectedAction === 'BranchWins'}
                      onChange={(e) => setSelectedAction(e.target.value)}
                      className="mt-1"
                    />
                    <div>
                      <p className="font-semibold text-slate-800 text-xs">
                        {l('BranchWinsTitle', 'Şube Kazansın (Branch Wins)')}
                      </p>
                      <p className="text-[11px] text-slate-500 mt-0.5">
                        {l('BranchWinsDesc', 'Şubede yapılan değişikliği merkez state üzerine zorla uygula.')}
                      </p>
                    </div>
                  </label>

                  <label className="flex items-start gap-3 p-3 bg-white border border-slate-200 rounded-lg cursor-pointer hover:border-indigo-400 transition-colors">
                    <input
                      type="radio"
                      name="resolutionAction"
                      value="CloudWins"
                      checked={selectedAction === 'CloudWins'}
                      onChange={(e) => setSelectedAction(e.target.value)}
                      className="mt-1"
                    />
                    <div>
                      <p className="font-semibold text-slate-800 text-xs">
                        {l('CloudWinsTitle', 'Merkez Kazansın (Cloud Wins)')}
                      </p>
                      <p className="text-[11px] text-slate-500 mt-0.5">
                        {l('CloudWinsDesc', 'Şube komutunu iptal et; merkezin mevcut durumunu koru.')}
                      </p>
                    </div>
                  </label>
                </>
              )}

              {isRejected && (
                <>
                  <label className="flex items-start gap-3 p-3 bg-white border border-slate-200 rounded-lg cursor-pointer hover:border-indigo-400 transition-colors">
                    <input
                      type="radio"
                      name="resolutionAction"
                      value="CreateAdjustmentCommand"
                      checked={selectedAction === 'CreateAdjustmentCommand'}
                      onChange={(e) => setSelectedAction(e.target.value)}
                      className="mt-1"
                    />
                    <div>
                      <p className="font-semibold text-slate-800 text-xs">
                        {l('CreateAdjustmentTitle', 'Düzeltme Komutu Üret')}
                      </p>
                      <p className="text-[11px] text-slate-500 mt-0.5">
                        {l('CreateAdjustmentDesc', 'Tutarsızlığı giderecek dengeleyici bir düzeltme komutu gönder.')}
                      </p>
                    </div>
                  </label>

                  <label className="flex items-start gap-3 p-3 bg-white border border-slate-200 rounded-lg cursor-pointer hover:border-indigo-400 transition-colors">
                    <input
                      type="radio"
                      name="resolutionAction"
                      value="CancelCommand"
                      checked={selectedAction === 'CancelCommand'}
                      onChange={(e) => setSelectedAction(e.target.value)}
                      className="mt-1"
                    />
                    <div>
                      <p className="font-semibold text-slate-800 text-xs">
                        {l('CancelCommandTitle', 'Komutu İptal Et')}
                      </p>
                      <p className="text-[11px] text-slate-500 mt-0.5">
                        {l('CancelCommandDesc', 'Hatalı komutu kuyruktan düşür ve bloklu zincirin devam etmesine izin ver.')}
                      </p>
                    </div>
                  </label>
                </>
              )}

              {isCashMismatch && (
                <div className="p-3 bg-amber-50 border border-amber-200 rounded-lg space-y-2">
                  <p className="text-xs text-amber-900">
                    {l('CashMismatchNotice', 'Kasa oturumu tutarsızlıkları doğrudan bu ekrandan çözülmez. Kasa mutabakat raporunu inceleyiniz.')}
                  </p>
                  <a
                    href="/reports/cash-sessions"
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-700 hover:text-amber-900 underline"
                  >
                    <span>{l('GoToCashSessionReport', 'Kasa Mutabakat Raporuna Git')}</span>
                    <ExternalLink className="size-3.5" />
                  </a>
                </div>
              )}

              {isUnknownError && (
                <div className="p-3 bg-slate-100 border border-slate-200 rounded-lg space-y-2">
                  <p className="text-xs text-slate-700 font-medium">
                    {l('UnknownErrorCodeNotice', 'Bu hata kodu için önceden tanımlanmış bir aksiyon şablonu bulunmuyor.')}
                  </p>
                  <label className="flex items-start gap-3 p-2 bg-white border border-slate-200 rounded-md cursor-pointer">
                    <input
                      type="radio"
                      name="resolutionAction"
                      value="ManualIntervention"
                      checked={selectedAction === 'ManualIntervention'}
                      onChange={(e) => setSelectedAction(e.target.value)}
                      className="mt-1"
                    />
                    <div>
                      <p className="font-semibold text-slate-800 text-xs">
                        {l('ManualInterventionTitle', 'Manuel İnceleme ve Kapatma')}
                      </p>
                      <p className="text-[11px] text-slate-500 mt-0.5">
                        {l('ManualInterventionDesc', 'İşlemi veritabanı/sistem düzeyinde inceledikten sonra gerekçe belirterek istisnayı sonlandır.')}
                      </p>
                    </div>
                  </label>
                </div>
              )}
            </div>

            {/* Zorunlu Gerekçe Alanı */}
            <div className="space-y-1.5 pt-2">
              <div className="flex items-center justify-between">
                <label className="text-xs font-bold text-slate-700 uppercase tracking-wider">
                  {l('ResolutionReasonLabel', 'Zorunlu Çözüm Gerekçesi')} <span className="text-rose-600">*</span>
                </label>
                <span className={`text-[11px] ${reason.trim().length < 10 ? 'text-rose-500' : 'text-slate-400'}`}>
                  {reason.trim().length}/10 {l('MinChars', 'min.')}
                </span>
              </div>
              <textarea
                rows={3}
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder={l(
                  'ReasonPlaceholder',
                  'Bu kararı neden verdiğinizi, şube ve operasyon yetkilisiyle ne konuşulduğunu detaylıca açıklayınız...'
                )}
                className="w-full text-xs p-3 rounded-lg border border-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500 bg-white"
              />
              {reason.trim().length > 0 && reason.trim().length < 10 && (
                <p className="text-[11px] text-rose-500">
                  {l('ReasonMinLengthError', 'Gerekçe alanı en az 10 karakter olmalıdır.')}
                </p>
              )}
            </div>

            {errorMsg && (
              <p className="text-xs text-rose-600 bg-rose-50 p-2 rounded border border-rose-200">
                {errorMsg}
              </p>
            )}
          </div>
        )}
      </div>
    </Drawer>
  );
};

function getDefaultActionForError(errorCode: string): string {
  if (errorCode.includes('CatalogMismatch')) return 'AcceptBranchPrice';
  if (errorCode.includes('ProductDeleted') || errorCode.includes('Inactive')) return 'AcceptAsIs';
  if (errorCode.includes('Lease') || errorCode.includes('Conflict')) return 'BranchWins';
  if (errorCode.includes('Rejected') || errorCode.includes('Invariant')) return 'CreateAdjustmentCommand';
  return 'ManualIntervention';
}

export default SyncExceptionDetailDrawer;
