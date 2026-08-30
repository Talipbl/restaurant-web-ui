import type { OnboardingStateDto } from '../../../api/services';

export type Localize = (key: string, fallback: string) => string;

export interface StepProps {
  state: OnboardingStateDto;
  l: Localize;
  /**
   * Adımı sunucuya gönderir. Sunucu güncel durumu döndürdüğü için istemci kendi
   * ilerlemesini hesaplamaz - "nerede kalındı" bilgisinin tek kaynağı sunucudur.
   */
  submit: (action: () => Promise<OnboardingStateDto>) => Promise<boolean>;
  isSubmitting: boolean;
  /** Sunucudan dönen, alana bağlanamayan genel hata. */
  error: string | null;
  onBack?: () => void;
}
