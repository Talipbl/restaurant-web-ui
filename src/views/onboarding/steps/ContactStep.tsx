import React, { useState } from 'react';
import { Loader2 } from 'lucide-react';
import { onboardingService } from '../../../api/services';
import { DarkField, DarkInput, FormError, GhostButton, PrimaryButton } from '../onboardingFields';
import type { StepProps } from './stepTypes';

/** Yetkili kişi iletişim bilgileri adımı. */
export const ContactStep: React.FC<StepProps> = ({ state, l, submit, isSubmitting, error, onBack }) => {
  const profile = state.profile;
  const [fullName, setFullName] = useState(profile.contactFullName ?? '');
  const [title, setTitle] = useState(profile.contactTitle ?? '');
  const [email, setEmail] = useState(profile.contactEmail ?? state.adminEmail ?? '');
  const [phone, setPhone] = useState(profile.contactPhone ?? '');

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    await submit(() =>
      onboardingService.saveContact({
        fullName: fullName.trim() || null,
        title: title.trim() || null,
        email: email.trim() || null,
        phone: phone.trim() || null,
      }),
    );
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-5" noValidate>
      <div className="space-y-2">
        <h2 className="text-lg font-bold text-slate-900 dark:text-white">
          {l('Onboarding:Contact:Title', 'Yetkili kişi')}
        </h2>
        <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-400">
          {l(
            'Onboarding:Contact:Description',
            'İşletmeyle ilgili konularda size nasıl ulaşacağımızı belirtin.',
          )}
        </p>
      </div>

      <FormError message={error} />

      <div className="grid gap-4 sm:grid-cols-2">
        <DarkField label={l('FullName', 'Ad soyad')} htmlFor="contact-full-name" required>
          <DarkInput
            id="contact-full-name"
            autoFocus
            autoComplete="name"
            value={fullName}
            onChange={(event) => setFullName(event.target.value)}
          />
        </DarkField>

        <DarkField label={l('JobTitle', 'Görev / ünvan')} htmlFor="contact-title">
          <DarkInput
            id="contact-title"
            autoComplete="organization-title"
            value={title}
            onChange={(event) => setTitle(event.target.value)}
          />
        </DarkField>

        <DarkField label={l('Email', 'E-posta')} htmlFor="contact-email" required>
          <DarkInput
            id="contact-email"
            type="email"
            autoComplete="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
          />
        </DarkField>

        <DarkField
          label={l('MobilePhone', 'Cep telefonu')}
          htmlFor="contact-phone"
          required
          description={l('PhoneHint', 'Örnek: 0532 111 22 33')}
        >
          <DarkInput
            id="contact-phone"
            type="tel"
            inputMode="tel"
            autoComplete="tel"
            value={phone}
            onChange={(event) => setPhone(event.target.value)}
          />
        </DarkField>
      </div>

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

export default ContactStep;
