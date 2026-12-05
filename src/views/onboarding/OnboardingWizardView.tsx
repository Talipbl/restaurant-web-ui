import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate } from '@tanstack/react-router';
import {
  OnboardingStatus,
  OnboardingStep,
  onboardingService,
  type OnboardingStateDto,
} from '../../api/services';
import { useLocalization } from '../../context/AbpContext';
import { logout } from '../../auth/authService';
import { parseApiError } from '../../utils/apiErrorHandler';
import OnboardingShell, { OnboardingLoading } from './OnboardingShell';
import OnboardingStepper, { type StepDefinition } from './OnboardingStepper';
import WelcomeStep from './steps/WelcomeStep';
import PasswordStep from './steps/PasswordStep';
import ContactStep from './steps/ContactStep';
import BusinessStep from './steps/BusinessStep';
import TermsStep from './steps/TermsStep';
import PinStep from './steps/PinStep';
import BranchStep from './steps/BranchStep';
import SummaryStep from './steps/SummaryStep';

/** Yeni kiracı ilk kurulum sihirbazı ana ekranı. */
export const OnboardingWizardView: React.FC = () => {
  const { l } = useLocalization();
  const navigate = useNavigate();

  const [state, setState] = useState<OnboardingStateDto | null>(null);
  const [activeStep, setActiveStep] = useState<OnboardingStep | null>(null);
  const [showWelcome, setShowWelcome] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);

  const applyState = useCallback((next: OnboardingStateDto) => {
    setState(next);
    setActiveStep((current) =>
      current === null || next.currentStep > current ? next.currentStep : current,
    );
  }, []);

  useEffect(() => {
    let cancelled = false;

    onboardingService
      .getState()
      .then((result) => {
        if (cancelled) return;
        if (result.status === OnboardingStatus.Completed) {
          void navigate({ to: '/' });
          return;
        }
        applyState(result);
        setShowWelcome(result.status === OnboardingStatus.NotStarted);
      })
      .catch((err: any) => {
        if (!cancelled) {
          setLoadError(parseApiError(err, undefined, l).message);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [applyState, l, navigate]);

  const submit = useCallback(
    async (action: () => Promise<OnboardingStateDto>): Promise<boolean> => {
      setIsSubmitting(true);
      setError(null);
      try {
        const next = await action();

        if (next.status === OnboardingStatus.Completed) {
          // Kurulum tamamlandı; güncel yetki ve claim'lerle ana sayfaya yönlendirilir.
          window.location.assign('/');
          return true;
        }

        applyState(next);
        return true;
      } catch (err: any) {
        setError(parseApiError(err, undefined, l).message);
        return false;
      } finally {
        setIsSubmitting(false);
      }
    },
    [applyState, l],
  );

  if (loadError) {
    return (
      <OnboardingShell title={l('Onboarding:Title', 'İlk kurulum')}>
        <p className="text-sm text-rose-300">{loadError}</p>
      </OnboardingShell>
    );
  }

  if (!state || activeStep === null) {
    return <OnboardingLoading label={l('Loading', 'Yükleniyor...')} />;
  }

  const stepDefinitions: StepDefinition[] = [
    { step: OnboardingStep.Password, label: l('Onboarding:Step:Password', 'Parola') },
    { step: OnboardingStep.Contact, label: l('Onboarding:Step:Contact', 'Yetkili kişi') },
    { step: OnboardingStep.Business, label: l('Onboarding:Step:Business', 'İşletme') },
    { step: OnboardingStep.Terms, label: l('Onboarding:Step:Terms', 'Sözleşme') },
    { step: OnboardingStep.Pin, label: l('Onboarding:Step:Pin', 'PIN') },
    { step: OnboardingStep.Branch, label: l('Onboarding:Step:Branch', 'Şube'), optional: true },
    { step: OnboardingStep.Summary, label: l('Onboarding:Step:Summary', 'Özet') },
  ];

  const goBack = () => {
    setError(null);
    setActiveStep((current) =>
      current && current > OnboardingStep.Password ? ((current - 1) as OnboardingStep) : current,
    );
  };

  const goToStep = (step: OnboardingStep) => {
    setError(null);
    setActiveStep(step);
  };

  const stepProps = {
    state,
    l,
    submit,
    isSubmitting,
    error,
    onBack: activeStep > OnboardingStep.Password ? goBack : undefined,
  };

  if (showWelcome) {
    return (
      <OnboardingShell
        title={l('Onboarding:Title', 'İlk kurulum')}
        subtitle={state.tenantDisplayName ?? undefined}
        footer={
          <button
            type="button"
            onClick={() => void logout()}
            className="cursor-pointer underline transition-colors hover:text-rose-400"
          >
            {l('LogOut', 'Çıkış Yap')}
          </button>
        }
      >
        <WelcomeStep state={state} l={l} onStart={() => setShowWelcome(false)} />
      </OnboardingShell>
    );
  }

  const renderStep = () => {
    switch (activeStep) {
      case OnboardingStep.Password:
        return <PasswordStep {...stepProps} />;
      case OnboardingStep.Contact:
        return <ContactStep {...stepProps} />;
      case OnboardingStep.Business:
        return <BusinessStep {...stepProps} />;
      case OnboardingStep.Terms:
        return <TermsStep {...stepProps} />;
      case OnboardingStep.Pin:
        return <PinStep {...stepProps} />;
      case OnboardingStep.Branch:
        return <BranchStep {...stepProps} />;
      case OnboardingStep.Summary:
      default:
        return <SummaryStep {...stepProps} onGoToStep={goToStep} />;
    }
  };

  return (
    <OnboardingShell
      title={l('Onboarding:Title', 'İlk kurulum')}
      subtitle={state.tenantDisplayName ?? undefined}
      stepper={
        <OnboardingStepper
          steps={stepDefinitions}
          activeStep={activeStep}
          serverStep={state.currentStep}
          onSelect={goToStep}
        />
      }
      footer={
        <button
          type="button"
          onClick={() => void logout()}
          className="cursor-pointer underline transition-colors hover:text-rose-400"
        >
          {l('LogOut', 'Çıkış Yap')}
        </button>
      }
    >
      {renderStep()}
    </OnboardingShell>
  );
};

export default OnboardingWizardView;
