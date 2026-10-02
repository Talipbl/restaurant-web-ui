import React, { useState, useEffect } from 'react';
import { SlidersHorizontal, Loader2, Info } from 'lucide-react';
import { useLocalization } from '../../../context/AbpContext';
import { Switch } from '../../../components/common/Switch';
import { Modal, ModalHeader } from '../../../components/common/Modal';
import type { HostSettingMetadata } from '../../../api/services/host/hostSettingsMetadata';

export interface HostSettingItem extends HostSettingMetadata {
  currentValue: string;
}

interface EditHostSettingModalProps {
  isOpen: boolean;
  setting: HostSettingItem | null;
  onClose: () => void;
  onSave: (key: string, value: string) => Promise<void>;
}

export const EditHostSettingModal: React.FC<EditHostSettingModalProps> = ({
  isOpen,
  setting,
  onClose,
  onSave,
}) => {
  const { l } = useLocalization();
  const [val, setVal] = useState<string>('');
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (setting) {
      setVal(setting.currentValue ?? setting.defaultValue ?? '');
      setErrorMsg(null);
    }
  }, [setting]);

  if (!isOpen || !setting) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setErrorMsg(null);
    try {
      await onSave(setting.key, val);
      onClose();
    } catch (err: any) {
      setErrorMsg(err.message || l('SaveFailed', 'Ayar kaydedilemedi.'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose}>
      <ModalHeader
        title={l('EditHostSetting', 'Host Ayarını Düzenle')}
        subtitle={setting.contextGroupTitle}
        icon={SlidersHorizontal}
        onClose={onClose}
      />
      <form onSubmit={handleSubmit} className="p-6 space-y-5">
        {/* Ayar Bilgi Kartı */}
        <div className="p-3.5 bg-slate-50 dark:bg-slate-900/60 rounded-xl border border-border space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              {setting.contextGroupTitle}
            </span>
            <span className="text-xs font-mono px-2 py-0.5 rounded bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
              {setting.settingsClass}
            </span>
          </div>
          <div className="text-base font-semibold text-foreground">{setting.displayName}</div>
          <div className="text-xs font-mono text-muted-foreground break-all">{setting.key}</div>
          <div className="flex items-start gap-1.5 text-xs text-muted-foreground mt-1">
            <Info className="w-3.5 h-3.5 text-blue-500 shrink-0 mt-0.5" />
            <span>{setting.description}</span>
          </div>
        </div>

        {/* Hata Alanı */}
        {errorMsg && (
          <div className="p-3 bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900/50 rounded-lg text-xs text-rose-700 dark:text-rose-400">
            {errorMsg}
          </div>
        )}

        {/* Giriş Alanı */}
        <div className="space-y-2">
          <label className="text-sm font-medium text-foreground">
            {l('SettingValue', 'Yeni Ayar Değeri')}
          </label>

          {setting.valueType === 'boolean' ? (
            <div className="flex items-center justify-between p-3.5 rounded-xl border border-border bg-card">
              <div>
                <div className="text-sm font-medium text-foreground">
                  {val === 'true' ? l('Active', 'Aktif (true)') : l('Inactive', 'Pasif (false)')}
                </div>
                <div className="text-xs text-muted-foreground">
                  {l('DefaultValue', 'Varsayılan')}: {setting.defaultValue}
                </div>
              </div>
              <Switch
                checked={val === 'true'}
                onChange={(checked) => setVal(checked ? 'true' : 'false')}
              />
            </div>
          ) : setting.valueType === 'select' && setting.options ? (
            <select
              value={val}
              onChange={(e) => setVal(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-border bg-background text-sm focus:outline-none focus:ring-2 focus:ring-primary/20"
            >
              {setting.options.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          ) : setting.valueType === 'number' ? (
            <input
              type="number"
              value={val}
              onChange={(e) => setVal(e.target.value)}
              min={setting.min}
              max={setting.max}
              step={setting.step ?? 1}
              className="w-full px-3.5 py-2.5 rounded-xl border border-border bg-background text-sm focus:outline-none focus:ring-2 focus:ring-primary/20"
              required
            />
          ) : setting.valueType === 'time' ? (
            <input
              type="time"
              value={val}
              onChange={(e) => setVal(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-border bg-background text-sm focus:outline-none focus:ring-2 focus:ring-primary/20"
              required
            />
          ) : (
            <input
              type="text"
              value={val}
              onChange={(e) => setVal(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-border bg-background text-sm font-mono focus:outline-none focus:ring-2 focus:ring-primary/20"
              required
            />
          )}

          <div className="flex items-center justify-between text-xs text-muted-foreground pt-1">
            <span>
              {l('ProviderClass', 'Sağlayıcı Sınıf')}: <code className="font-mono">{setting.providerClass}</code>
            </span>
            <span>
              {l('Default', 'Varsayılan')}: <code className="font-mono">{setting.defaultValue}</code>
            </span>
          </div>
        </div>

        {/* Butonlar */}
        <div className="flex items-center justify-end gap-2.5 pt-4 border-t border-border">
          <button
            type="button"
            onClick={onClose}
            disabled={saving}
            className="px-4 py-2 text-sm font-medium rounded-xl border border-border hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            {l('Cancel', 'İptal')}
          </button>
          <button
            type="submit"
            disabled={saving}
            className="flex items-center gap-1.5 px-4 py-2 text-sm font-medium rounded-xl bg-primary text-primary-foreground hover:bg-primary/90 transition-colors shadow-sm disabled:opacity-50"
          >
            {saving ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>{l('Saving', 'Kaydediliyor...')}</span>
              </>
            ) : (
              <span>{l('Save', 'Kaydet')}</span>
            )}
          </button>
        </div>
      </form>
    </Modal>
  );
};
