import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  KeyRound,
  Loader2,
  Lock,
  LockKeyhole,
  Package,
  Save,
  Settings,
  ShieldCheck,
  Utensils,
} from 'lucide-react';
import {
  branchSecuritySettingsService,
  settingsService,
  userPinService,
  type InventorySettingsDto,
  type ProductSettingsDto,
} from '../../api/services';
import ConfirmDialog from '../../components/common/ConfirmDialog';
import PageHeader from '../../components/common/PageHeader';
import PinDigitsInput from '../../components/common/PinDigitsInput';
import Toast from '../../components/common/Toast';
import { usePermission, useLocalization } from '../../context/AbpContext';
import { useRestaurant } from '../../context/RestaurantContext';
import { logout } from '../../auth/authService';
import { markPinResetPending } from '../../state/pinResetFlag';
import { parseApiError } from '../../utils/apiErrorHandler';

type Section = 'product' | 'inventory' | 'security';

/** Şube Güvenlik ve Hareketsizlik Kilidi Ayarları */
const BranchSecuritySection: React.FC<{
  l: (key: string, fallback: string) => string;
  onResult: (toast: { message: string; type: 'success' | 'error' }) => void;
}> = ({ l, onResult }) => {
  const { can } = usePermission();
  const { isBranchSelected } = useRestaurant();
  const canManageSecurity = can('Shared.SessionLock.ManageSettings');

  const [inactivityMinutes, setInactivityMinutes] = useState<string>('');
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let active = true;
    if (!isBranchSelected || !canManageSecurity) return;

    setLoading(true);
    branchSecuritySettingsService
      .getSettings()
      .then((data) => {
        if (active && data) {
          setInactivityMinutes(String(data.inactivityLockTimeoutMinutes));
        }
      })
      .catch((err) => {
        if (active) {
          const parsed = parseApiError(err, 'Hareketsizlik kilidi ayarları yüklenemedi.');
          onResult({ message: `${parsed.title}: ${parsed.message}`, type: 'error' });
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [isBranchSelected, canManageSecurity, onResult]);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    const value = Number(inactivityMinutes);
    if (!Number.isInteger(value) || value < 1 || value > 120) {
      onResult({
        message: l(
          'InactivityTimeoutRangeError',
          'Hareketsizlik kilidi süresi 1 ile 120 dakika arasında tam sayı olmalıdır.'
        ),
        type: 'error',
      });
      return;
    }

    setSaving(true);
    try {
      const updated = await branchSecuritySettingsService.updateSettings({
        inactivityLockTimeoutMinutes: value,
      });
      setInactivityMinutes(String(updated.inactivityLockTimeoutMinutes));
      onResult({
        message: l('InactivityLockUpdated', 'Hareketsizlik kilidi süresi güncellendi.'),
        type: 'success',
      });
    } catch (err: any) {
      const parsed = parseApiError(err, 'Hareketsizlik kilidi süresi güncellenemedi.');
      onResult({ message: `${parsed.title}: ${parsed.message}`, type: 'error' });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-xl space-y-6">
      <div>
        <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
          <LockKeyhole size={18} className="text-emerald-600" />
          <span>{l('InactivityLock', 'Hareketsizlik Kilidi')}</span>
        </h2>
        <p className="text-xs text-slate-500 mt-1 leading-relaxed">
          {l(
            'InactivityLockExplanation',
            'Terminal bu süre boyunca kullanılmazsa oturum otomatik kilitlenir.'
          )}
        </p>
      </div>

      {!isBranchSelected ? (
        <div className="p-4 rounded-xl border border-amber-200 bg-amber-50 text-xs text-amber-900 flex items-start gap-2.5">
          <AlertCircle size={16} className="text-amber-600 shrink-0 mt-0.5" />
          <span>
            {l(
              'BranchRequiredForSecuritySettings',
              'Hareketsizlik kilidi şube bazında yapılandırılır. Ayarları görüntülemek veya değiştirmek için lütfen bir şube seçin.'
            )}
          </span>
        </div>
      ) : !canManageSecurity ? (
        <div className="p-4 rounded-xl border border-slate-200 bg-slate-50 text-xs text-slate-600">
          {l(
            'NoPermissionSecuritySettings',
            'Hareketsizlik kilidi süresini görüntüleme veya değiştirme izniniz yok.'
          )}
        </div>
      ) : loading ? (
        <div className="py-6 flex items-center gap-2 text-xs text-slate-500">
          <Loader2 size={16} className="animate-spin text-emerald-600" />
          <span>{l('Loading', 'Yükleniyor...')}</span>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <label
              htmlFor="inactivity-lock-timeout"
              className="block text-xs font-bold uppercase tracking-wider text-slate-700"
            >
              {l('InactivityTimeoutLabel', 'Süre (1–120 dakika)')}
            </label>
            <div className="relative">
              <input
                id="inactivity-lock-timeout"
                type="number"
                min="1"
                max="120"
                step="1"
                value={inactivityMinutes}
                onChange={(event) => setInactivityMinutes(event.target.value)}
                className="w-full h-11 px-3.5 pr-14 rounded-xl border border-slate-300 bg-white text-sm font-medium text-slate-900 shadow-2xs focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 transition-all"
              />
              <span className="absolute right-3.5 top-1/2 -translate-y-1/2 text-xs font-bold text-slate-400 pointer-events-none">
                dk
              </span>
            </div>
          </div>

          <div className="pt-2 flex justify-end">
            <button
              type="submit"
              disabled={saving || !inactivityMinutes}
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 active:bg-emerald-700 disabled:opacity-50 text-white font-bold text-xs shadow-md shadow-emerald-600/20 transition-all cursor-pointer"
            >
              {saving ? (
                <>
                  <Loader2 size={15} className="animate-spin" />
                  <span>{l('Saving', 'Kaydediliyor...')}</span>
                </>
              ) : (
                <>
                  <Save size={15} />
                  <span>{l('Save', 'Kaydet')}</span>
                </>
              )}
            </button>
          </div>
        </form>
      )}
    </div>
  );
};

/** PIN Değiştirme ve Güvenlik Yönetimi */
const PinSecuritySection: React.FC<{
  l: (key: string, fallback: string) => string;
  onResult: (toast: { message: string; type: 'success' | 'error' }) => void;
}> = ({ l, onResult }) => {
  const [currentPin, setCurrentPin] = useState('');
  const [newPin, setNewPin] = useState('');
  const [confirmPin, setConfirmPin] = useState('');
  const [saving, setSaving] = useState(false);

  const resetForm = () => {
    setCurrentPin('');
    setNewPin('');
    setConfirmPin('');
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();

    if (!/^[0-9]{4}$/.test(newPin)) {
      onResult({
        message: l('PinMustBeFourDigits', 'PIN 4 haneli rakamlardan oluşmalıdır.'),
        type: 'error',
      });
      return;
    }
    if (newPin !== confirmPin) {
      onResult({
        message: l('PinsDoNotMatch', "Girdiğiniz PIN'ler eşleşmiyor."),
        type: 'error',
      });
      return;
    }

    setSaving(true);
    try {
      await userPinService.changePin({ currentPin, newPin });
      resetForm();
      onResult({
        message: l('PinChangedSuccessfully', 'PIN başarıyla değiştirildi.'),
        type: 'success',
      });
    } catch (error: any) {
      onResult({
        message: error?.message || l('PinCouldNotBeChanged', 'PIN değiştirilemedi.'),
        type: 'error',
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-xl space-y-6">
      <div>
        <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
          <KeyRound size={18} className="text-amber-500" />
          <span>{l('ChangePin', 'Kullanıcı PIN Kodu Değiştir')}</span>
        </h2>
        <p className="text-xs text-slate-500 mt-1 leading-relaxed">
          {l(
            'ChangePinExplanation',
            "Oturum kilidini açmak için kullandığınız 4 haneli PIN'i değiştirmek için mevcut ve yeni PIN'inizi girin."
          )}
        </p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="space-y-1.5">
          <label
            htmlFor="current-pin"
            className="block text-xs font-bold uppercase tracking-wider text-slate-700"
          >
            {l('CurrentPin', 'Mevcut PIN')}
          </label>
          <PinDigitsInput
            id="current-pin"
            value={currentPin}
            onChange={setCurrentPin}
          />
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="new-pin"
            className="block text-xs font-bold uppercase tracking-wider text-slate-700"
          >
            {l('NewPin', 'Yeni PIN')}
          </label>
          <PinDigitsInput id="new-pin" value={newPin} onChange={setNewPin} />
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="confirm-new-pin"
            className="block text-xs font-bold uppercase tracking-wider text-slate-700"
          >
            {l('ConfirmPin', 'PIN (Tekrar)')}
          </label>
          <PinDigitsInput
            id="confirm-new-pin"
            value={confirmPin}
            onChange={setConfirmPin}
          />
        </div>

        <div className="pt-2 flex items-center justify-between">
          <button
            type="button"
            className="text-xs text-slate-500 hover:text-amber-600 underline transition-colors cursor-pointer"
            onClick={() => {
              markPinResetPending();
              void logout();
            }}
          >
            {l('ForgotPinLink', "PIN'inizi mi unuttunuz? Tam giriş yaparak sıfırlayın.")}
          </button>

          <button
            type="submit"
            disabled={saving || !currentPin || newPin.length !== 4 || confirmPin.length !== 4}
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 active:bg-emerald-700 disabled:opacity-50 text-white font-bold text-xs shadow-md shadow-emerald-600/20 transition-all cursor-pointer"
          >
            {saving ? (
              <>
                <Loader2 size={15} className="animate-spin" />
                <span>{l('Saving', 'Kaydediliyor...')}</span>
              </>
            ) : (
              <>
                <Save size={15} />
                <span>{l('SavePin', "PIN'i Güncelle")}</span>
              </>
            )}
          </button>
        </div>
      </form>

      <div className="flex items-center gap-2.5 p-3.5 rounded-2xl bg-amber-50/80 border border-amber-200 text-xs text-amber-900">
        <ShieldCheck size={18} className="text-amber-600 shrink-0" />
        <span>
          {l(
            'PinStoredHashed',
            "PIN kodunuz sunucuda güvenli biçimde hash'lenerek saklanır; yöneticiler dahil kimse tarafından görüntülenemez."
          )}
        </span>
      </div>
    </div>
  );
};

type ToastState = { message: string; type: 'success' | 'error' } | null;

const defaultProductSettings: ProductSettingsDto = {
  defaultCurrency: 'TRY',
  minimumProfitMarginPercentage: 20,
  defaultTaxRatePercentage: 10,
};

const defaultInventorySettings: InventorySettingsDto = {
  allowNegativeStock: false,
  defaultWasteRate: 0,
  rejectSaleWithoutRecipe: false,
  priceDeviationWarningThreshold: 10,
  consumptionLookbackDays: 30,
  safetyStockDays: 3,
  defaultLeadTimeDays: 7,
  expirationWarningDays: 7,
};

const SwitchField: React.FC<{
  id: string;
  label: string;
  description: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}> = ({ id, label, description, checked, onChange }) => (
  <div className="flex items-start justify-between gap-4 p-4 rounded-2xl bg-slate-50 border border-slate-200">
    <div className="space-y-0.5">
      <label
        htmlFor={id}
        className="block text-sm font-bold text-slate-800 cursor-pointer"
      >
        {label}
      </label>
      <p className="text-xs text-slate-500">{description}</p>
    </div>

    {/* Modern Toggle Switch */}
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      id={id}
      onClick={() => onChange(!checked)}
      className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none focus:ring-2 focus:ring-emerald-500/20 ${
        checked ? 'bg-emerald-600' : 'bg-slate-300'
      }`}
    >
      <span
        aria-hidden="true"
        className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow-sm ring-0 transition duration-200 ease-in-out ${
          checked ? 'translate-x-5' : 'translate-x-0'
        }`}
      />
    </button>
  </div>
);

const NumberField: React.FC<{
  id: string;
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  suffix?: string;
  onChange: (value: number) => void;
}> = ({ id, label, value, min, max, step = 1, suffix, onChange }) => (
  <div className="space-y-1.5">
    <label
      htmlFor={id}
      className="block text-xs font-bold uppercase tracking-wider text-slate-700"
    >
      {label}
    </label>
    <div className="relative">
      <input
        id={id}
        type="number"
        min={min}
        max={max}
        step={step}
        className="w-full h-11 px-3.5 pr-10 rounded-xl border border-slate-300 bg-white text-sm font-medium text-slate-900 shadow-2xs focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 transition-all"
        value={value}
        onChange={(event) => onChange(Number(event.target.value))}
      />
      {suffix && (
        <span className="absolute right-3.5 top-1/2 -translate-y-1/2 text-xs font-bold text-slate-400 pointer-events-none">
          {suffix}
        </span>
      )}
    </div>
  </div>
);

const SaveButton: React.FC<{ saving: boolean }> = ({ saving }) => (
  <div className="flex justify-end pt-5 mt-6 border-t border-slate-200">
    <button
      type="submit"
      disabled={saving}
      className="inline-flex items-center justify-center gap-2 px-6 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 active:bg-emerald-700 disabled:opacity-50 text-white font-bold text-xs shadow-md shadow-emerald-600/20 transition-all cursor-pointer min-w-[140px]"
    >
      {saving ? (
        <>
          <Loader2 size={16} className="animate-spin" />
          <span>Kaydediliyor...</span>
        </>
      ) : (
        <>
          <Save size={16} />
          <span>Kaydet</span>
        </>
      )}
    </button>
  </div>
);

export const SettingsView: React.FC = () => {
  const { l } = useLocalization();
  const { can } = usePermission();
  const canManageProduct = can('Product.Settings.Manage');
  const canManageInventory = can('Inventory.Settings.Manage');

  const availableSections = ([
    canManageProduct ? 'product' : null,
    canManageInventory ? 'inventory' : null,
    'security',
  ].filter(Boolean) as Section[]);

  const [activeSection, setActiveSection] = useState<Section>(
    availableSections[0] ?? 'security'
  );
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [pendingSave, setPendingSave] = useState<Section | null>(null);
  const [toast, setToast] = useState<ToastState>(null);
  const [productSettings, setProductSettings] = useState<ProductSettingsDto>(
    defaultProductSettings
  );
  const [inventorySettings, setInventorySettings] =
    useState<InventorySettingsDto>(defaultInventorySettings);
  const initialProductSettings = useRef<ProductSettingsDto>(defaultProductSettings);
  const initialInventorySettings = useRef<InventorySettingsDto>(
    defaultInventorySettings
  );

  useEffect(() => {
    if (activeSection === 'product' && !canManageProduct && canManageInventory)
      setActiveSection('inventory');
    if (activeSection === 'inventory' && !canManageInventory && canManageProduct)
      setActiveSection('product');
  }, [activeSection, canManageInventory, canManageProduct]);

  useEffect(() => {
    let active = true;
    const loadSettings = async () => {
      setLoading(true);
      const [productResult, inventoryResult] = await Promise.all([
        canManageProduct
          ? settingsService
              .getProductSettings()
              .then((data) => ({ data }))
              .catch(() => ({ error: true }))
          : Promise.resolve(null),
        canManageInventory
          ? settingsService
              .getInventorySettings()
              .then((data) => ({ data }))
              .catch(() => ({ error: true }))
          : Promise.resolve(null),
      ]);
      if (!active) return;
      const failures: string[] = [];
      if (productResult && 'data' in productResult) {
        setProductSettings(productResult.data);
        initialProductSettings.current = productResult.data;
      } else if (productResult) failures.push('Ürün');
      if (inventoryResult && 'data' in inventoryResult) {
        setInventorySettings(inventoryResult.data);
        initialInventorySettings.current = inventoryResult.data;
      } else if (inventoryResult) failures.push('Envanter');
      if (failures.length)
        setToast({
          message: `${failures.join(' ve ')} ayarları yüklenemedi.`,
          type: 'error',
        });
      setLoading(false);
    };
    if (canManageProduct || canManageInventory) void loadSettings();
    else setLoading(false);
    return () => {
      active = false;
    };
  }, [canManageInventory, canManageProduct]);

  const productChanges = useMemo(
    () =>
      [
        [
          'Para birimi',
          initialProductSettings.current.defaultCurrency,
          productSettings.defaultCurrency,
        ],
        [
          'Asgari kâr marjı',
          `%${initialProductSettings.current.minimumProfitMarginPercentage}`,
          `%${productSettings.minimumProfitMarginPercentage}`,
        ],
        [
          'Varsayılan KDV',
          `%${initialProductSettings.current.defaultTaxRatePercentage}`,
          `%${productSettings.defaultTaxRatePercentage}`,
        ],
      ].filter(([, before, after]) => before !== after),
    [productSettings]
  );

  const inventoryChanges = useMemo(
    () =>
      [
        [
          'Negatif stoğa izin',
          initialInventorySettings.current.allowNegativeStock ? 'Açık' : 'Kapalı',
          inventorySettings.allowNegativeStock ? 'Açık' : 'Kapalı',
        ],
        [
          'Varsayılan fire',
          `%${initialInventorySettings.current.defaultWasteRate}`,
          `%${inventorySettings.defaultWasteRate}`,
        ],
        [
          'Reçetesiz satışı reddet',
          initialInventorySettings.current.rejectSaleWithoutRecipe ? 'Açık' : 'Kapalı',
          inventorySettings.rejectSaleWithoutRecipe ? 'Açık' : 'Kapalı',
        ],
        [
          'Fiyat sapma eşiği',
          `%${initialInventorySettings.current.priceDeviationWarningThreshold}`,
          `%${inventorySettings.priceDeviationWarningThreshold}`,
        ],
        [
          'Tüketim hesap penceresi',
          `${initialInventorySettings.current.consumptionLookbackDays} gün`,
          `${inventorySettings.consumptionLookbackDays} gün`,
        ],
        [
          'Emniyet stoğu',
          `${initialInventorySettings.current.safetyStockDays} gün`,
          `${inventorySettings.safetyStockDays} gün`,
        ],
        [
          'Varsayılan tedarik süresi',
          `${initialInventorySettings.current.defaultLeadTimeDays} gün`,
          `${inventorySettings.defaultLeadTimeDays} gün`,
        ],
        [
          'SKT uyarı eşiği',
          `${initialInventorySettings.current.expirationWarningDays} gün`,
          `${inventorySettings.expirationWarningDays} gün`,
        ],
      ].filter(([, before, after]) => before !== after),
    [inventorySettings]
  );

  const validate = (section: Section): string | null => {
    if (section === 'product') {
      if (!/^[A-Z]{3}$/.test(productSettings.defaultCurrency))
        return 'Para birimi üç harfli ISO kodu olmalıdır.';
      if (
        !Number.isFinite(productSettings.minimumProfitMarginPercentage) ||
        productSettings.minimumProfitMarginPercentage < 0 ||
        productSettings.minimumProfitMarginPercentage > 1000
      )
        return 'Asgari kâr marjı %0 ile %1000 arasında olmalıdır.';
      if (
        !Number.isFinite(productSettings.defaultTaxRatePercentage) ||
        productSettings.defaultTaxRatePercentage < 0 ||
        productSettings.defaultTaxRatePercentage > 100
      )
        return 'Varsayılan KDV oranı %0 ile %100 arasında olmalıdır.';
      return null;
    }
    const ranges: Array<[number, number, number, string]> = [
      [
        inventorySettings.defaultWasteRate,
        0,
        100,
        'Varsayılan fire oranı %0 ile %100 arasında olmalıdır.',
      ],
      [
        inventorySettings.priceDeviationWarningThreshold,
        0,
        1000,
        'Fiyat sapma uyarı eşiği %0 ile %1000 arasında olmalıdır.',
      ],
      [
        inventorySettings.consumptionLookbackDays,
        1,
        365,
        'Tüketim hesap penceresi 1 ile 365 gün arasında olmalıdır.',
      ],
      [
        inventorySettings.safetyStockDays,
        0,
        90,
        'Emniyet stoğu 0 ile 90 gün arasında olmalıdır.',
      ],
      [
        inventorySettings.defaultLeadTimeDays,
        0,
        365,
        'Varsayılan tedarik süresi 0 ile 365 gün arasında olmalıdır.',
      ],
      [
        inventorySettings.expirationWarningDays,
        0,
        365,
        'SKT uyarı eşiği 0 ile 365 gün arasında olmalıdır.',
      ],
    ];
    return (
      ranges.find(
        ([value, min, max]) =>
          !Number.isFinite(value) || value < min || value > max
      )?.[3] ?? null
    );
  };

  const requestSave = (section: Section) => {
    const message = validate(section);
    if (message) {
      setToast({ message, type: 'error' });
      return;
    }
    setPendingSave(section);
  };

  const savePendingSection = async () => {
    if (!pendingSave) return;
    setSaving(true);
    try {
      if (pendingSave === 'product') {
        await settingsService.updateProductSettings(productSettings);
        const next = await settingsService.getProductSettings();
        setProductSettings(next);
        initialProductSettings.current = next;
      } else {
        await settingsService.updateInventorySettings(inventorySettings);
        const next = await settingsService.getInventorySettings();
        setInventorySettings(next);
        initialInventorySettings.current = next;
      }
      setPendingSave(null);
      setToast({ message: 'Ayarlar başarıyla güncellendi.', type: 'success' });
    } catch (error: any) {
      setToast({
        message: error?.message || 'Ayarlar kaydedilemedi.',
        type: 'error',
      });
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="py-24 flex flex-col items-center justify-center gap-3 text-slate-500">
        <Loader2 size={36} className="text-emerald-600 animate-spin" />
        <p className="text-sm font-medium">
          {l('LoadingSystemSettings', 'Sistem ayarları yükleniyor...')}
        </p>
      </div>
    );
  }

  const activeChanges =
    pendingSave === 'inventory' ? inventoryChanges : productChanges;
  const pendingTitle =
    pendingSave === 'inventory'
      ? 'Envanter ayarlarını kaydet'
      : 'Ürün ayarlarını kaydet';

  return (
    <div className="space-y-6 pb-12">
      {/* Toast Alert */}
      {toast && (
        <Toast
          message={toast.message}
          type={toast.type}
          onClose={() => setToast(null)}
        />
      )}

      {/* Page Header */}
      <PageHeader
        icon={Settings}
        iconColor="text-emerald-600"
        badgeBgClass="bg-emerald-50"
        badgeBorderClass="border-emerald-200"
        title={l('SystemSettings', 'Sistem Ayarları')}
        description={l(
          'ManageBusinessDefaultsSafely',
          'İşletme varsayımlarını, ürün fiyatlandırmasını, stok kurallarını ve güvenlik ayarlarını yönetin.'
        )}
      />

      {/* Modern Tabs Navigation */}
      <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-2">
        {canManageProduct && (
          <button
            type="button"
            onClick={() => setActiveSection('product')}
            className={`flex items-center gap-2 px-4 py-2.5 text-xs font-bold rounded-xl transition-all cursor-pointer ${
              activeSection === 'product'
                ? 'bg-emerald-600 text-white shadow-md shadow-emerald-600/20'
                : 'bg-white text-slate-700 hover:bg-slate-100 border border-slate-200 shadow-2xs'
            }`}
          >
            <Utensils size={16} />
            <span>{l('ProductSettings', 'Ürün Ayarları')}</span>
          </button>
        )}

        {canManageInventory && (
          <button
            type="button"
            onClick={() => setActiveSection('inventory')}
            className={`flex items-center gap-2 px-4 py-2.5 text-xs font-bold rounded-xl transition-all cursor-pointer ${
              activeSection === 'inventory'
                ? 'bg-emerald-600 text-white shadow-md shadow-emerald-600/20'
                : 'bg-white text-slate-700 hover:bg-slate-100 border border-slate-200 shadow-2xs'
            }`}
          >
            <Package size={16} />
            <span>{l('InventorySettings', 'Envanter Ayarları')}</span>
          </button>
        )}

        <button
          type="button"
          onClick={() => setActiveSection('security')}
          className={`flex items-center gap-2 px-4 py-2.5 text-xs font-bold rounded-xl transition-all cursor-pointer ${
            activeSection === 'security'
              ? 'bg-amber-600 text-white shadow-md shadow-amber-600/20'
              : 'bg-white text-slate-700 hover:bg-slate-100 border border-slate-200 shadow-2xs'
          }`}
        >
          <Lock size={16} />
          <span>{l('Security', 'Güvenlik & PIN')}</span>
        </button>
      </div>

      {/* Main Settings Card */}
      <div className="p-6 sm:p-8 rounded-2xl bg-white border border-slate-200 shadow-xs max-w-3xl">
        {/* 1. GÜVENLİK BÖLÜMÜ */}
        {activeSection === 'security' && (
          <div className="space-y-10">
            <BranchSecuritySection l={l} onResult={setToast} />
            <div className="border-t border-slate-200 pt-10">
              <PinSecuritySection l={l} onResult={setToast} />
            </div>
          </div>
        )}

        {/* 2. ÜRÜN AYARLARI BÖLÜMÜ */}
        {activeSection === 'product' && canManageProduct && (
          <form
            onSubmit={(event) => {
              event.preventDefault();
              requestSave('product');
            }}
            className="space-y-6"
          >
            <div>
              <h2 className="text-base font-bold text-slate-900">
                {l('ProductAndSalesConfiguration', 'Ürün ve Satış Yapılandırması')}
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                {l(
                  'SettingsApplyTenantWide',
                  "Bu ayarlar tenant genelinde geçerlidir; ürün ve kategori override'ları varsa onlar önceliklidir."
                )}
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
              <div className="space-y-1.5">
                <label
                  htmlFor="default-currency"
                  className="block text-xs font-bold uppercase tracking-wider text-slate-700"
                >
                  {l('DefaultCurrency', 'Varsayılan para birimi')}
                </label>
                <select
                  id="default-currency"
                  className="w-full h-11 px-3.5 rounded-xl border border-slate-300 bg-white text-sm font-semibold text-slate-900 shadow-2xs focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 cursor-pointer transition-all"
                  value={productSettings.defaultCurrency}
                  onChange={(event) =>
                    setProductSettings({
                      ...productSettings,
                      defaultCurrency: event.target.value,
                    })
                  }
                >
                  <option value="TRY">{l('TurkishLiraTry', 'Türk Lirası (₺ - TRY)')}</option>
                  <option value="USD">{l('UsDollar', 'Amerikan Doları ($ - USD)')}</option>
                  <option value="EUR">Euro (€ - EUR)</option>
                </select>
              </div>

              <NumberField
                id="minimum-profit-margin"
                label={l('MinProfitMargin', 'Asgari kâr marjı (%)')}
                value={productSettings.minimumProfitMarginPercentage}
                min={0}
                max={1000}
                step={0.01}
                onChange={(minimumProfitMarginPercentage) =>
                  setProductSettings({
                    ...productSettings,
                    minimumProfitMarginPercentage,
                  })
                }
              />
            </div>

            <div className="space-y-1.5">
              <NumberField
                id="default-tax-rate"
                label={l('DefaultVatRate', 'Varsayılan KDV oranı (%)')}
                value={productSettings.defaultTaxRatePercentage}
                min={0}
                max={100}
                step={0.01}
                onChange={(defaultTaxRatePercentage) =>
                  setProductSettings({
                    ...productSettings,
                    defaultTaxRatePercentage,
                  })
                }
              />
              <p className="text-[11px] text-slate-400">
                {l(
                  'EffectiveVatOrderExplanation',
                  'Efektif KDV sırası: ürün override → kategori → bu varsayılan. Geçmiş siparişlerin donmuş vergi tutarları değişmez.'
                )}
              </p>
            </div>

            <SaveButton saving={saving} />
          </form>
        )}

        {/* 3. ENVANTER AYARLARI BÖLÜMÜ */}
        {activeSection === 'inventory' && canManageInventory && (
          <form
            onSubmit={(event) => {
              event.preventDefault();
              requestSave('inventory');
            }}
            className="space-y-6"
          >
            <div>
              <h2 className="text-base font-bold text-slate-900">
                {l('InventoryAndStockRules', 'Envanter ve Stok Kuralları')}
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                {l(
                  'BuAyarlarTenantGenelinde2',
                  'Bu ayarlar tenant genelinde geçerlidir ve yeni işlemlerde uygulanır.'
                )}
              </p>
            </div>

            {/* Stok ve Satış Politikaları */}
            <div className="space-y-3">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                {l('StockAndSales', 'Stok ve Satış Politikaları')}
              </h3>

              <SwitchField
                id="allow-negative-stock"
                label={l('AllowNegativeStock', 'Negatif stoğa izin ver')}
                description={l(
                  'StockDeductionCanGoBelowAvailable',
                  'Stok düşümü mevcut miktarın altına inebilir (eksi bakiye).'
                )}
                checked={inventorySettings.allowNegativeStock}
                onChange={(allowNegativeStock) =>
                  setInventorySettings({
                    ...inventorySettings,
                    allowNegativeStock,
                  })
                }
              />

              <SwitchField
                id="reject-sale-without-recipe"
                label={l(
                  'RejectSaleOfProductWithoutRecipe',
                  'Reçetesiz Ürünün Satışını Reddet'
                )}
                description={l(
                  'NoActiveRecipeCloseWarning',
                  'Aktif reçetesi bulunmayan ürünlerde sipariş kapatma işlemi engellenir.'
                )}
                checked={inventorySettings.rejectSaleWithoutRecipe}
                onChange={(rejectSaleWithoutRecipe) =>
                  setInventorySettings({
                    ...inventorySettings,
                    rejectSaleWithoutRecipe,
                  })
                }
              />
            </div>

            {/* Satın Alma & Planlama Parametreleri */}
            <div className="space-y-4 pt-2">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                {l('PurchasingAndPlanning', 'Satın Alma ve Planlama Parametreleri')}
              </h3>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <NumberField
                  id="default-waste-rate"
                  label={l('DefaultWasteRate', 'Varsayılan Fire Oranı')}
                  value={inventorySettings.defaultWasteRate}
                  min={0}
                  max={100}
                  step={0.01}
                  suffix="%"
                  onChange={(defaultWasteRate) =>
                    setInventorySettings({
                      ...inventorySettings,
                      defaultWasteRate,
                    })
                  }
                />

                <NumberField
                  id="price-deviation-warning-threshold"
                  label={l('PriceDeviationWarningThreshold', 'Fiyat Sapma Uyarı Eşiği')}
                  value={inventorySettings.priceDeviationWarningThreshold}
                  min={0}
                  max={1000}
                  step={0.01}
                  suffix="%"
                  onChange={(priceDeviationWarningThreshold) =>
                    setInventorySettings({
                      ...inventorySettings,
                      priceDeviationWarningThreshold,
                    })
                  }
                />

                <NumberField
                  id="consumption-lookback-days"
                  label={l('ConsumptionRateWindowDays', 'Tüketim hızı hesap penceresi (gün)')}
                  value={inventorySettings.consumptionLookbackDays}
                  min={1}
                  max={365}
                  suffix="gün"
                  onChange={(consumptionLookbackDays) =>
                    setInventorySettings({
                      ...inventorySettings,
                      consumptionLookbackDays,
                    })
                  }
                />

                <NumberField
                  id="safety-stock-days"
                  label={l('SafetyStockDays', 'Emniyet Stoğu Süresi')}
                  value={inventorySettings.safetyStockDays}
                  min={0}
                  max={90}
                  suffix="gün"
                  onChange={(safetyStockDays) =>
                    setInventorySettings({
                      ...inventorySettings,
                      safetyStockDays,
                    })
                  }
                />

                <NumberField
                  id="default-lead-time-days"
                  label={l('DefaultLeadTimeDays', 'Varsayılan Tedarik Süresi')}
                  value={inventorySettings.defaultLeadTimeDays}
                  min={0}
                  max={365}
                  suffix="gün"
                  onChange={(defaultLeadTimeDays) =>
                    setInventorySettings({
                      ...inventorySettings,
                      defaultLeadTimeDays,
                    })
                  }
                />

                <NumberField
                  id="expiration-warning-days"
                  label={l('ExpiryWarningThresholdDays', 'SKT Uyarı Eşiği')}
                  value={inventorySettings.expirationWarningDays}
                  min={0}
                  max={365}
                  suffix="gün"
                  onChange={(expirationWarningDays) =>
                    setInventorySettings({
                      ...inventorySettings,
                      expirationWarningDays,
                    })
                  }
                />
              </div>
            </div>

            <SaveButton saving={saving} />
          </form>
        )}
      </div>

      {/* Confirmation Dialog */}
      <ConfirmDialog
        isOpen={pendingSave !== null}
        onClose={() => setPendingSave(null)}
        onConfirm={savePendingSection}
        loading={saving}
        variant={
          pendingSave === 'inventory' && inventorySettings.rejectSaleWithoutRecipe
            ? 'warning'
            : 'info'
        }
        title={pendingTitle}
        confirmText="Kaydet"
        message={
          <div className="space-y-3 text-sm text-slate-600">
            <p>
              {pendingSave === 'inventory'
                ? 'Değişiklikler yeni stok, satın alma ve satış işlemlerinde uygulanır.'
                : 'Değişiklikler ürün veya kategori override’ı olmayan kayıtlarda kullanılır.'}
            </p>
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 space-y-1 text-xs">
              {activeChanges.length ? (
                activeChanges.map(([label, before, after]) => (
                  <p key={label}>
                    <strong className="text-slate-900">{label}:</strong>{' '}
                    <span className="text-slate-500">{before}</span> →{' '}
                    <span className="text-emerald-600 font-bold">{after}</span>
                  </p>
                ))
              ) : (
                <p>{l('NoChangeInValues', 'Değerlerde değişiklik yok.')}</p>
              )}
            </div>
          </div>
        }
      />
    </div>
  );
};

export default SettingsView;
