import React from 'react';
import { KeyRound } from 'lucide-react';
import { useNavigate } from '@tanstack/react-router';
import { userPinService } from '../../api/services';
import { useLocalization } from '../../context/AbpContext';
import PinSetupScreen from '../../components/common/PinSetupScreen';
import { clearPinResetPending } from '../../state/pinResetFlag';

/**
 * bkz. REST-233 - "PIN'imi unuttum" akışı. Buraya yalnızca kullanıcı tam giriş (kullanıcı
 * adı+parola) yaptıktan SONRA ulaşılır (bkz. router.tsx resetPinGuard, pinResetFlag.ts).
 * Mevcut PIN İSTEMEZ - REST-230'un kararı: tam giriş zaten yeterince güçlü doğrulama.
 */
export const ResetPinView: React.FC = () => {
  const { l } = useLocalization();
  const navigate = useNavigate();

  const handleSubmit = async (pin: string) => {
    await userPinService.resetPin({ pin });
    clearPinResetPending();
    await navigate({ to: '/' });
  };

  return (
    <PinSetupScreen
      icon={<KeyRound size={26} color="#ffffff" />}
      title={l('ResetYourPin', 'Yeni PIN Belirleyin')}
      subtitle={l('ResetPinExplanation', 'Tam giriş yaptığınız için mevcut PIN\'iniz sorulmuyor. Yeni PIN\'inizi belirleyin.')}
      cardTitle={l('CreatePin', 'PIN Oluştur')}
      cardDescription={l('OnlyYouKnowThisPin', 'Bu PIN yalnızca siz tarafından bilinir; yöneticiniz dahil kimse göremez.')}
      submitLabel={l('SavePin', "PIN'i Kaydet")}
      savingLabel={l('Saving', 'Kaydediliyor...')}
      onSubmit={handleSubmit}
    />
  );
};

export default ResetPinView;
