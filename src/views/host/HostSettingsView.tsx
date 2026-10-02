import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  SlidersHorizontal,
  Mail,
  Clock,
  Package,
  Boxes,
  ShoppingCart,
  Sliders,
  Sparkles,
  RefreshCw,
  Copy,
  Check,
  Send,
  Loader2,
  Globe,
  HardDrive,
  ChefHat,
  ShieldCheck,
  Edit2,
  CheckCircle2,
  XCircle,
  Eye,
  EyeOff,
  Layers,
  Info,
  Search,
  Server,
  KeyRound,
  Shield,
  HelpCircle,
} from 'lucide-react';
import { useLocalization } from '../../context/AbpContext';
import {
  hostSettingsService,
  type EmailSettingsDto,
  type UpdateEmailSettingsDto,
  type SendTestEmailInput,
  type TimeZoneNameValueDto,
} from '../../api/services/host/hostSettingsService';
import {
  HOST_SETTING_DEFINITIONS,
  SETTING_CONTEXT_GROUPS,
  type HostSettingMetadata,
  type SettingContextGroup,
} from '../../api/services/host/hostSettingsMetadata';
import {
  EditHostSettingModal,
  type HostSettingItem,
} from './components/EditHostSettingModal';
import PageHeader from '../../components/common/PageHeader';
import Switch from '../../components/common/Switch';
import Toast from '../../components/common/Toast';
import { Modal, ModalHeader } from '../../components/common/Modal';
import LoadingSkeleton from '../../components/common/LoadingSkeleton';
import ErrorState from '../../components/common/ErrorState';
import { StatCard, StatsGrid } from '../../components/common/StatsCard';
import { DataTable, type Column } from '../../components/common/DataTable';
import { parseApiError } from '../../utils/apiErrorHandler';

type ActiveTab = 'all' | 'context-groups' | 'email' | 'timezone';

export const HostSettingsView: React.FC = () => {
  const { l } = useLocalization();

  // Tab & Filtreleme
  const [activeTab, setActiveTab] = useState<ActiveTab>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedGroup, setSelectedGroup] = useState<string>('all');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  // Yükleme & Hata
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<{ title: string; message: string } | null>(null);
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null);

  // Canlı Backend Verileri
  const [rawBackendSettings, setRawBackendSettings] = useState<Record<string, string>>({});

  // E-posta State
  const [emailSettings, setEmailSettings] = useState<EmailSettingsDto>({
    smtpHost: '',
    smtpPort: 25,
    smtpUserName: '',
    smtpPassword: '',
    smtpDomain: '',
    smtpEnableSsl: false,
    smtpUseDefaultCredentials: true,
    defaultFromAddress: '',
    defaultFromDisplayName: '',
  });
  const [showSmtpPassword, setShowSmtpPassword] = useState(false);
  const [savingEmail, setSavingEmail] = useState(false);

  // Test E-postası Modal State
  const [isTestEmailModalOpen, setIsTestEmailModalOpen] = useState(false);
  const [testEmailInput, setTestEmailInput] = useState<SendTestEmailInput>({
    targetEmailAddress: '',
    subject: 'GustoERP Host SMTP Test E-postası',
    body: 'Bu e-posta GustoERP Host Ayarları SMTP yapılandırmasını test etmek amacıyla gönderilmiştir.',
  });
  const [sendingTestEmail, setSendingTestEmail] = useState(false);

  // Zaman Dilimi State
  const [currentTimeZone, setCurrentTimeZone] = useState<string>('');
  const [timeZones, setTimeZones] = useState<TimeZoneNameValueDto[]>([]);
  const [selectedTimeZone, setSelectedTimeZone] = useState<string>('');
  const [savingTimeZone, setSavingTimeZone] = useState(false);
  const [serverTime, setServerTime] = useState<string>('');

  // Ayar Düzenleme Modalı State
  const [editingSetting, setEditingSetting] = useState<HostSettingItem | null>(null);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);

  // Tüm Verileri Yükle
  const loadAllData = useCallback(async () => {
    try {
      setError(null);
      const [backendSettings, email, tz, tzList] = await Promise.all([
        hostSettingsService.getAllHostSettings().catch(() => ({})),
        hostSettingsService.getEmailSettings().catch(() => ({
          smtpPort: 25,
          smtpEnableSsl: false,
          smtpUseDefaultCredentials: true,
        })),
        hostSettingsService.getTimeZone().catch(() => ''),
        hostSettingsService.getTimeZones().catch(() => []),
      ]);

      setRawBackendSettings(backendSettings);
      setEmailSettings(email);
      setCurrentTimeZone(tz);
      setSelectedTimeZone(tz);
      setTimeZones(tzList);
      setServerTime(new Date().toLocaleTimeString());
    } catch (err: unknown) {
      const parsed = parseApiError(err, l('HostSettingsLoadError', 'Host ayarları yüklenemedi.'));
      setError({ title: l('Error', 'Hata'), message: parsed.message });
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [l]);

  useEffect(() => {
    void loadAllData();
  }, [loadAllData]);

  // Canlı saat sayacı
  useEffect(() => {
    const timer = setInterval(() => {
      setServerTime(new Date().toLocaleTimeString());
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  const handleRefresh = async () => {
    setRefreshing(true);
    await loadAllData();
  };

  // Birleştirilmiş Ayarlar Listesi
  const combinedSettingsList = useMemo<HostSettingItem[]>(() => {
    const mapped: HostSettingItem[] = HOST_SETTING_DEFINITIONS.map((def) => {
      const liveVal = rawBackendSettings[def.key] ?? def.defaultValue;
      return {
        ...def,
        currentValue: liveVal,
      };
    });

    // Backend'de olup statik tanımlarımızda bulunmayan dinamik ayarları da ekle
    const knownKeys = new Set(HOST_SETTING_DEFINITIONS.map((d) => d.key));
    Object.entries(rawBackendSettings).forEach(([key, val]) => {
      if (!knownKeys.has(key)) {
        mapped.push({
          key,
          displayName: key,
          description: 'Sistem dinamik yapılandırma anahtarı',
          contextGroup: 'shared',
          contextGroupTitle: 'Diğer / Sistem',
          providerClass: 'DynamicProvider',
          settingsClass: 'SystemSettings',
          defaultValue: val,
          currentValue: val,
          valueType: val === 'true' || val === 'false' ? 'boolean' : !isNaN(Number(val)) ? 'number' : 'string',
          isVisibleToClients: true,
          isEditable: false,
        });
      }
    });

    return mapped;
  }, [rawBackendSettings]);

  // Filtrelenmiş Ayarlar
  const filteredSettings = useMemo(() => {
    return combinedSettingsList.filter((item) => {
      const matchesSearch =
        searchQuery === '' ||
        item.key.toLowerCase().includes(searchQuery.toLowerCase()) ||
        item.displayName.toLowerCase().includes(searchQuery.toLowerCase()) ||
        item.providerClass.toLowerCase().includes(searchQuery.toLowerCase()) ||
        item.settingsClass.toLowerCase().includes(searchQuery.toLowerCase()) ||
        item.description.toLowerCase().includes(searchQuery.toLowerCase());

      const matchesGroup = selectedGroup === 'all' || item.contextGroup === selectedGroup;

      return matchesSearch && matchesGroup;
    });
  }, [combinedSettingsList, searchQuery, selectedGroup]);

  // Kopyalama
  const handleCopy = (text: string) => {
    void navigator.clipboard.writeText(text);
    setCopiedKey(text);
    setToast({
      message: l('CopiedSettingKey', 'Ayar anahtarı panoya kopyalandı'),
      type: 'success',
    });
    setTimeout(() => setCopiedKey(null), 2500);
  };

  // Ayar Düzenleme Modalı Aç
  const handleOpenEdit = (setting: HostSettingItem) => {
    setEditingSetting(setting);
    setIsEditModalOpen(true);
  };

  // Ayar Kaydetme
  const handleSaveSetting = async (key: string, value: string) => {
    try {
      await hostSettingsService.updateHostSetting(key, value);
      setRawBackendSettings((prev) => ({ ...prev, [key]: value }));
      setToast({
        message: l('SettingUpdated', 'Ayar başarıyla güncellendi.'),
        type: 'success',
      });
      void loadAllData();
    } catch (err: unknown) {
      const parsed = parseApiError(err, l('HostSettingsSaveError', 'Ayar kaydedilirken hata oluştu.'));
      throw new Error(parsed.message);
    }
  };

  // E-posta Ayarlarını Kaydet
  const handleSaveEmailSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingEmail(true);
    try {
      const input: UpdateEmailSettingsDto = {
        ...emailSettings,
        smtpPort: Number(emailSettings.smtpPort) || 25,
      };
      await hostSettingsService.updateEmailSettings(input);
      setToast({
        message: l('HostSettingsSaved', 'Ayarlar başarıyla kaydedildi.'),
        type: 'success',
      });
      await loadAllData();
    } catch (err: unknown) {
      const parsed = parseApiError(err, l('HostSettingsSaveError', 'Ayarlar kaydedilirken hata oluştu.'));
      setToast({ message: parsed.message, type: 'error' });
    } finally {
      setSavingEmail(false);
    }
  };

  // Test E-postası Gönder
  const handleSendTestEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!testEmailInput.targetEmailAddress) return;
    setSendingTestEmail(true);
    try {
      await hostSettingsService.sendTestEmail(testEmailInput);
      setToast({
        message: l('TestEmailSuccess', 'Test e-postası başarıyla iletildi!'),
        type: 'success',
      });
      setIsTestEmailModalOpen(false);
    } catch (err: unknown) {
      const parsed = parseApiError(err, l('TestEmailFailed', 'Test e-postası gönderilemedi.'));
      setToast({ message: parsed.message, type: 'error' });
    } finally {
      setSendingTestEmail(false);
    }
  };

  // Zaman Dilimini Kaydet
  const handleSaveTimeZone = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedTimeZone) return;
    setSavingTimeZone(true);
    try {
      await hostSettingsService.updateTimeZone(selectedTimeZone);
      setCurrentTimeZone(selectedTimeZone);
      setToast({
        message: l('TimezoneUpdated', 'Zaman dilimi başarıyla güncellendi.'),
        type: 'success',
      });
    } catch (err: unknown) {
      const parsed = parseApiError(err, l('HostSettingsSaveError', 'Ayarlar kaydedilirken hata oluştu.'));
      setToast({ message: parsed.message, type: 'error' });
    } finally {
      setSavingTimeZone(false);
    }
  };

  const getContextIcon = (group: SettingContextGroup) => {
    switch (group) {
      case 'product':
        return <Package className="w-4 h-4 text-amber-500" />;
      case 'inventory':
        return <Boxes className="w-4 h-4 text-emerald-500" />;
      case 'recipe':
        return <ChefHat className="w-4 h-4 text-orange-500" />;
      case 'order':
        return <ShoppingCart className="w-4 h-4 text-blue-500" />;
      case 'shared':
        return <Sliders className="w-4 h-4 text-indigo-500" />;
      case 'onboarding':
        return <Sparkles className="w-4 h-4 text-purple-500" />;
      case 'sync':
        return <RefreshCw className="w-4 h-4 text-cyan-500" />;
      case 'devices':
        return <HardDrive className="w-4 h-4 text-rose-500" />;
      case 'localization':
        return <Globe className="w-4 h-4 text-teal-500" />;
      case 'email':
        return <Mail className="w-4 h-4 text-sky-500" />;
      case 'timezone':
        return <Clock className="w-4 h-4 text-amber-600" />;
      case 'identity':
        return <ShieldCheck className="w-4 h-4 text-green-600" />;
      default:
        return <SlidersHorizontal className="w-4 h-4 text-slate-500" />;
    }
  };

  const renderSettingValue = (val: string, type: string) => {
    if (type === 'boolean' || val === 'true' || val === 'false') {
      const isTrue = val === 'true';
      return (
        <span
          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold border ${
            isTrue
              ? 'bg-emerald-50 text-emerald-700 border-emerald-200/60 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800/40'
              : 'bg-rose-50 text-rose-700 border-rose-200/60 dark:bg-rose-950/40 dark:text-rose-300 dark:border-rose-800/40'
          }`}
        >
          {isTrue ? <CheckCircle2 className="w-3.5 h-3.5" /> : <XCircle className="w-3.5 h-3.5" />}
          <span>{isTrue ? 'true' : 'false'}</span>
        </span>
      );
    }

    return (
      <span className="font-mono text-xs px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200 border border-slate-200/60 dark:border-slate-700/60 inline-block max-w-[200px] truncate" title={val}>
        {val}
      </span>
    );
  };

  // DataTable Kolonları
  const settingColumns = useMemo<Column<HostSettingItem>[]>(() => [
    {
      key: 'key',
      title: l('SettingKey', 'Ayar / Tanım'),
      sortable: true,
      render: (item) => (
        <div className="space-y-1 py-1 max-w-md">
          <div className="font-bold text-slate-900 dark:text-slate-100 text-xs flex items-center gap-1.5">
            <span>{item.displayName}</span>
            {item.isEditable && (
              <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded-md bg-indigo-50 text-indigo-700 dark:bg-indigo-950/50 dark:text-indigo-300 border border-indigo-200/60 dark:border-indigo-800/40">
                {l('EditableBadge', 'Düzenlenebilir')}
              </span>
            )}
          </div>
          <div className="font-mono text-[11px] text-slate-500 dark:text-slate-400 break-all select-all">
            {item.key}
          </div>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 line-clamp-2 leading-relaxed">
            {item.description}
          </p>
        </div>
      ),
    },
    {
      key: 'contextGroup',
      title: l('Context', 'Bağlam / Sağlayıcı'),
      sortable: true,
      render: (item) => (
        <div className="space-y-1 py-1">
          <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200 text-xs font-semibold border border-slate-200/60 dark:border-slate-700/60">
            {getContextIcon(item.contextGroup)}
            <span>{item.contextGroupTitle}</span>
          </div>
          <div className="text-[10px] font-mono text-slate-500 dark:text-slate-400">
            {item.settingsClass}
          </div>
          <div className="text-[10px] text-slate-400 dark:text-slate-500">
            {item.providerClass}
          </div>
        </div>
      ),
    },
    {
      key: 'currentValue',
      title: l('SettingValue', 'Mevcut Değer'),
      sortable: true,
      render: (item) => renderSettingValue(item.currentValue, item.valueType),
    },
    {
      key: 'defaultValue',
      title: l('Default', 'Varsayılan'),
      render: (item) => (
        <span className="font-mono text-xs text-slate-500 dark:text-slate-400">
          {item.defaultValue ?? '-'}
        </span>
      ),
    },
    {
      key: 'isVisibleToClients',
      title: l('ClientVisibility', 'İstemciye Açık'),
      align: 'center',
      render: (item) => (
        <span
          className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold ${
            item.isVisibleToClients
              ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300 border border-emerald-200/50 dark:border-emerald-800/40'
              : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400 border border-slate-200 dark:border-slate-700'
          }`}
        >
          {item.isVisibleToClients ? l('Yes', 'Evet') : l('No', 'Hayır')}
        </span>
      ),
    },
  ], [l]);

  if (loading) {
    return (
      <div className="space-y-6">
        <LoadingSkeleton className="h-20 w-full rounded-2xl" />
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <LoadingSkeleton className="h-28 rounded-2xl" />
          <LoadingSkeleton className="h-28 rounded-2xl" />
          <LoadingSkeleton className="h-28 rounded-2xl" />
          <LoadingSkeleton className="h-28 rounded-2xl" />
        </div>
        <LoadingSkeleton className="h-96 w-full rounded-2xl" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="space-y-6">
        <ErrorState title={error.title} message={error.message} onRetry={() => void loadAllData()} />
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-in fade-in duration-150">
      {/* Toast Bildirimi */}
      {toast && (
        <Toast
          message={toast.message}
          type={toast.type}
          onClose={() => setToast(null)}
        />
      )}

      {/* Sayfa Başlığı */}
      <PageHeader
        title={l('HostSettings', 'Host Ayarları')}
        description={l(
          'HostSettingsDescription',
          'Sistem geneli SMTP e-posta, zaman dilimi ve tüm backend modüllerine ait host ayarlarını yönetin.'
        )}
        icon={SlidersHorizontal}
        iconColor="text-indigo-600 dark:text-indigo-400"
        badgeBgClass="bg-indigo-50 dark:bg-indigo-950/40"
        badgeBorderClass="border-indigo-100 dark:border-indigo-900/40"
        actions={
          <button
            type="button"
            onClick={() => void handleRefresh()}
            disabled={refreshing}
            className="flex items-center gap-2 px-3.5 py-2 text-xs font-semibold rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 shadow-2xs transition-all disabled:opacity-50 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
            <span>{refreshing ? l('Reloading', 'Yenileniyor...') : l('ReloadSettings', 'Ayarları Yenile')}</span>
          </button>
        }
      />

      {/* Üst İstatistik Kartları */}
      <StatsGrid columns={4}>
        <StatCard
          title={l('TotalHostSettings', 'Toplam Host Ayarı')}
          value={combinedSettingsList.length}
          icon={SlidersHorizontal}
          iconColor="text-indigo-600 dark:text-indigo-400"
          iconBgClass="bg-indigo-50 dark:bg-indigo-950/40"
          subtext={l('TotalHostSettingsSubtext', 'Tüm sağlayıcı ve bağlamlar')}
        />
        <StatCard
          title={l('ActiveSmtpStatus', 'E-posta Durumu')}
          value={emailSettings.smtpHost ? emailSettings.smtpHost : l('SmtpNotConfigured', 'Yapılandırılmadı')}
          icon={Mail}
          iconColor={emailSettings.smtpHost ? 'text-emerald-600 dark:text-emerald-400' : 'text-amber-600 dark:text-amber-400'}
          iconBgClass={emailSettings.smtpHost ? 'bg-emerald-50 dark:bg-emerald-950/40' : 'bg-amber-50 dark:bg-amber-950/40'}
          subtext={
            emailSettings.smtpHost
              ? emailSettings.smtpEnableSsl
                ? `Port: ${emailSettings.smtpPort} · SSL/TLS Aktif`
                : `Port: ${emailSettings.smtpPort} · Standart Bağlantı`
              : l('SmtpNotConfiguredSubtext', 'SMTP sunucusu bekleniyor')
          }
        />
        <StatCard
          title={l('CurrentTimezone', 'Mevcut Zaman Dilimi')}
          value={currentTimeZone || 'Europe/Istanbul'}
          icon={Clock}
          iconColor="text-blue-600 dark:text-blue-400"
          iconBgClass="bg-blue-50 dark:bg-blue-950/40"
          subtext={l('ServerTimeZoneSubtext', 'Sistem varsayılan bölgesi')}
        />
        <StatCard
          title={l('CurrentServerTime', 'Sunucu Saati')}
          value={serverTime || '--:--:--'}
          icon={Layers}
          iconColor="text-purple-600 dark:text-purple-400"
          iconBgClass="bg-purple-50 dark:bg-purple-950/40"
          subtext={l('LiveClockSubtext', 'Canlı senkronize saat')}
        />
      </StatsGrid>

      {/* Segmented Tab Navigasyon Barı */}
      <div
        role="tablist"
        aria-label={l('HostSettingsTabs', 'Host ayar sekmeleri')}
        className="flex flex-wrap items-center gap-2 border-b border-slate-200 pb-2 dark:border-slate-800"
      >
        <button
          type="button"
          role="tab"
          data-testid="tab-all"
          aria-selected={activeTab === 'all'}
          onClick={() => setActiveTab('all')}
          className={`flex items-center gap-2 px-4 py-2.5 text-xs font-bold rounded-xl transition-all cursor-pointer ${
            activeTab === 'all'
              ? 'bg-indigo-600 text-white shadow-md shadow-indigo-600/20'
              : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-800 shadow-2xs'
          }`}
        >
          <SlidersHorizontal size={15} />
          <span>{l('SystemSettingsTab', 'Tüm Host Ayarları')}</span>
          <span
            className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${
              activeTab === 'all'
                ? 'bg-white/20 text-white'
                : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400'
            }`}
          >
            {combinedSettingsList.length}
          </span>
        </button>

        <button
          type="button"
          role="tab"
          data-testid="tab-context-groups"
          aria-selected={activeTab === 'context-groups'}
          onClick={() => setActiveTab('context-groups')}
          className={`flex items-center gap-2 px-4 py-2.5 text-xs font-bold rounded-xl transition-all cursor-pointer ${
            activeTab === 'context-groups'
              ? 'bg-indigo-600 text-white shadow-md shadow-indigo-600/20'
              : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-800 shadow-2xs'
          }`}
        >
          <Layers size={15} />
          <span>{l('ContextGroupsTab', 'Bağlam & Modül Grupları')}</span>
          <span
            className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${
              activeTab === 'context-groups'
                ? 'bg-white/20 text-white'
                : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400'
            }`}
          >
            {SETTING_CONTEXT_GROUPS.length}
          </span>
        </button>

        <button
          type="button"
          role="tab"
          data-testid="tab-email"
          aria-selected={activeTab === 'email'}
          onClick={() => setActiveTab('email')}
          className={`flex items-center gap-2 px-4 py-2.5 text-xs font-bold rounded-xl transition-all cursor-pointer ${
            activeTab === 'email'
              ? 'bg-indigo-600 text-white shadow-md shadow-indigo-600/20'
              : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-800 shadow-2xs'
          }`}
        >
          <Mail size={15} />
          <span>{l('EmailSettingsTab', 'E-posta (SMTP)')}</span>
          <span
            className={`w-2 h-2 rounded-full ${
              emailSettings.smtpHost ? 'bg-emerald-400 animate-pulse' : 'bg-amber-400'
            }`}
          />
        </button>

        <button
          type="button"
          role="tab"
          data-testid="tab-timezone"
          aria-selected={activeTab === 'timezone'}
          onClick={() => setActiveTab('timezone')}
          className={`flex items-center gap-2 px-4 py-2.5 text-xs font-bold rounded-xl transition-all cursor-pointer ${
            activeTab === 'timezone'
              ? 'bg-indigo-600 text-white shadow-md shadow-indigo-600/20'
              : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-800 shadow-2xs'
          }`}
        >
          <Clock size={15} />
          <span>{l('TimezoneSettingsTab', 'Zaman Dilimi & Saat')}</span>
        </button>
      </div>

      {/* SEKME 1: Tüm Host Ayarları */}
      {activeTab === 'all' && (
        <section role="tabpanel" className="space-y-4">
          {/* Modern Filtre & Kategori Çubuğu */}
          <div className="p-3.5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xs flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
            {/* Arama Alanı */}
            <div className="relative flex-1 min-w-[240px]">
              <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={l('AllSettingsSearchPlaceholder', 'Ayar anahtarı, açıklama veya sağlayıcı ara...')}
                className="w-full pl-9 pr-9 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/50 text-xs text-slate-800 dark:text-slate-200 placeholder-slate-400 focus:outline-hidden focus:ring-2 focus:ring-indigo-500 shadow-2xs"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  aria-label={l('ClearSearch', 'Aramayı temizle')}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 text-xs cursor-pointer"
                >
                  ✕
                </button>
              )}
            </div>

            {/* Kategori Filtresi */}
            <div className="flex items-center gap-1.5 overflow-x-auto py-0.5">
              <button
                type="button"
                onClick={() => setSelectedGroup('all')}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap transition-all cursor-pointer ${
                  selectedGroup === 'all'
                    ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900 shadow-2xs'
                    : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-400 border border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800'
                }`}
              >
                {l('CategoryAll', 'Tümü')} ({combinedSettingsList.length})
              </button>
              {SETTING_CONTEXT_GROUPS.map((grp) => {
                const count = combinedSettingsList.filter((s) => s.contextGroup === grp.id).length;
                const isSelected = selectedGroup === grp.id;
                return (
                  <button
                    key={grp.id}
                    type="button"
                    onClick={() => setSelectedGroup(grp.id)}
                    className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap transition-all cursor-pointer ${
                      isSelected
                        ? 'bg-indigo-600 text-white shadow-2xs shadow-indigo-600/20'
                        : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-400 border border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800'
                    }`}
                  >
                    {getContextIcon(grp.id)}
                    <span>{grp.title}</span>
                    <span className={isSelected ? 'text-indigo-200' : 'text-slate-400'}>
                      ({count})
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* DataTable */}
          <DataTable<HostSettingItem>
            data={filteredSettings}
            columns={settingColumns}
            keyExtractor={(item) => item.key}
            initialPageSize={50}
            pageSizeOptions={[15, 25, 50, 100]}
            actions={(item) => (
              <div className="flex items-center justify-end gap-1.5">
                <button
                  type="button"
                  onClick={() => handleCopy(item.key)}
                  className="p-1.5 rounded-xl border border-slate-200 dark:border-slate-800 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500 hover:text-slate-700 dark:hover:text-slate-200 transition-colors shadow-2xs cursor-pointer"
                  title={l('Copy', 'Anahtarı Kopyala')}
                >
                  {copiedKey === item.key ? (
                    <Check className="w-3.5 h-3.5 text-emerald-500" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" />
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => handleOpenEdit(item)}
                  disabled={!item.isEditable}
                  className={`flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-bold transition-all shadow-2xs ${
                    item.isEditable
                      ? 'bg-indigo-50 dark:bg-indigo-950/50 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800 hover:bg-indigo-100 dark:hover:bg-indigo-900 cursor-pointer'
                      : 'bg-slate-50 dark:bg-slate-900 text-slate-400 border border-slate-200 dark:border-slate-800 opacity-40 cursor-not-allowed'
                  }`}
                  title={item.isEditable ? l('EditSetting', 'Düzenle') : l('ReadOnlySetting', 'Yalnızca İlgili Modülden Yönetilebilir')}
                >
                  <Edit2 className="w-3.5 h-3.5" />
                  <span>{l('EditSetting', 'Düzenle')}</span>
                </button>
              </div>
            )}
            emptyText={l('NoSettingsFound', 'Ayar bulunamadı')}
            emptySubtext={l('NoSettingsMatchQuery', 'Arama kriterlerinize uygun sistem ayarı bulunamadı.')}
          />
        </section>
      )}

      {/* SEKME 2: Bağlam & Modül Grupları */}
      {activeTab === 'context-groups' && (
        <section role="tabpanel" className="space-y-6">
          <div className="rounded-2xl border border-indigo-200 dark:border-indigo-900/40 bg-indigo-50/50 dark:bg-indigo-950/20 p-4 text-xs text-indigo-950 dark:text-indigo-300 flex items-start gap-3 shadow-2xs">
            <Info size={16} className="text-indigo-600 dark:text-indigo-400 mt-0.5 shrink-0" />
            <div className="leading-relaxed">
              <span className="font-bold text-indigo-900 dark:text-indigo-200">
                {l('ContextGroupsExplanationTitle', 'SettingDefinitionProvider & Settings Sınıf Mimarisi:')}
              </span>
              <p className="mt-1 text-slate-600 dark:text-slate-400">
                Backend tarafında ABP ve GustoERP etki alanı için tespit edilen 9 <code className="font-mono font-semibold px-1 rounded bg-indigo-100 dark:bg-indigo-900/60 text-indigo-800 dark:text-indigo-300">SettingDefinitionProvider</code> ve
                ilişkili <code className="font-mono font-semibold px-1 rounded bg-indigo-100 dark:bg-indigo-900/60 text-indigo-800 dark:text-indigo-300">Settings</code> sınıfları bağlamlarına göre aşağıda modüler kartlar halinde sunulmuştur.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 items-start">
            {SETTING_CONTEXT_GROUPS.map((group) => {
              const groupSettings = combinedSettingsList.filter((s) => s.contextGroup === group.id);
              if (groupSettings.length === 0) return null;

              return (
                <div
                  key={group.id}
                  className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xs overflow-hidden flex flex-col transition-all hover:border-slate-300 dark:hover:border-slate-700"
                >
                  {/* Kart Başlığı */}
                  <div className="p-4 bg-slate-50/80 dark:bg-slate-800/40 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 flex items-center justify-center shadow-2xs shrink-0">
                        {getContextIcon(group.id)}
                      </div>
                      <div>
                        <h3 className="font-bold text-sm text-slate-900 dark:text-white">{group.title}</h3>
                        <p className="text-xs text-slate-500 dark:text-slate-400">{group.description}</p>
                      </div>
                    </div>
                    <span className="text-xs font-bold px-2.5 py-1 rounded-full bg-indigo-50 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300 border border-indigo-200/50 dark:border-indigo-800/40 shrink-0">
                      {groupSettings.length} ayar
                    </span>
                  </div>

                  {/* Sağlayıcı & Sınıf Bilgi Şeridi */}
                  <div className="px-4 py-2 text-[11px] bg-slate-100/60 dark:bg-slate-900/60 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 font-mono text-slate-500 dark:text-slate-400">
                    <span>Sağlayıcı: {group.providers.join(', ')}</span>
                    <span>Sınıf: {group.settingsClasses.join(', ')}</span>
                  </div>

                  {/* Ayar Satırları */}
                  <div className="divide-y divide-slate-100 dark:divide-slate-800/60 flex-1">
                    {groupSettings.map((st) => (
                      <div
                        key={st.key}
                        className="p-3.5 hover:bg-slate-50/60 dark:hover:bg-slate-800/30 transition-colors flex items-center justify-between gap-3"
                      >
                        <div className="space-y-1 max-w-[68%]">
                          <div className="font-bold text-xs text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
                            <span>{st.displayName}</span>
                            <button
                              type="button"
                              onClick={() => handleCopy(st.key)}
                              className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
                              title={l('Copy', 'Anahtarı Kopyala')}
                            >
                              <Copy className="w-3 h-3" />
                            </button>
                          </div>
                          <div className="text-[11px] text-slate-500 dark:text-slate-400 line-clamp-1">
                            {st.description}
                          </div>
                          <div className="text-[10px] text-slate-400 dark:text-slate-500 font-mono">
                            Varsayılan: {st.defaultValue}
                          </div>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          <div>{renderSettingValue(st.currentValue, st.valueType)}</div>
                          <button
                            type="button"
                            onClick={() => handleOpenEdit(st)}
                            disabled={!st.isEditable}
                            className={`p-1.5 rounded-xl border transition-all shadow-2xs ${
                              st.isEditable
                                ? 'border-indigo-200 dark:border-indigo-800 bg-indigo-50 dark:bg-indigo-950/50 text-indigo-700 dark:text-indigo-300 hover:bg-indigo-100 cursor-pointer'
                                : 'border-slate-200 dark:border-slate-800 text-slate-400 opacity-40 cursor-not-allowed'
                            }`}
                            title={st.isEditable ? l('EditSetting', 'Düzenle') : l('ReadOnlySetting', 'Yalnızca İlgili Modülden Yönetilebilir')}
                          >
                            <Edit2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* SEKME 3: E-posta (SMTP) */}
      {activeTab === 'email' && (
        <section role="tabpanel" className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
          <div className="lg:col-span-2">
            <form onSubmit={handleSaveEmailSettings} className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 shadow-xs space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-100 dark:border-slate-800">
                <div>
                  <h3 className="text-base font-bold text-slate-900 dark:text-white">
                    {l('EmailSettingsTab', 'E-posta (SMTP) Yapılandırması')}
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    {l('EmailSettingsTabDesc', 'Sistem tarafından gönderilen davet, bildirim ve rapor e-postaları için SMTP sunucu yapılandırması.')}
                  </p>
                </div>
                <span
                  className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold border ${
                    emailSettings.smtpHost
                      ? 'bg-emerald-50 text-emerald-700 border-emerald-200/60 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800/40'
                      : 'bg-amber-50 text-amber-700 border-amber-200/60 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-800/40'
                  }`}
                >
                  <span className={`w-2 h-2 rounded-full ${emailSettings.smtpHost ? 'bg-emerald-500 animate-pulse' : 'bg-amber-500'}`} />
                  {emailSettings.smtpHost ? l('SmtpConfigured', 'SMTP Bağlantısı Aktif') : l('SmtpNotConfigured', 'Yapılandırılmadı')}
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                    <Server size={14} className="text-indigo-500" />
                    <span>{l('SmtpHost', 'SMTP Sunucu Adresi')} *</span>
                  </label>
                  <input
                    type="text"
                    value={emailSettings.smtpHost ?? ''}
                    onChange={(e) => setEmailSettings({ ...emailSettings, smtpHost: e.target.value })}
                    placeholder="smtp.example.com"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/40 text-xs font-mono text-slate-800 dark:text-slate-200 focus:outline-hidden focus:ring-2 focus:ring-indigo-500 shadow-2xs"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-slate-700 dark:text-slate-300">
                    {l('SmtpPort', 'SMTP Port Numarası')} *
                  </label>
                  <input
                    type="number"
                    value={emailSettings.smtpPort}
                    onChange={(e) => setEmailSettings({ ...emailSettings, smtpPort: parseInt(e.target.value, 10) || 0 })}
                    placeholder="587"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/40 text-xs font-mono text-slate-800 dark:text-slate-200 focus:outline-hidden focus:ring-2 focus:ring-indigo-500 shadow-2xs"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-slate-700 dark:text-slate-300">
                    {l('SmtpUserName', 'Kullanıcı Adı')}
                  </label>
                  <input
                    type="text"
                    value={emailSettings.smtpUserName ?? ''}
                    onChange={(e) => setEmailSettings({ ...emailSettings, smtpUserName: e.target.value })}
                    placeholder="user@example.com"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/40 text-xs text-slate-800 dark:text-slate-200 focus:outline-hidden focus:ring-2 focus:ring-indigo-500 shadow-2xs"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                    <KeyRound size={14} className="text-indigo-500" />
                    <span>{l('SmtpPassword', 'SMTP Şifresi')}</span>
                  </label>
                  <div className="relative">
                    <input
                      type={showSmtpPassword ? 'text' : 'password'}
                      value={emailSettings.smtpPassword ?? ''}
                      onChange={(e) => setEmailSettings({ ...emailSettings, smtpPassword: e.target.value })}
                      placeholder="••••••••••••"
                      className="w-full px-3.5 py-2.5 pr-10 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/40 text-xs text-slate-800 dark:text-slate-200 focus:outline-hidden focus:ring-2 focus:ring-indigo-500 shadow-2xs"
                    />
                    <button
                      type="button"
                      onClick={() => setShowSmtpPassword(!showSmtpPassword)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
                    >
                      {showSmtpPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-slate-700 dark:text-slate-300">
                    {l('DefaultFromAddress', 'Varsayılan Gönderen E-postası')}
                  </label>
                  <input
                    type="email"
                    value={emailSettings.defaultFromAddress ?? ''}
                    onChange={(e) => setEmailSettings({ ...emailSettings, defaultFromAddress: e.target.value })}
                    placeholder="noreply@gustoerp.com"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/40 text-xs text-slate-800 dark:text-slate-200 focus:outline-hidden focus:ring-2 focus:ring-indigo-500 shadow-2xs"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-slate-700 dark:text-slate-300">
                    {l('DefaultFromDisplayName', 'Gönderen Görünen Adı')}
                  </label>
                  <input
                    type="text"
                    value={emailSettings.defaultFromDisplayName ?? ''}
                    onChange={(e) => setEmailSettings({ ...emailSettings, defaultFromDisplayName: e.target.value })}
                    placeholder="GustoERP Sistem"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/40 text-xs text-slate-800 dark:text-slate-200 focus:outline-hidden focus:ring-2 focus:ring-indigo-500 shadow-2xs"
                  />
                </div>
              </div>

              {/* SSL ve Varsayılan Kimlik Anahtarları */}
              <div className="space-y-3 pt-3 border-t border-slate-100 dark:border-slate-800">
                <div className="flex items-center justify-between p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/30">
                  <div className="space-y-0.5">
                    <div className="text-xs font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                      <Shield size={14} className="text-emerald-500" />
                      <span>{l('SmtpEnableSsl', 'SSL / TLS Şifreleme')}</span>
                    </div>
                    <div className="text-xs text-slate-500 dark:text-slate-400">
                      {l('SmtpEnableSslDesc', 'Sunucuyla güvenli şifreli bağlantı (STARTTLS/SSL) kurar.')}
                    </div>
                  </div>
                  <Switch
                    checked={emailSettings.smtpEnableSsl}
                    onChange={(checked) => setEmailSettings({ ...emailSettings, smtpEnableSsl: checked })}
                  />
                </div>

                <div className="flex items-center justify-between p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/30">
                  <div className="space-y-0.5">
                    <div className="text-xs font-bold text-slate-900 dark:text-white">
                      {l('SmtpUseDefaultCredentials', 'Varsayılan Kimlik Bilgilerini Kullan')}
                    </div>
                    <div className="text-xs text-slate-500 dark:text-slate-400">
                      {l('SmtpUseDefaultCredentialsDesc', 'İşletim sistemi ortam kimlik doğrulamasını etkinleştirir.')}
                    </div>
                  </div>
                  <Switch
                    checked={emailSettings.smtpUseDefaultCredentials}
                    onChange={(checked) => setEmailSettings({ ...emailSettings, smtpUseDefaultCredentials: checked })}
                  />
                </div>
              </div>

              {/* Form Alt Butonları */}
              <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setIsTestEmailModalOpen(true)}
                  className="flex items-center gap-2 px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-bold text-slate-700 dark:text-slate-300 transition-all shadow-2xs cursor-pointer"
                >
                  <Send className="w-3.5 h-3.5 text-indigo-500" />
                  <span>{l('SendTestEmail', 'Test E-postası Gönder')}</span>
                </button>

                <button
                  type="submit"
                  disabled={savingEmail}
                  className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold transition-all shadow-md shadow-indigo-600/20 disabled:opacity-50 cursor-pointer"
                >
                  {savingEmail ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      <span>{l('Saving', 'Kaydediliyor...')}</span>
                    </>
                  ) : (
                    <span>{l('HostSettingsSaveAction', 'Ayarları Kaydet')}</span>
                  )}
                </button>
              </div>
            </form>
          </div>

          {/* Sağ Bilgi & Rehber Kartları */}
          <div className="space-y-4">
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-xs space-y-3">
              <h4 className="font-bold text-sm text-slate-900 dark:text-white flex items-center gap-2">
                <Info className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
                <span>SMTP Sağlayıcı Bilgileri</span>
              </h4>
              <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                Bu ayarlar ABP Framework <code className="font-mono font-semibold px-1 rounded bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200">Volo.Abp.SettingManagement.EmailSettings</code> uç noktası üzerinden yönetilir ve platform genelindeki tüm kiracı davetleri, şifre sıfırlama mailleri ve sistem alarmları için geçerlidir.
              </p>
            </div>

            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-xs space-y-3">
              <h4 className="font-bold text-sm text-slate-900 dark:text-white flex items-center gap-2">
                <HelpCircle className="w-4 h-4 text-emerald-500" />
                <span>Önerilen SMTP Portları</span>
              </h4>
              <div className="space-y-2 text-xs text-slate-600 dark:text-slate-400">
                <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-100 dark:border-slate-800 flex items-center justify-between">
                  <span className="font-mono font-bold text-slate-900 dark:text-white">Port 587</span>
                  <span className="text-slate-500">STARTTLS / TLS (Önerilen)</span>
                </div>
                <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-100 dark:border-slate-800 flex items-center justify-between">
                  <span className="font-mono font-bold text-slate-900 dark:text-white">Port 465</span>
                  <span className="text-slate-500">Doğrudan SSL</span>
                </div>
                <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-100 dark:border-slate-800 flex items-center justify-between">
                  <span className="font-mono font-bold text-slate-900 dark:text-white">Port 25</span>
                  <span className="text-slate-500">Standart Dahili Röle</span>
                </div>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* SEKME 4: Zaman Dilimi & Saat */}
      {activeTab === 'timezone' && (
        <section role="tabpanel" className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
          <div className="lg:col-span-2 space-y-6">
            {/* Canlı Sunucu Dijital Saat Kartı */}
            <div className="p-6 rounded-2xl bg-gradient-to-r from-slate-900 via-slate-800 to-indigo-950 text-white shadow-md relative overflow-hidden">
              <div className="flex items-center justify-between">
                <div>
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold px-2.5 py-1 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                    <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                    {l('LiveServerClock', 'Canlı Sunucu Saati (Senkronize)')}
                  </span>
                  <div className="mt-3 text-3xl sm:text-4xl font-mono font-extrabold tracking-wider text-white">
                    {serverTime}
                  </div>
                  <div className="text-xs text-slate-400 mt-1 flex items-center gap-2">
                    <span className="font-mono">{currentTimeZone || 'Europe/Istanbul'}</span>
                    <span>·</span>
                    <span>Yerel İstemci: {Intl.DateTimeFormat().resolvedOptions().timeZone}</span>
                  </div>
                </div>
                <div className="w-16 h-16 rounded-2xl bg-white/10 flex items-center justify-center text-white/80 shrink-0">
                  <Clock size={32} />
                </div>
              </div>
            </div>

            {/* Zaman Dilimi Seçim Formu */}
            <form onSubmit={handleSaveTimeZone} className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 shadow-xs space-y-6">
              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  {l('TimezoneSettingsTab', 'Sistem Zaman Dilimi & Saat')}
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  {l('TimezoneSettingsTabDesc', 'Sistem genelinde kullanılacak varsayılan saat ve takvim zaman dilimi.')}
                </p>
              </div>

              <div className="space-y-2">
                <label className="text-xs font-bold text-slate-700 dark:text-slate-300">
                  {l('TimezoneSelectLabel', 'Sistem Zaman Dilimi')}
                </label>
                <select
                  value={selectedTimeZone}
                  onChange={(e) => setSelectedTimeZone(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/40 text-xs font-mono text-slate-800 dark:text-slate-200 focus:outline-hidden focus:ring-2 focus:ring-indigo-500 shadow-2xs cursor-pointer"
                >
                  <option value="">{l('TimezoneSelectPlaceholder', 'Zaman dilimi seçin veya arayın...')}</option>
                  {timeZones.map((tz) => (
                    <option key={tz.value} value={tz.value}>
                      {tz.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex items-center justify-end pt-4 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="submit"
                  disabled={savingTimeZone || selectedTimeZone === currentTimeZone}
                  className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold transition-all shadow-md shadow-indigo-600/20 disabled:opacity-50 cursor-pointer"
                >
                  {savingTimeZone ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      <span>{l('Saving', 'Kaydediliyor...')}</span>
                    </>
                  ) : (
                    <span>{l('SaveTimezone', 'Zaman Dilimini Kaydet')}</span>
                  )}
                </button>
              </div>
            </form>
          </div>

          {/* Sağ Bilgi Kartı */}
          <div className="space-y-4">
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-xs space-y-3">
              <h4 className="font-bold text-sm text-slate-900 dark:text-white flex items-center gap-2">
                <Clock className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
                <span>Saat Dilimi Mimarisi</span>
              </h4>
              <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                Zaman dilimi ABP Framework <code className="font-mono font-semibold px-1 rounded bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200">Abp.Timing.TimeZone</code> ayarını günceller. Değişiklik uygulandığında tüm tarih formatlamaları, vardiya kapanışları ve raporlamalar bu dilime göre normalize edilir.
              </p>
            </div>
          </div>
        </section>
      )}

      {/* Test E-postası Modalı */}
      <Modal
        isOpen={isTestEmailModalOpen}
        onClose={() => setIsTestEmailModalOpen(false)}
      >
        <ModalHeader
          title={l('SendTestEmailModalTitle', 'Canlı E-posta Gönderim Testi')}
          subtitle={l('SendTestEmailModalDesc', 'Mevcut SMTP yapılandırmasını test etmek için hedef adrese deneme e-postası iletin.')}
          icon={Send}
          onClose={() => setIsTestEmailModalOpen(false)}
        />
        <form onSubmit={handleSendTestEmail} className="p-6 space-y-4">
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-slate-700 dark:text-slate-300">
              {l('TargetEmailAddress', 'Hedef Alıcı E-postası')} *
            </label>
            <input
              type="email"
              required
              value={testEmailInput.targetEmailAddress}
              onChange={(e) => setTestEmailInput({ ...testEmailInput, targetEmailAddress: e.target.value })}
              placeholder="test@example.com"
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/40 text-xs text-slate-800 dark:text-slate-200 focus:outline-hidden focus:ring-2 focus:ring-indigo-500 shadow-2xs"
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-bold text-slate-700 dark:text-slate-300">
              {l('TestEmailSubject', 'E-posta Konusu')}
            </label>
            <input
              type="text"
              value={testEmailInput.subject}
              onChange={(e) => setTestEmailInput({ ...testEmailInput, subject: e.target.value })}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/40 text-xs text-slate-800 dark:text-slate-200 focus:outline-hidden focus:ring-2 focus:ring-indigo-500 shadow-2xs"
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-bold text-slate-700 dark:text-slate-300">
              {l('TestEmailBody', 'E-posta İçeriği')}
            </label>
            <textarea
              rows={3}
              value={testEmailInput.body ?? ''}
              onChange={(e) => setTestEmailInput({ ...testEmailInput, body: e.target.value })}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/40 text-xs text-slate-800 dark:text-slate-200 focus:outline-hidden focus:ring-2 focus:ring-indigo-500 shadow-2xs resize-none"
            />
          </div>

          <div className="flex items-center justify-end gap-2.5 pt-4 border-t border-slate-100 dark:border-slate-800">
            <button
              type="button"
              onClick={() => setIsTestEmailModalOpen(false)}
              disabled={sendingTestEmail}
              className="px-4 py-2 text-xs font-bold rounded-xl border border-slate-200 dark:border-slate-800 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 transition-colors cursor-pointer"
            >
              {l('Cancel', 'İptal')}
            </button>
            <button
              type="submit"
              disabled={sendingTestEmail}
              className="flex items-center gap-1.5 px-4 py-2 text-xs font-bold rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white transition-all shadow-md shadow-indigo-600/20 disabled:opacity-50 cursor-pointer"
            >
              {sendingTestEmail ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>{l('SendingTestEmail', 'Gönderiliyor...')}</span>
                </>
              ) : (
                <span>{l('Send', 'Gönder')}</span>
              )}
            </button>
          </div>
        </form>
      </Modal>

      {/* Ayar Düzenleme Modalı */}
      <EditHostSettingModal
        isOpen={isEditModalOpen}
        setting={editingSetting}
        onClose={() => {
          setIsEditModalOpen(false);
          setEditingSetting(null);
        }}
        onSave={handleSaveSetting}
      />
    </div>
  );
};

export default HostSettingsView;
