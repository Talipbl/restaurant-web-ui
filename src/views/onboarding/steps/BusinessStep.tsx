import React, { useState } from 'react';
import { Loader2 } from 'lucide-react';
import {
  BusinessType,
  EmployeeRange,
  TenantServiceTypes,
  onboardingService,
} from '../../../api/services';
import {
  DarkCheckbox,
  DarkField,
  DarkInput,
  DarkSelect,
  FormError,
  GhostButton,
  PrimaryButton,
} from '../onboardingFields';
import type { StepProps } from './stepTypes';

const SERVICE_TYPE_OPTIONS: Array<{ value: TenantServiceTypes; key: string; fallback: string }> = [
  { value: TenantServiceTypes.DineIn, key: 'ServiceType:DineIn', fallback: 'Masada servis' },
  { value: TenantServiceTypes.Delivery, key: 'ServiceType:Delivery', fallback: 'Paket servis' },
  { value: TenantServiceTypes.Takeaway, key: 'ServiceType:Takeaway', fallback: 'Gel-al' },
];

const BUSINESS_TYPE_OPTIONS: Array<{ value: BusinessType; key: string; fallback: string }> = [
  { value: BusinessType.Restaurant, key: 'BusinessType:Restaurant', fallback: 'Restoran' },
  { value: BusinessType.Cafe, key: 'BusinessType:Cafe', fallback: 'Kafe' },
  { value: BusinessType.Patisserie, key: 'BusinessType:Patisserie', fallback: 'Pastane' },
  { value: BusinessType.Bar, key: 'BusinessType:Bar', fallback: 'Bar' },
  { value: BusinessType.CloudKitchen, key: 'BusinessType:CloudKitchen', fallback: 'Bulut mutfak' },
];

const EMPLOYEE_RANGE_OPTIONS: Array<{ value: EmployeeRange; label: string }> = [
  { value: EmployeeRange.UpToFive, label: '1-5' },
  { value: EmployeeRange.SixToTen, label: '6-10' },
  { value: EmployeeRange.ElevenToTwentyFive, label: '11-25' },
  { value: EmployeeRange.TwentySixToFifty, label: '26-50' },
  { value: EmployeeRange.MoreThanFifty, label: '50+' },
];

/** Tarayıcının bildiği zaman dilimi; kullanıcıya doğru varsayılanı sunmak için. */
const detectedTimeZone = (() => {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || '';
  } catch {
    return '';
  }
})();

export const BusinessStep: React.FC<StepProps> = ({ state, l, submit, isSubmitting, error, onBack }) => {
  const profile = state.profile;
  const [businessType, setBusinessType] = useState<BusinessType | ''>(profile.businessType ?? '');
  const [serviceTypes, setServiceTypes] = useState<TenantServiceTypes>(
    profile.serviceTypes ?? TenantServiceTypes.None,
  );
  const [seatCapacity, setSeatCapacity] = useState(profile.seatCapacity?.toString() ?? '');
  const [branchCount, setBranchCount] = useState(profile.branchCount?.toString() ?? '');
  const [employeeRange, setEmployeeRange] = useState<EmployeeRange | ''>(profile.employeeRange ?? '');
  const [timeZone, setTimeZone] = useState(detectedTimeZone);

  const toggleServiceType = (flag: TenantServiceTypes, checked: boolean) => {
    setServiceTypes((current) => (checked ? current | flag : current & ~flag));
  };

  const toNullableNumber = (value: string): number | null => {
    const trimmed = value.trim();
    if (!trimmed) return null;
    const parsed = Number(trimmed);
    return Number.isFinite(parsed) ? parsed : null;
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    await submit(() =>
      onboardingService.saveBusiness({
        businessType: businessType === '' ? null : businessType,
        serviceTypes,
        seatCapacity: toNullableNumber(seatCapacity),
        branchCount: toNullableNumber(branchCount),
        employeeRange: employeeRange === '' ? null : employeeRange,
        timeZone: timeZone || null,
        defaultLanguage: null,
      }),
    );
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-5" noValidate>
      <div className="space-y-2">
        <h2 className="text-lg font-bold text-slate-900 dark:text-white">
          {l('Onboarding:Business:Title', 'İşletmeniz')}
        </h2>
        <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-400">
          {l(
            'Onboarding:Business:Description',
            'Bu bilgiler menü, sipariş ve rapor ekranlarının işletmenize göre şekillenmesini sağlar.',
          )}
        </p>
      </div>

      <FormError message={error} />

      <DarkField label={l('BusinessType', 'İşletme tipi')} htmlFor="business-type" required>
        <DarkSelect
          id="business-type"
          value={businessType}
          onChange={(event) =>
            setBusinessType(event.target.value === '' ? '' : (Number(event.target.value) as BusinessType))
          }
        >
          <option value="">{l('SelectPlaceholder', 'Seçiniz')}</option>
          {BUSINESS_TYPE_OPTIONS.map((option) => (
            <option key={option.value} value={option.value}>
              {l(option.key, option.fallback)}
            </option>
          ))}
        </DarkSelect>
      </DarkField>

      <DarkField
        label={l('ServiceTypes', 'Hizmet tipleri')}
        required
        description={l('SelectAllThatApply', 'Uygun olanların hepsini seçin.')}
      >
        <div className="grid gap-2 sm:grid-cols-3">
          {SERVICE_TYPE_OPTIONS.map((option) => (
            <DarkCheckbox
              key={option.value}
              id={`service-type-${option.value}`}
              checked={(serviceTypes & option.value) === option.value}
              onChange={(checked) => toggleServiceType(option.value, checked)}
              label={l(option.key, option.fallback)}
            />
          ))}
        </div>
      </DarkField>

      <div className="grid gap-4 sm:grid-cols-3">
        <DarkField label={l('SeatCapacity', 'Koltuk kapasitesi')} htmlFor="seat-capacity">
          <DarkInput
            id="seat-capacity"
            type="number"
            min={0}
            inputMode="numeric"
            value={seatCapacity}
            onChange={(event) => setSeatCapacity(event.target.value)}
          />
        </DarkField>

        <DarkField label={l('BranchCount', 'Şube sayısı')} htmlFor="branch-count">
          <DarkInput
            id="branch-count"
            type="number"
            min={0}
            inputMode="numeric"
            value={branchCount}
            onChange={(event) => setBranchCount(event.target.value)}
          />
        </DarkField>

        <DarkField label={l('EmployeeRange', 'Personel sayısı')} htmlFor="employee-range">
          <DarkSelect
            id="employee-range"
            value={employeeRange}
            onChange={(event) =>
              setEmployeeRange(
                event.target.value === '' ? '' : (Number(event.target.value) as EmployeeRange),
              )
            }
          >
            <option value="">{l('SelectPlaceholder', 'Seçiniz')}</option>
            {EMPLOYEE_RANGE_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </DarkSelect>
        </DarkField>
      </div>

      <DarkField
        label={l('TimeZone', 'Zaman dilimi')}
        htmlFor="time-zone"
        description={l(
          'TimeZoneDetectedHint',
          'Tarayıcınızdan algılandı; farklıysa düzeltebilirsiniz.',
        )}
      >
        <DarkInput
          id="time-zone"
          value={timeZone}
          onChange={(event) => setTimeZone(event.target.value)}
        />
      </DarkField>

      <div className="flex flex-wrap gap-2">
        <PrimaryButton type="submit" disabled={isSubmitting}>
          {isSubmitting && <Loader2 size={15} className="animate-spin" />}
          {l('SaveAndContinue', 'Kaydet ve devam et')}
        </PrimaryButton>
        {onBack && (
          <GhostButton type="button" onClick={onBack} disabled={isSubmitting}>
            {l('Back', 'Geri')}
          </GhostButton>
        )}
      </div>
    </form>
  );
};

export default BusinessStep;
