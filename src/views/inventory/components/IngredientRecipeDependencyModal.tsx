import { useLocalization } from '../../../context/AbpContext';
import React from 'react';
import { AlertTriangle, Power, ExternalLink, X } from 'lucide-react';
import { useNavigate } from '@tanstack/react-router';
import Modal, { ModalHeader, ModalBody, ModalFooter } from '../../../components/common/Modal';
import { type IngredientDto } from '../../../api/services';

export interface IngredientRecipeDependencyModalProps {
  isOpen: boolean;
  onClose: () => void;
  ingredient: IngredientDto | null;
  onDeactivate: (ingredient: IngredientDto) => Promise<void>;
}

export const IngredientRecipeDependencyModal: React.FC<IngredientRecipeDependencyModalProps> = ({
  isOpen,
  onClose,
  ingredient,
  onDeactivate,
}) => {
  const { l } = useLocalization();
  const navigate = useNavigate();

  if (!isOpen || !ingredient) return null;

  const handleDeactivate = async () => {
    await onDeactivate(ingredient);
    onClose();
  };

  const handleNavigateToRecipes = () => {
    onClose();
    navigate({ to: '/recipes' as any });
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} maxWidthClass="max-w-[500px]">
      <ModalHeader
        title={l('MaterialCannotBeDeletedActiveRecipeDependency', 'Malzeme Silinemez: Aktif Reçete Bağımlılığı')}
        subtitle={l('IngredientUsedInActiveRecipes', 'Bu hammadde bir veya daha fazla aktif menü reçetesinde kullanılmaktadır.')}
        icon={AlertTriangle}
        onClose={onClose}
      />

      <ModalBody>
        <div className="space-y-4">
          <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs leading-relaxed flex items-start gap-3">
            <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
            <div>
              <p className="font-bold text-amber-950 mb-1">
                "{ingredient.name}" ({ingredient.code || 'ING'}) hammadde kaydı koruma altındadır.
              </p>
              <p>
                Aktif ürün reçetelerinde kullanılan malzemelerin doğrudan silinmesi maliyet hesaplamalarını ve stok tüketim hareketlerini bozar.
              </p>
            </div>
          </div>

          <div className="space-y-2 text-xs text-slate-600">
            <p className="font-semibold text-slate-800">{l('SuggestedSolutions', 'Önerilen Çözümler:')}</p>
            <ul className="list-disc list-inside space-y-1 pl-1">
              <li>
                <strong>{l('DeactivateMaterial', 'Malzemeyi Pasife Alın:')}</strong> Artık sipariş verilmesini engeller ancak mevcut reçete ve geçmiş kayıt bütünlüğünü korur.
              </li>
              <li>
                <strong>{l('RemoveFromRecipes', 'Reçetelerden Çıkarın:')}</strong> İlgili reçeteleri güncelleyip bu malzemeyi alternatif bir ürünle değiştirdikten sonra silebilirsiniz.
              </li>
            </ul>
          </div>
        </div>
      </ModalBody>

      <ModalFooter
        onCancel={onClose}
        cancelText="Kapat"
        extraActions={
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleNavigateToRecipes}
              className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-300 text-xs font-semibold text-slate-700 bg-white hover:bg-slate-50 transition-colors cursor-pointer"
            >
              <span>{l('GoToRecipes', 'Reçetelere Git')}</span>
              <ExternalLink className="w-3.5 h-3.5 text-slate-400" />
            </button>

            <button
              type="button"
              onClick={handleDeactivate}
              className="flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold text-white bg-amber-600 hover:bg-amber-500 active:bg-amber-700 transition-all shadow-xs cursor-pointer"
            >
              <Power className="w-3.5 h-3.5" />
              <span>Malzemeyi Pasife Al</span>
            </button>
          </div>
        }
      />
    </Modal>
  );
};

export default IngredientRecipeDependencyModal;
