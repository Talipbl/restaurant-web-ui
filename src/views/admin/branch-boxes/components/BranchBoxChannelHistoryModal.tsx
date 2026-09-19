import React, { useState, useEffect, useCallback } from 'react';
import {
  X,
  History,
  AlertCircle,
  Copy,
  Check,
  RotateCcw,
  ChevronLeft,
  ChevronRight,
  RefreshCw,
  Filter,
} from 'lucide-react';
import { useLocalization } from '../../../../context/AbpContext';
import {
  BranchBoxChannel,
  BRANCH_BOX_CHANNELS,
  CHANNEL_NAMES,
  type BranchBoxChannelHealthHistoryDto,
} from '../../../../api/services/devices/branchBoxChannelHealthTypes';
import { branchBoxService } from '../../../../api/services/devices/branchBoxService';
import { hostBranchBoxService } from '../../../../api/services/devices/hostBranchBoxService';
import { parseApiError } from '../../../../utils/apiErrorHandler';

interface BranchBoxChannelHistoryModalProps {
  isOpen: boolean;
  onClose: () => void;
  boxId: string;
  boxName: string;
  initialChannel?: BranchBoxChannel | number;
  isHost?: boolean;
}

export const BranchBoxChannelHistoryModal: React.FC<BranchBoxChannelHistoryModalProps> = ({
  isOpen,
  onClose,
  boxId,
  boxName,
  initialChannel,
  isHost = false,
}) => {
  const { l } = useLocalization();
  const [selectedChannel, setSelectedChannel] = useState<number | 'all'>(
    initialChannel !== undefined ? Number(initialChannel) : 'all'
  );
  const [historyItems, setHistoryItems] = useState<BranchBoxChannelHealthHistoryDto[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [page, setPage] = useState(0);
  const pageSize = 15;
  const [copiedId, setCopiedId] = useState<string | null>(null);

  useEffect(() => {
    if (initialChannel !== undefined) {
      setSelectedChannel(Number(initialChannel));
    } else {
      setSelectedChannel('all');
    }
    setPage(0);
  }, [initialChannel, isOpen]);

  const loadHistory = useCallback(async () => {
    if (!boxId || !isOpen) return;
    setLoading(true);
    setErrorMsg(null);

    try {
      const service = isHost ? hostBranchBoxService : branchBoxService;
      const res = await service.getChannelHealthHistory(boxId, {
        channel: selectedChannel === 'all' ? undefined : (selectedChannel as BranchBoxChannel),
        skipCount: page * pageSize,
        maxResultCount: pageSize,
      });

      setHistoryItems(res.items || []);
      setTotalCount(res.totalCount || 0);
    } catch (err: any) {
      const parsed = parseApiError(err, l('FailedToLoadChannelHistory', 'Kanal geçmişi yüklenirken hata oluştu.'));
      setErrorMsg(parsed.message);
    } finally {
      setLoading(false);
    }
  }, [boxId, isOpen, isHost, selectedChannel, page, pageSize, l]);

  useEffect(() => {
    void loadHistory();
  }, [loadHistory]);

  const handleCopy = (text: string) => {
    void navigator.clipboard.writeText(text);
    setCopiedId(text);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const formatDate = (dateStr?: string | null) => {
    if (!dateStr) return '-';
    try {
      return new Date(dateStr).toLocaleString();
    } catch {
      return dateStr;
    }
  };

  const getChannelLabel = (channelNum: number) => {
    const key = CHANNEL_NAMES[channelNum] || `Channel_${channelNum}`;
    return l(`Enum:BranchBoxChannel.${key}`, key);
  };

  if (!isOpen) return null;

  const totalPages = Math.ceil(totalCount / pageSize);

  return (
    <div
      className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4"
      data-testid="branch-box-channel-history-modal"
    >
      <div className="relative w-full max-w-4xl bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 flex flex-col max-h-[90vh] overflow-hidden animate-in fade-in zoom-in-95 duration-150">
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 flex items-center justify-center">
              <History size={18} />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <span>{l('BranchBoxChannelHistory', 'Kanal Sağlığı ve Hata Geçmişi')}</span>
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {boxName} &bull; {l('HistorySubtitle', 'Durum ve hata geçişlerinin kayıtları')}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X size={18} />
          </button>
        </div>

        {/* Filter Bar */}
        <div className="px-6 py-3 bg-slate-50 dark:bg-slate-800/50 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Filter size={14} className="text-slate-400" />
            <span className="text-xs font-medium text-slate-600 dark:text-slate-400">{l('Channel', 'Kanal')}:</span>
            <select
              value={selectedChannel}
              onChange={(e) => {
                const val = e.target.value;
                setSelectedChannel(val === 'all' ? 'all' : Number(val));
                setPage(0);
              }}
              className="text-xs px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-slate-400"
            >
              <option value="all">{l('AllChannels', 'Tüm Kanallar')}</option>
              {BRANCH_BOX_CHANNELS.map((ch) => (
                <option key={ch} value={ch}>
                  {getChannelLabel(ch)}
                </option>
              ))}
            </select>
          </div>

          <button
            type="button"
            onClick={() => void loadHistory()}
            disabled={loading}
            className="px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-300 flex items-center gap-1.5 transition-colors"
          >
            <RefreshCw size={12} className={loading ? 'animate-spin' : ''} />
            <span>{l('Refresh', 'Yenile')}</span>
          </button>
        </div>

        {/* Error message */}
        {errorMsg && (
          <div className="m-4 p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 text-xs text-rose-700 dark:text-rose-300">
            {errorMsg}
          </div>
        )}

        {/* Content Table */}
        <div className="flex-1 overflow-y-auto p-6">
          {loading ? (
            <div className="space-y-2">
              {[1, 2, 3, 4].map((i) => (
                <div
                  key={i}
                  className="h-12 bg-slate-100 dark:bg-slate-800 rounded-xl animate-pulse"
                />
              ))}
            </div>
          ) : historyItems.length === 0 ? (
            <div className="py-12 text-center text-slate-500 space-y-2">
              <History size={32} className="mx-auto text-slate-300 dark:text-slate-600" />
              <p className="text-xs font-semibold">{l('NoHistoryFound', 'Kayıtlı kanal geçmişi bulunamadı.')}</p>
            </div>
          ) : (
            <div className="border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden shadow-2xs">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400 font-semibold">
                  <tr>
                    <th className="px-4 py-3">{l('OccurredAt', 'Zaman')}</th>
                    <th className="px-4 py-3">{l('Channel', 'Kanal')}</th>
                    <th className="px-4 py-3">{l('ErrorCode', 'Hata Kodu')}</th>
                    <th className="px-4 py-3">{l('ErrorSummary', 'Özet')}</th>
                    <th className="px-4 py-3">{l('CorrelationId', 'Korelasyon Kimliği')}</th>
                    <th className="px-4 py-3 text-center">{l('DeadLetter', 'Dead Letter')}</th>
                    <th className="px-4 py-3 text-center">{l('FullResync', 'Tam Eşitleme')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {historyItems.map((item) => (
                    <tr
                      key={item.id}
                      className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors"
                    >
                      <td className="px-4 py-3 whitespace-nowrap text-slate-700 dark:text-slate-300 font-medium">
                        {formatDate(item.occurredAt)}
                      </td>
                      <td className="px-4 py-3 font-semibold text-slate-900 dark:text-white">
                        {getChannelLabel(Number(item.channel))}
                      </td>
                      <td className="px-4 py-3 font-mono text-[11px]">
                        {item.errorCode ? (
                          <div className="space-y-0.5">
                            <span className="px-1.5 py-0.5 rounded bg-rose-50 text-rose-700 dark:bg-rose-950/50 dark:text-rose-300 border border-rose-200 dark:border-rose-900 font-semibold inline-block">
                              {item.errorCode}
                            </span>
                            {item.previousErrorCode && item.previousErrorCode !== item.errorCode && (
                              <div className="text-[10px] text-slate-400">
                                {l('Previous', 'Önceki')}: {item.previousErrorCode}
                              </div>
                            )}
                          </div>
                        ) : (
                          <span className="text-emerald-600 font-sans font-medium">{l('Clean', 'Temiz')}</span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-slate-600 dark:text-slate-300 max-w-xs truncate" title={item.errorSummary || ''}>
                        {item.errorSummary || '-'}
                      </td>
                      <td className="px-4 py-3 font-mono text-[11px] text-slate-500">
                        {item.correlationId ? (
                          <button
                            type="button"
                            onClick={() => handleCopy(item.correlationId!)}
                            className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 transition-colors"
                            title={l('ClickToCopy', 'Kopyalamak için tıklayın')}
                          >
                            <span>{item.correlationId.slice(0, 8)}...</span>
                            {copiedId === item.correlationId ? (
                              <Check size={11} className="text-emerald-500" />
                            ) : (
                              <Copy size={11} className="text-slate-400" />
                            )}
                          </button>
                        ) : (
                          '-'
                        )}
                      </td>
                      <td className="px-4 py-3 text-center">
                        {item.deadLetterCount > 0 ? (
                          <span className="px-2 py-0.5 rounded-full bg-rose-100 text-rose-800 dark:bg-rose-950/60 dark:text-rose-200 font-bold text-[11px]">
                            {item.deadLetterCount}
                          </span>
                        ) : (
                          <span className="text-slate-400">0</span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-center">
                        {item.fullResyncRequired ? (
                          <span className="inline-flex items-center gap-1 text-amber-700 dark:text-amber-400 font-semibold text-[11px]">
                            <RotateCcw size={12} />
                            <span>{l('Yes', 'Evet')}</span>
                          </span>
                        ) : (
                          <span className="text-slate-400">-</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Footer & Pagination */}
        <div className="px-6 py-3 bg-slate-50 dark:bg-slate-800/50 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between text-xs text-slate-600 dark:text-slate-400">
          <div>
            {l('TotalRecords', 'Toplam {0} kayıt', undefined, [totalCount])}
          </div>

          {totalPages > 1 && (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setPage((p) => Math.max(0, p - 1))}
                disabled={page === 0 || loading}
                className="p-1 rounded-lg border border-slate-200 dark:border-slate-700 disabled:opacity-40 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <ChevronLeft size={16} />
              </button>
              <span className="font-semibold text-slate-800 dark:text-slate-200">
                {page + 1} / {totalPages}
              </span>
              <button
                type="button"
                onClick={() => setPage((p) => Math.min(totalPages - 1, p + 1))}
                disabled={page >= totalPages - 1 || loading}
                className="p-1 rounded-lg border border-slate-200 dark:border-slate-700 disabled:opacity-40 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <ChevronRight size={16} />
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default BranchBoxChannelHistoryModal;
