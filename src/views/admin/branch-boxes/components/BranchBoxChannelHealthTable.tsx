import React, { useState } from 'react';
import {
  BookOpen,
  Users,
  Settings,
  ListTree,
  Boxes,
  ArrowUpCircle,
  KeyRound,
  DatabaseBackup,
  AlertOctagon,
  Copy,
  Check,
  History,
  Info,
} from 'lucide-react';
import { useLocalization } from '../../../../context/AbpContext';
import {
  BranchBoxChannel,
  BRANCH_BOX_CHANNELS,
  CHANNEL_NAMES,
  type BranchBoxChannelHealthDto,
} from '../../../../api/services/devices/branchBoxChannelHealthTypes';
import {
  BranchBoxChannelStateBadge,
  FullResyncRequiredBadge,
} from './BranchBoxChannelStateBadge';
import { BranchBoxChannelHistoryModal } from './BranchBoxChannelHistoryModal';

interface BranchBoxChannelHealthTableProps {
  boxId: string;
  boxName: string;
  channels: BranchBoxChannelHealthDto[];
  isHost?: boolean;
}

export const BranchBoxChannelHealthTable: React.FC<BranchBoxChannelHealthTableProps> = ({
  boxId,
  boxName,
  channels = [],
  isHost = false,
}) => {
  const { l } = useLocalization();
  const [historyModalChannel, setHistoryModalChannel] = useState<BranchBoxChannel | null>(null);
  const [copiedText, setCopiedText] = useState<string | null>(null);

  const handleCopy = (text: string) => {
    void navigator.clipboard.writeText(text);
    setCopiedText(text);
    setTimeout(() => setCopiedText(null), 2000);
  };

  const getChannelIcon = (channelNum: number) => {
    switch (channelNum) {
      case BranchBoxChannel.Catalog:
        return <BookOpen size={14} className="text-sky-500 shrink-0" />;
      case BranchBoxChannel.Identity:
        return <Users size={14} className="text-indigo-500 shrink-0" />;
      case BranchBoxChannel.Configuration:
        return <Settings size={14} className="text-slate-500 shrink-0" />;
      case BranchBoxChannel.Definitions:
        return <ListTree size={14} className="text-amber-500 shrink-0" />;
      case BranchBoxChannel.StockCommands:
        return <Boxes size={14} className="text-teal-500 shrink-0" />;
      case BranchBoxChannel.SoftwareRollout:
        return <ArrowUpCircle size={14} className="text-purple-500 shrink-0" />;
      case BranchBoxChannel.CertificateRotation:
        return <KeyRound size={14} className="text-emerald-500 shrink-0" />;
      case BranchBoxChannel.BootstrapRecovery:
        return <DatabaseBackup size={14} className="text-blue-500 shrink-0" />;
      default:
        return <Info size={14} className="text-slate-400 shrink-0" />;
    }
  };

  const getChannelLabel = (channelNum: number) => {
    const key = CHANNEL_NAMES[channelNum] || `Channel_${channelNum}`;
    return l(`Enum:BranchBoxChannel.${key}`, key);
  };

  const formatDate = (dateStr?: string | null) => {
    if (!dateStr) return '-';
    try {
      return new Date(dateStr).toLocaleString();
    } catch {
      return dateStr;
    }
  };

  const formatAge = (seconds?: number | null) => {
    if (seconds === null || seconds === undefined) return '-';
    if (seconds < 60) return `${seconds}s`;
    if (seconds < 3600) return `${Math.floor(seconds / 60)}d`;
    return `${Math.floor(seconds / 3600)}sa`;
  };

  // Build sorted channels list for all 8 standard channels
  const channelsMap = new Map<number, BranchBoxChannelHealthDto>();
  channels.forEach((c) => {
    channelsMap.set(Number(c.channel), c);
  });

  const allChannelsData = BRANCH_BOX_CHANNELS.map((chNum) => {
    const existing = channelsMap.get(chNum);
    if (existing) return existing;
    // Fallback if backend returned fewer channels (e.g. newer channel not yet reported)
    return {
      channel: chNum,
      state: 0,
      isDisabled: false,
      fullResyncRequired: false,
      capabilityVersion: 0,
      consecutiveFailureCount: 0,
      pendingCount: 0,
      deadLetterCount: 0,
    } as BranchBoxChannelHealthDto;
  });

  return (
    <div className="space-y-3" data-testid="branch-box-channel-health-table">
      <div className="border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden shadow-2xs bg-white dark:bg-slate-900">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400 font-semibold">
              <tr>
                <th className="px-4 py-3 min-w-[160px]">{l('Channel', 'Kanal')}</th>
                <th className="px-4 py-3 min-w-[150px]">{l('Status', 'Durum')}</th>
                <th className="px-4 py-3 min-w-[180px]">{l('TargetVsApplied', 'Hedef / Uygulanan')}</th>
                <th className="px-4 py-3 min-w-[150px]">{l('SuccessAndAttempt', 'Son Başarı / Deneme')}</th>
                <th className="px-4 py-3 text-center min-w-[110px]">{l('QueueAndDeadLetter', 'Kuyruk / DLQ')}</th>
                <th className="px-4 py-3 min-w-[200px]">{l('ActiveError', 'Etkin Hata')}</th>
                <th className="px-4 py-3 text-right">{l('Actions', 'İşlemler')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {allChannelsData.map((ch) => {
                const chNum = Number(ch.channel);
                const hasLag = ch.sequenceLag !== null && ch.sequenceLag !== undefined && ch.sequenceLag > 0;
                const hasError = Boolean(ch.errorCode);
                const hasDeadLetter = ch.deadLetterCount > 0;

                return (
                  <tr
                    key={chNum}
                    data-testid={`channel-row-${chNum}`}
                    className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors"
                  >
                    {/* Kanal Bilgisi */}
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        {getChannelIcon(chNum)}
                        <div>
                          <div className="font-bold text-slate-900 dark:text-white">
                            {getChannelLabel(chNum)}
                          </div>
                          <div className="text-[10px] text-slate-400">
                            {l('CapVersion', 'Yetkinlik: v{0}', undefined, [ch.capabilityVersion])}
                          </div>
                        </div>
                      </div>
                    </td>

                    {/* Durum & Rozetler */}
                    <td className="px-4 py-3">
                      <div className="flex flex-col items-start gap-1">
                        <BranchBoxChannelStateBadge
                          state={ch.state}
                          isDisabled={ch.isDisabled}
                          size="sm"
                        />
                        {ch.fullResyncRequired && (
                          <FullResyncRequiredBadge size="sm" />
                        )}
                      </div>
                    </td>

                    {/* Hedef / Uygulanan */}
                    <td className="px-4 py-3">
                      {ch.isDisabled ? (
                        <span className="text-slate-400 text-[11px]">-</span>
                      ) : (
                        <div className="space-y-1 text-[11px]">
                          <div className="flex items-center gap-1.5 font-mono">
                            <span className="text-slate-400 font-sans">{l('Applied', 'Uygulanan')}:</span>
                            <span className="font-semibold text-slate-800 dark:text-slate-200">
                              {ch.appliedVersion || (ch.appliedSequence !== null && ch.appliedSequence !== undefined ? `#${ch.appliedSequence}` : '-')}
                            </span>
                          </div>

                          {(ch.targetVersion || ch.targetSequence !== null) && (
                            <div className="flex items-center gap-1.5 font-mono text-slate-500">
                              <span className="font-sans">{l('Target', 'Hedef')}:</span>
                              <span>
                                {ch.targetVersion || (ch.targetSequence !== null && ch.targetSequence !== undefined ? `#${ch.targetSequence}` : '-')}
                              </span>
                            </div>
                          )}

                          {hasLag && (
                            <span className="inline-block px-1.5 py-0.2 rounded bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300 font-semibold text-[10px] border border-amber-200 dark:border-amber-800">
                              {l('SequenceLagCount', '{0} geride', undefined, [ch.sequenceLag])}
                            </span>
                          )}
                        </div>
                      )}
                    </td>

                    {/* Deneme & Başarı */}
                    <td className="px-4 py-3">
                      <div className="space-y-0.5 text-[11px]">
                        <div className="text-emerald-700 dark:text-emerald-400 font-medium">
                          {ch.lastSuccessAt ? formatDate(ch.lastSuccessAt) : '-'}
                        </div>
                        {ch.lastAttemptAt && ch.lastAttemptAt !== ch.lastSuccessAt && (
                          <div className="text-[10px] text-slate-400">
                            {l('Attempt', 'Deneme')}: {formatDate(ch.lastAttemptAt)}
                          </div>
                        )}
                        {ch.consecutiveFailureCount > 0 && (
                          <div className="text-[10px] text-rose-600 font-semibold">
                            {l('ConsecutiveFailures', '{0} ardışık hata', undefined, [ch.consecutiveFailureCount])}
                          </div>
                        )}
                      </div>
                    </td>

                    {/* Kuyruk & DLQ */}
                    <td className="px-4 py-3 text-center">
                      <div className="flex items-center justify-center gap-1.5 text-[11px]">
                        <span
                          className={`font-semibold ${ch.pendingCount > 0 ? 'text-slate-800 dark:text-slate-200' : 'text-slate-400'}`}
                          title={l('PendingCountTooltip', 'Bekleyen komut / paket sayısı')}
                        >
                          {ch.pendingCount}
                        </span>
                        <span className="text-slate-300 dark:text-slate-700">/</span>
                        {hasDeadLetter ? (
                          <span
                            className="px-1.5 py-0.5 rounded-full bg-rose-100 dark:bg-rose-950 text-rose-700 dark:text-rose-300 font-bold text-[10px] border border-rose-200 dark:border-rose-900"
                            title={l('DeadLetterTooltip', 'Müdahale bekleyen dead-letter sayısı')}
                          >
                            {ch.deadLetterCount} DLQ
                          </span>
                        ) : (
                          <span className="text-slate-400">0</span>
                        )}
                      </div>
                    </td>

                    {/* Etkin Hata */}
                    <td className="px-4 py-3">
                      {hasError ? (
                        <div className="space-y-1 text-[11px] max-w-xs">
                          <div className="flex items-center gap-1 text-rose-700 dark:text-rose-300 font-mono font-bold text-[10px] bg-rose-50 dark:bg-rose-950/40 px-1.5 py-0.5 rounded border border-rose-200 dark:border-rose-900 w-fit">
                            <AlertOctagon size={11} className="shrink-0" />
                            <span>{ch.errorCode}</span>
                          </div>

                          {ch.errorSummary && (
                            <div className="text-slate-700 dark:text-slate-300 truncate" title={ch.errorSummary}>
                              {ch.errorSummary}
                            </div>
                          )}

                          <div className="flex items-center gap-2 text-[10px] text-slate-400">
                            {ch.errorSince && (
                              <span>
                                {l('ErrorSince', 'Başlangıç: {0}', undefined, [formatDate(ch.errorSince)])}
                              </span>
                            )}
                            {ch.correlationId && (
                              <button
                                type="button"
                                onClick={() => handleCopy(ch.correlationId!)}
                                className="inline-flex items-center gap-0.5 text-slate-500 hover:text-slate-700 dark:hover:text-slate-200 font-mono"
                                title={l('CopyCorrelationId', 'Korelasyon kimliğini kopyala')}
                              >
                                <span>CID: {ch.correlationId.slice(0, 6)}...</span>
                                {copiedText === ch.correlationId ? (
                                  <Check size={10} className="text-emerald-500" />
                                ) : (
                                  <Copy size={10} />
                                )}
                              </button>
                            )}
                          </div>
                        </div>
                      ) : (
                        <span className="text-slate-400 text-[11px]">-</span>
                      )}
                    </td>

                    {/* İşlemler */}
                    <td className="px-4 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => setHistoryModalChannel(chNum)}
                        className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-800 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 transition-colors"
                        title={l('ViewChannelHistory', 'Kanal Geçmişini Gör')}
                      >
                        <History size={13} />
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* History Modal */}
      {historyModalChannel !== null && (
        <BranchBoxChannelHistoryModal
          isOpen={true}
          onClose={() => setHistoryModalChannel(null)}
          boxId={boxId}
          boxName={boxName}
          initialChannel={historyModalChannel}
          isHost={isHost}
        />
      )}
    </div>
  );
};

export default BranchBoxChannelHealthTable;
