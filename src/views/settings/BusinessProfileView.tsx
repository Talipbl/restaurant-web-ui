import React, { useCallback, useEffect, useState } from 'react';
import {
  Building2,
  FileText,
  Globe,
  Receipt,
  Store,
  UserCheck,
} from 'lucide-react';
import {
  BusinessType,
  EmployeeRange,
  LegalEntityType,
  TenantServiceTypes,
  tenantProfileService,
  type AddressDto,
  type TenantProfileDto,
} from '../../api/services';
import PageHeader from '../../components/common/PageHeader';
import Toast from '../../components/common/Toast';
import ErrorState from '../../components/common/ErrorState';
import LoadingSkeleton from '../../components/common/LoadingSkeleton';
import { useLocalization, usePermission } from '../../context/AbpContext';
import { parseApiError } from '../../utils/apiErrorHandler';
import { AddressFields, ProfileSection, emptyAddress } from './businessProfileSections';

type ToastState = { message: string; type: 'success' | 'error' } | null;
export type BusinessProfileTabId = 'contact' | 'company' | 'business' | 'billing' | 'channels';

const BUSINESS_TYPES: Array<[BusinessType, string, string]> = [
  [BusinessType.Restaurant, 'BusinessType:Restaurant', 'Restoran'],
  [BusinessType.Cafe, 'BusinessType:Cafe', 'Kafe'],
  [BusinessType.Patisserie, 'BusinessType:Patisserie', 'Pastane'],
  [BusinessType.Bar, 'BusinessType:Bar', 'Bar'],
  [BusinessType.CloudKitchen, 'BusinessType:CloudKitchen', 'Bulut mutfak'],
];

const SERVICE_TYPES: Array<[TenantServiceTypes, string, string]> = [
  [TenantServiceTypes.DineIn, 'ServiceType:DineIn', 'Masada servis'],
  [TenantServiceTypes.Delivery, 'ServiceType:Delivery', 'Paket servis'],
  [TenantServiceTypes.Takeaway, 'ServiceType:Takeaway', 'Gel-al'],
];

const LEGAL_ENTITY_TYPES: Array<[LegalEntityType, string, string]> = [
  [LegalEntityType.SoleProprietorship, 'LegalEntityType:SoleProprietorship', 'Şahıs şirketi'],
  [LegalEntityType.LimitedCompany, 'LegalEntityType:LimitedCompany', 'Limited şirket'],
  [LegalEntityType.JointStockCompany, 'LegalEntityType:JointStockCompany', 'Anonim şirket'],
  [LegalEntityType.Other, 'LegalEntityType:Other', 'Diğer'],
];

const EMPLOYEE_RANGES: Array<[EmployeeRange, string]> = [
  [EmployeeRange.UpToFive, '1-5'],
  [EmployeeRange.SixToTen, '6-10'],
  [EmployeeRange.ElevenToTwentyFive, '11-25'],
  [EmployeeRange.TwentySixToFifty, '26-50'],
  [EmployeeRange.MoreThanFifty, '50+'],
];

const isAddressEmpty = (address: AddressDto) =>
  !address.country && !address.city && !address.district && !address.line && !address.postalCode;

const toNullableNumber = (value: string): number | null => {
  const trimmed = value.trim();
  if (!trimmed) return null;
  const parsed = Number(trimmed);
  return Number.isFinite(parsed) ? parsed : null;
};

/** İşletme profili yönetim ekranı. */
export const BusinessProfileView: React.FC = () => {
  const { l } = useLocalization();
  const { hasPermission } = usePermission();

  const canEdit = hasPermission('Shared.TenantProfiles.Manage');

  const [profile, setProfile] = useState<TenantProfileDto | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [toast, setToast] = useState<ToastState>(null);
  const [savingSection, setSavingSection] = useState<string | null>(null);

  // Bölüm form durumları
  const [activeTab, setActiveTab] = useState<BusinessProfileTabId>('contact');
  const [contact, setContact] = useState({ fullName: '', title: '', email: '', phone: '' });
  const [company, setCompany] = useState({
    legalName: '',
    legalEntityType: '' as LegalEntityType | '',
    taxOffice: '',
    taxNumber: '',
    mersisNo: '',
  });
  const [businessAddress, setBusinessAddress] = useState<AddressDto>(emptyAddress());
  const [business, setBusiness] = useState({
    businessType: '' as BusinessType | '',
    serviceTypes: TenantServiceTypes.None,
    seatCapacity: '',
    branchCount: '',
    employeeRange: '' as EmployeeRange | '',
  });
  const [billing, setBilling] = useState({ billingEmail: '', isEInvoiceTaxpayer: false });
  const [billingAddress, setBillingAddress] = useState<AddressDto>(emptyAddress());
  const [billingSameAsBusiness, setBillingSameAsBusiness] = useState(true);
  const [channels, setChannels] = useState({ website: '', instagramHandle: '' });

  const applyProfile = useCallback((next: TenantProfileDto) => {
    setProfile(next);
    setContact({
      fullName: next.contactFullName ?? '',
      title: next.contactTitle ?? '',
      email: next.contactEmail ?? '',
      phone: next.contactPhone ?? '',
    });
    setCompany({
      legalName: next.legalName ?? '',
      legalEntityType: next.legalEntityType ?? '',
      taxOffice: next.taxOffice ?? '',
      taxNumber: next.taxNumber ?? '',
      mersisNo: next.mersisNo ?? '',
    });
    setBusinessAddress(next.businessAddress ?? emptyAddress());
    setBusiness({
      businessType: next.businessType ?? '',
      serviceTypes: next.serviceTypes ?? TenantServiceTypes.None,
      seatCapacity: next.seatCapacity?.toString() ?? '',
      branchCount: next.branchCount?.toString() ?? '',
      employeeRange: next.employeeRange ?? '',
    });
    setBilling({
      billingEmail: next.billingEmail ?? '',
      isEInvoiceTaxpayer: next.isEInvoiceTaxpayer,
    });
    setBillingAddress(next.billingAddress ?? emptyAddress());
    setBillingSameAsBusiness(isAddressEmpty(next.billingAddress ?? emptyAddress()));
    setChannels({
      website: next.website ?? '',
      instagramHandle: next.instagramHandle ?? '',
    });
  }, []);

  useEffect(() => {
    let cancelled = false;
    tenantProfileService
      .get()
      .then((result) => {
        if (!cancelled) applyProfile(result);
      })
      .catch((error: unknown) => {
        if (!cancelled) setLoadError(parseApiError(error, undefined, l).message);
      });
    return () => {
      cancelled = true;
    };
  }, [applyProfile, l]);

  const save = async (section: string, action: () => Promise<TenantProfileDto>) => {
    setSavingSection(section);
    try {
      applyProfile(await action());
      setToast({ message: l('SavedSuccessfully', 'Başarıyla kaydedildi.'), type: 'success' });
    } catch (error: unknown) {
      setToast({ message: parseApiError(error, undefined, l).message, type: 'error' });
    } finally {
      setSavingSection(null);
    }
  };

  if (loadError) {
    return <ErrorState message={loadError} />;
  }

  if (!profile) {
    return <LoadingSkeleton />;
  }

  const toggleServiceType = (flag: TenantServiceTypes, checked: boolean) => {
    setBusiness((current) => ({
      ...current,
      serviceTypes: checked ? current.serviceTypes | flag : current.serviceTypes & ~flag,
    }));
  };

  /** Şahıs şirketinde vergi kimliği TCKN'dir; etiket ve ipucu seçime göre değişir. */
  const isSoleProprietorship = company.legalEntityType === LegalEntityType.SoleProprietorship;

  const tabs: Array<{
    id: BusinessProfileTabId;
    label: string;
    icon: React.ComponentType<{ size?: number; className?: string }>;
    isComplete?: boolean;
    activeColor: string;
  }> = [
    {
      id: 'contact',
      label: l('Onboarding:Contact:Title', 'Yetkili kişi'),
      icon: UserCheck,
      isComplete: profile.isContactComplete,
      activeColor: 'bg-blue-600 shadow-blue-600/20 text-white',
    },
    {
      id: 'company',
      label: l('CompanyDetails', 'Firma bilgileri'),
      icon: FileText,
      isComplete: profile.isCompanyComplete,
      activeColor: 'bg-indigo-600 shadow-indigo-600/20 text-white',
    },
    {
      id: 'business',
      label: l('Onboarding:Business:Title', 'İşletmeniz'),
      icon: Store,
      isComplete: profile.isBusinessComplete,
      activeColor: 'bg-amber-600 shadow-amber-600/20 text-white',
    },
    {
      id: 'billing',
      label: l('BillingDetails', 'Fatura bilgileri'),
      icon: Receipt,
      isComplete: profile.isBillingComplete,
      activeColor: 'bg-emerald-600 shadow-emerald-600/20 text-white',
    },
    {
      id: 'channels',
      label: l('Channels', 'Kanallar'),
      icon: Globe,
      isComplete: Boolean(profile.website || profile.instagramHandle),
      activeColor: 'bg-cyan-600 shadow-cyan-600/20 text-white',
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        icon={Building2}
        title={l('BusinessProfile', 'İşletme Profili')}
        description={l(
          'BusinessProfileDescription',
          'İşletmenize ait iletişim, firma, adres ve fatura bilgilerini buradan yönetin.',
        )}
      />

      {!canEdit && (
        <p className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-xs text-slate-600 dark:border-slate-700 dark:bg-slate-800/60 dark:text-slate-300">
          {l('BusinessProfileReadOnly', 'Bu bilgileri görüntüleyebilirsiniz ancak düzenleme yetkiniz yok.')}
        </p>
      )}

      {/* Modern Tabs Navigation */}
      <div
        role="tablist"
        aria-label={l('BusinessProfileTabs', 'İşletme profili sekmeleri')}
        className="flex flex-wrap gap-2 border-b border-slate-200 dark:border-slate-800 pb-3"
      >
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const selected = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={selected}
              className={`flex items-center gap-2 px-4 py-2.5 text-xs font-bold rounded-xl transition-all cursor-pointer ${
                selected
                  ? `${tab.activeColor} shadow-md`
                  : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-800 shadow-2xs'
              }`}
              onClick={() => setActiveTab(tab.id)}
            >
              <Icon size={16} />
              <span>{tab.label}</span>
              {tab.isComplete !== undefined && (
                <span
                  className={`ml-1 px-1.5 py-0.5 rounded-full text-[10px] font-semibold ${
                    selected
                      ? 'bg-white/20 text-white'
                      : tab.isComplete
                        ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400'
                        : 'bg-amber-500/10 text-amber-600 dark:text-amber-400'
                  }`}
                >
                  {tab.isComplete ? l('Completed', 'Tamamlandı') : l('Missing', 'Eksik')}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* ── 1. Yetkili kişi ────────────────────────────────────────────── */}
      {activeTab === 'contact' && (
        <ProfileSection
          id="section-contact"
          icon={UserCheck}
          iconColor="text-blue-600 dark:text-blue-400"
          badgeBgClass="bg-blue-500/10 border-blue-500/20"
          title={l('Onboarding:Contact:Title', 'Yetkili kişi')}
          description={l('Onboarding:Contact:Description', 'İşletmeyle ilgili konularda size nasıl ulaşacağımızı belirtin.')}
          isComplete={profile.isContactComplete}
          isSaving={savingSection === 'contact'}
          canEdit={canEdit}
          l={l}
          onSubmit={(event) => {
            event.preventDefault();
            void save('contact', () =>
              tenantProfileService.updateContact({
                fullName: contact.fullName.trim() || null,
                title: contact.title.trim() || null,
                email: contact.email.trim() || null,
                phone: contact.phone.trim() || null,
              }),
            );
          }}
        >
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label htmlFor="contact-name" className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                {l('FullName', 'Ad soyad')}
              </label>
              <input
                id="contact-name"
                className="form-input w-full dark:bg-slate-800 dark:border-slate-700 dark:text-slate-100"
                value={contact.fullName}
                disabled={!canEdit}
                onChange={(e) => setContact({ ...contact, fullName: e.target.value })}
              />
            </div>
            <div className="space-y-1.5">
              <label htmlFor="contact-job" className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                {l('JobTitle', 'Görev / ünvan')}
              </label>
              <input
                id="contact-job"
                className="form-input w-full dark:bg-slate-800 dark:border-slate-700 dark:text-slate-100"
                value={contact.title}
                disabled={!canEdit}
                onChange={(e) => setContact({ ...contact, title: e.target.value })}
              />
            </div>
            <div className="space-y-1.5">
              <label htmlFor="contact-mail" className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                {l('Email', 'E-posta')}
              </label>
              <input
                id="contact-mail"
                type="email"
                className="form-input w-full dark:bg-slate-800 dark:border-slate-700 dark:text-slate-100"
                value={contact.email}
                disabled={!canEdit}
                onChange={(e) => setContact({ ...contact, email: e.target.value })}
              />
            </div>
            <div className="space-y-1.5">
              <label htmlFor="contact-phone" className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                {l('MobilePhone', 'Cep telefonu')}
              </label>
              <input
                id="contact-phone"
                type="tel"
                className="form-input w-full dark:bg-slate-800 dark:border-slate-700 dark:text-slate-100"
                value={contact.phone}
                disabled={!canEdit}
                onChange={(e) => setContact({ ...contact, phone: e.target.value })}
              />
              <p className="text-[11px] text-slate-500 dark:text-slate-400">{l('PhoneHint', 'Örnek: 0532 111 22 33')}</p>
            </div>
          </div>
        </ProfileSection>
      )}

      {/* ── 2. Firma / legal ───────────────────────────────────────────── */}
      {activeTab === 'company' && (
        <ProfileSection
          id="section-company"
          icon={FileText}
          iconColor="text-indigo-600 dark:text-indigo-400"
          badgeBgClass="bg-indigo-500/10 border-indigo-500/20"
          title={l('CompanyDetails', 'Firma bilgileri')}
          description={l('CompanyDetailsDescription', 'Fatura kesilebilmesi için gereken resmi bilgiler.')}
          isComplete={profile.isCompanyComplete}
          isSaving={savingSection === 'company'}
          canEdit={canEdit}
          l={l}
          onSubmit={(event) => {
            event.preventDefault();
            void save('company', () =>
              tenantProfileService.updateCompany({
                legalName: company.legalName.trim() || null,
                legalEntityType: company.legalEntityType === '' ? null : company.legalEntityType,
                taxOffice: company.taxOffice.trim() || null,
                taxNumber: company.taxNumber.trim() || null,
                mersisNo: company.mersisNo.trim() || null,
                businessAddress,
              }),
            );
          }}
        >
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5 sm:col-span-2">
              <label htmlFor="legal-name" className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                {l('LegalName', 'Ticari ünvan')}
              </label>
              <input
                id="legal-name"
                className="form-input w-full dark:bg-slate-800 dark:border-slate-700 dark:text-slate-100"
                value={company.legalName}
                disabled={!canEdit}
                onChange={(e) => setCompany({ ...company, legalName: e.target.value })}
              />
            </div>
            <div className="space-y-1.5">
              <label htmlFor="legal-type" className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                {l('LegalEntityType', 'Tüzel kişilik tipi')}
              </label>
              <select
                id="legal-type"
                className="form-input w-full dark:bg-slate-800 dark:border-slate-700 dark:text-slate-100"
                value={company.legalEntityType}
                disabled={!canEdit}
                onChange={(e) =>
                  setCompany({
                    ...company,
                    legalEntityType: e.target.value === '' ? '' : (Number(e.target.value) as LegalEntityType),
                  })
                }
              >
                <option value="">{l('SelectPlaceholder', 'Seçiniz')}</option>
                {LEGAL_ENTITY_TYPES.map(([value, key, fallback]) => (
                  <option key={value} value={value}>{l(key, fallback)}</option>
                ))}
              </select>
            </div>
            <div className="space-y-1.5">
              <label htmlFor="tax-office" className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                {l('TaxOffice', 'Vergi dairesi')}
              </label>
              <input
                id="tax-office"
                className="form-input w-full dark:bg-slate-800 dark:border-slate-700 dark:text-slate-100"
                value={company.taxOffice}
                disabled={!canEdit}
                onChange={(e) => setCompany({ ...company, taxOffice: e.target.value })}
              />
            </div>
            <div className="space-y-1.5">
              <label htmlFor="tax-number" className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                {isSoleProprietorship ? l('IdentityNumber', 'TCKN') : l('TaxNumber', 'Vergi kimlik no')}
              </label>
              <input
                id="tax-number"
                inputMode="numeric"
                className="form-input w-full dark:bg-slate-800 dark:border-slate-700 dark:text-slate-100"
                value={company.taxNumber}
                disabled={!canEdit}
                onChange={(e) => setCompany({ ...company, taxNumber: e.target.value })}
              />
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                {isSoleProprietorship
                  ? l('IdentityNumberHint', 'Şahıs şirketlerinde 11 haneli TCKN girilir.')
                  : l('TaxNumberHint', 'Tüzel kişiliklerde 10 haneli vergi kimlik numarası girilir.')}
              </p>
            </div>
            <div className="space-y-1.5">
              <label htmlFor="mersis" className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                {l('MersisNo', 'MERSİS no')}
              </label>
              <input
                id="mersis"
                className="form-input w-full dark:bg-slate-800 dark:border-slate-700 dark:text-slate-100"
                value={company.mersisNo}
                disabled={!canEdit}
                onChange={(e) => setCompany({ ...company, mersisNo: e.target.value })}
              />
            </div>
          </div>

          <div className="pt-2">
            <h3 className="mb-3 text-xs font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">
              {l('BusinessAddress', 'İşletme adresi')}
            </h3>
            <AddressFields value={businessAddress} onChange={setBusinessAddress} disabled={!canEdit} idPrefix="business-address" l={l} />
          </div>
        </ProfileSection>
      )}

      {/* ── 3. İşletme ─────────────────────────────────────────────────── */}
      {activeTab === 'business' && (
        <ProfileSection
          id="section-business"
          icon={Store}
          iconColor="text-amber-600 dark:text-amber-400"
          badgeBgClass="bg-amber-500/10 border-amber-500/20"
          title={l('Onboarding:Business:Title', 'İşletmeniz')}
          isComplete={profile.isBusinessComplete}
          isSaving={savingSection === 'business'}
          canEdit={canEdit}
          l={l}
          onSubmit={(event) => {
            event.preventDefault();
            void save('business', () =>
              tenantProfileService.updateBusiness({
                businessType: business.businessType === '' ? null : business.businessType,
                serviceTypes: business.serviceTypes,
                seatCapacity: toNullableNumber(business.seatCapacity),
                branchCount: toNullableNumber(business.branchCount),
                employeeRange: business.employeeRange === '' ? null : business.employeeRange,
              }),
            );
          }}
        >
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label htmlFor="biz-type" className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                {l('BusinessType', 'İşletme tipi')}
              </label>
              <select
                id="biz-type"
                className="form-input w-full dark:bg-slate-800 dark:border-slate-700 dark:text-slate-100"
                value={business.businessType}
                disabled={!canEdit}
                onChange={(e) =>
                  setBusiness({
                    ...business,
                    businessType: e.target.value === '' ? '' : (Number(e.target.value) as BusinessType),
                  })
                }
              >
                <option value="">{l('SelectPlaceholder', 'Seçiniz')}</option>
                {BUSINESS_TYPES.map(([value, key, fallback]) => (
                  <option key={value} value={value}>{l(key, fallback)}</option>
                ))}
              </select>
            </div>
            <div className="space-y-1.5">
              <label htmlFor="employee-range" className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                {l('EmployeeRange', 'Personel sayısı')}
              </label>
              <select
                id="employee-range"
                className="form-input w-full dark:bg-slate-800 dark:border-slate-700 dark:text-slate-100"
                value={business.employeeRange}
                disabled={!canEdit}
                onChange={(e) =>
                  setBusiness({
                    ...business,
                    employeeRange: e.target.value === '' ? '' : (Number(e.target.value) as EmployeeRange),
                  })
                }
              >
                <option value="">{l('SelectPlaceholder', 'Seçiniz')}</option>
                {EMPLOYEE_RANGES.map(([value, label]) => (
                  <option key={value} value={value}>{label}</option>
                ))}
              </select>
            </div>
            <div className="space-y-1.5">
              <label htmlFor="seat-capacity" className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                {l('SeatCapacity', 'Koltuk kapasitesi')}
              </label>
              <input
                id="seat-capacity"
                type="number"
                min={0}
                className="form-input w-full dark:bg-slate-800 dark:border-slate-700 dark:text-slate-100"
                value={business.seatCapacity}
                disabled={!canEdit}
                onChange={(e) => setBusiness({ ...business, seatCapacity: e.target.value })}
              />
            </div>
            <div className="space-y-1.5">
              <label htmlFor="branch-count" className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                {l('BranchCount', 'Şube sayısı')}
              </label>
              <input
                id="branch-count"
                type="number"
                min={0}
                className="form-input w-full dark:bg-slate-800 dark:border-slate-700 dark:text-slate-100"
                value={business.branchCount}
                disabled={!canEdit}
                onChange={(e) => setBusiness({ ...business, branchCount: e.target.value })}
              />
            </div>
          </div>

          <div className="space-y-2">
            <span className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
              {l('ServiceTypes', 'Hizmet tipleri')}
            </span>
            <div className="grid gap-2 sm:grid-cols-3">
              {SERVICE_TYPES.map(([flag, key, fallback]) => (
                <label
                  key={flag}
                  className="flex cursor-pointer items-center gap-2 rounded-xl border border-slate-200 p-3 transition-colors hover:border-amber-400 dark:border-slate-700 dark:bg-slate-800/40 dark:hover:border-amber-500/50"
                >
                  <input
                    type="checkbox"
                    className="h-4 w-4 accent-amber-500"
                    disabled={!canEdit}
                    checked={(business.serviceTypes & flag) === flag}
                    onChange={(e) => toggleServiceType(flag, e.target.checked)}
                  />
                  <span className="text-sm text-slate-700 dark:text-slate-200">{l(key, fallback)}</span>
                </label>
              ))}
            </div>
          </div>
        </ProfileSection>
      )}

      {/* ── 4. Fatura ──────────────────────────────────────────────────── */}
      {activeTab === 'billing' && (
        <ProfileSection
          id="section-billing"
          icon={Receipt}
          iconColor="text-emerald-600 dark:text-emerald-400"
          badgeBgClass="bg-emerald-500/10 border-emerald-500/20"
          title={l('BillingDetails', 'Fatura bilgileri')}
          isComplete={profile.isBillingComplete}
          isSaving={savingSection === 'billing'}
          canEdit={canEdit}
          l={l}
          onSubmit={(event) => {
            event.preventDefault();
            void save('billing', () =>
              tenantProfileService.updateBilling({
                billingEmail: billing.billingEmail.trim() || null,
                billingAddress: billingSameAsBusiness ? null : billingAddress,
                isEInvoiceTaxpayer: billing.isEInvoiceTaxpayer,
              }),
            );
          }}
        >
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label htmlFor="billing-email" className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                {l('BillingEmail', 'Fatura e-postası')}
              </label>
              <input
                id="billing-email"
                type="email"
                className="form-input w-full dark:bg-slate-800 dark:border-slate-700 dark:text-slate-100"
                value={billing.billingEmail}
                disabled={!canEdit}
                onChange={(e) => setBilling({ ...billing, billingEmail: e.target.value })}
              />
            </div>
            <label className="flex items-center gap-2 self-end pb-2 cursor-pointer">
              <input
                type="checkbox"
                className="h-4 w-4 accent-amber-500"
                disabled={!canEdit}
                checked={billing.isEInvoiceTaxpayer}
                onChange={(e) => setBilling({ ...billing, isEInvoiceTaxpayer: e.target.checked })}
              />
              <span className="text-sm text-slate-700 dark:text-slate-200">
                {l('IsEInvoiceTaxpayer', 'E-fatura mükellefiyim')}
              </span>
            </label>
          </div>

          <label className="flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              className="h-4 w-4 accent-amber-500"
              disabled={!canEdit}
              checked={billingSameAsBusiness}
              onChange={(e) => setBillingSameAsBusiness(e.target.checked)}
            />
            <span className="text-sm text-slate-700 dark:text-slate-200">
              {l('BillingAddressSameAsBusiness', 'Fatura adresi işletme adresiyle aynı')}
            </span>
          </label>

          {!billingSameAsBusiness && (
            <AddressFields value={billingAddress} onChange={setBillingAddress} disabled={!canEdit} idPrefix="billing-address" l={l} />
          )}
        </ProfileSection>
      )}

      {/* ── 5. Kanallar ────────────────────────────────────────────────── */}
      {activeTab === 'channels' && (
        <ProfileSection
          id="section-channels"
          icon={Globe}
          iconColor="text-cyan-600 dark:text-cyan-400"
          badgeBgClass="bg-cyan-500/10 border-cyan-500/20"
          title={l('Channels', 'Kanallar')}
          isSaving={savingSection === 'channels'}
          canEdit={canEdit}
          l={l}
          onSubmit={(event) => {
            event.preventDefault();
            void save('channels', () =>
              tenantProfileService.updateChannels({
                website: channels.website.trim() || null,
                instagramHandle: channels.instagramHandle.trim() || null,
              }),
            );
          }}
        >
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label htmlFor="website" className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                {l('Website', 'Web sitesi')}
              </label>
              <input
                id="website"
                className="form-input w-full dark:bg-slate-800 dark:border-slate-700 dark:text-slate-100"
                value={channels.website}
                disabled={!canEdit}
                onChange={(e) => setChannels({ ...channels, website: e.target.value })}
              />
            </div>
            <div className="space-y-1.5">
              <label htmlFor="instagram" className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                {l('InstagramHandle', 'Instagram')}
              </label>
              <input
                id="instagram"
                className="form-input w-full dark:bg-slate-800 dark:border-slate-700 dark:text-slate-100"
                placeholder="@"
                value={channels.instagramHandle}
                disabled={!canEdit}
                onChange={(e) => setChannels({ ...channels, instagramHandle: e.target.value })}
              />
            </div>
          </div>
        </ProfileSection>
      )}

      {toast && <Toast message={toast.message} type={toast.type} onClose={() => setToast(null)} />}
    </div>
  );
};

export default BusinessProfileView;
