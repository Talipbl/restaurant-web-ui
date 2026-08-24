import React from 'react';
import { KeyRound } from 'lucide-react';
import { useNavigate } from '@tanstack/react-router';
import { userPinService } from '../../api/services';
import { logout } from '../../auth/authService';
import { useLocalization } from '../../context/AbpContext';
import PinSetupScreen from '../../components/common/PinSetupScreen';
import queryClient from '../../api/queryClient';
import { USER_PIN_STATUS_QUERY_KEY } from '../../api/pinStatusQueryKey';

/**
 * bkz. REST-230 - PIN'i olmayan kullanıcı tam giriş sonrası buraya yönlendirilir; PIN
 * belirlemeden başka hiçbir sayfaya gidemez (bkz. router.tsx requirePinGuard).
 */
export const SetPinView: React.FC = () => {
  const { l } = useLocalization();
  const navigate = useNavigate();

  const handleSubmit = async (pin: string) => {
    await userPinService.setInitialPin({ pin });
    await queryClient.invalidateQueries({ queryKey: USER_PIN_STATUS_QUERY_KEY });
    await navigate({ to: '/' });
  };

  return (
    <PinSetupScreen
      icon={<KeyRound size={26} color="#ffffff" />}
      title={l('SetYourPin', 'PIN Belirleyin')}
      subtitle={l('SetPinExplanation', 'Oturum kilidini açmak için kullanacağınız 4 haneli PIN\'i belirleyin. Devam etmeden önce bu adımı tamamlamanız gerekir.')}
      cardTitle={l('CreatePin', 'PIN Oluştur')}
      cardDescription={l('OnlyYouKnowThisPin', 'Bu PIN yalnızca siz tarafından bilinir; yöneticiniz dahil kimse göremez.')}
      submitLabel={l('SavePin', "PIN'i Kaydet")}
      savingLabel={l('Saving', 'Kaydediliyor...')}
      onSubmit={handleSubmit}
      footer={(
        <button
          type="button"
          className="text-slate-400 hover:text-rose-400 underline transition-colors cursor-pointer"
          onClick={() => void logout()}
        >
          {l('LogOut', 'Çıkış Yap')}
        </button>
      )}
    />
  );
};

export default SetPinView;
