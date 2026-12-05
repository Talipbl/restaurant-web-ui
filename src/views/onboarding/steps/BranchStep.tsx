import React, { useState } from 'react';
import { Loader2 } from 'lucide-react';
import { onboardingService } from '../../../api/services';
import { DarkField, DarkInput, FormError, GhostButton, PrimaryButton } from '../onboardingFields';
import type { StepProps } from './stepTypes';

/** İlk şube oluşturma adımı (isteğe bağlı). */
export const BranchStep: React.FC<StepProps> = ({ state, l, submit, isSubmitting, error, onBack }) => {
  const [displayName, setDisplayName] = useState(state.tenantDisplayName ?? '');
  const [localError, setLocalError] = useState<string | null>(null);

  const handleCreate = async (event: React.FormEvent) => {
    event.preventDefault();
    setLocalError(null);

    if (!displayName.trim()) {
      setLocalError(l('Onboarding:Branch:NameRequired', 'Şube adı gerekli.'));
      return;
    }

    await submit(() => onboardingService.createFirstBranch({ displayName: displayName.trim() }));
  };

  const handleSkip = async () => {
    setLocalError(null);
    await submit(() => onboardingService.skipBranch());
  };

  return (
    <form onSubmit={handleCreate} className="space-y-5" noValidate>
      <div className="space-y-2">
        <h2 className="text-lg font-bold text-slate-900 dark:text-white">
          {l('Onboarding:Branch:Title', 'İlk şubeniz')}
        </h2>
        <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-400">
          {l(
            'Onboarding:Branch:Description',
            'Siparişler, kasa ve raporlar şube bazında çalışır. Tek şubeniz varsa işletme adını kullanabilirsiniz.',
          )}
        </p>
      </div>

      <FormError message={localError ?? error} />

      <DarkField label={l('BranchName', 'Şube adı')} htmlFor="branch-name">
        <DarkInput
          id="branch-name"
          autoFocus
          value={displayName}
          onChange={(event) => setDisplayName(event.target.value)}
        />
      </DarkField>

      <div className="flex flex-wrap gap-2">
        <PrimaryButton type="submit" disabled={isSubmitting}>
          {isSubmitting && <Loader2 size={15} className="animate-spin" />}
          {l('Onboarding:Branch:Create', 'Şubeyi oluştur')}
        </PrimaryButton>
        <GhostButton type="button" onClick={handleSkip} disabled={isSubmitting}>
          {l('Onboarding:Branch:Skip', 'Şimdilik geç')}
        </GhostButton>
        {onBack && (
          <GhostButton type="button" onClick={onBack} disabled={isSubmitting}>
            {l('Back', 'Geri')}
          </GhostButton>
        )}
      </div>
    </form>
  );
};

export default BranchStep;
