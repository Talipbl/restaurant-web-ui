import React, { useState, useEffect } from 'react';
import { Sparkles, Globe, Flame, X, Loader2, Check } from 'lucide-react';
import { useLocalization } from '../../../../context/AbpContext';
import {
  branchBoxRolloutService,
  BranchBoxRing,
} from '../../../../api/services/devices/branchBoxRolloutService';
import { parseApiError } from '../../../../utils/apiErrorHandler';

interface ChangeRingModalProps {
  isOpen: boolean;
  box: { id: string; name: string; ring?: BranchBoxRing | number | null } | null;
  onClose: () => void;
  onSuccess: (newRing: BranchBoxRing) => void;
}

export const ChangeRingModal: React.FC<ChangeRingModalProps> = ({
  isOpen,
  box,
  onClose,
  onSuccess,
}) => {
  const { l } = useLocalization();

  const [selectedRing, setSelectedRing] = useState<BranchBoxRing>(BranchBoxRing.General);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (box && box.ring != null) {
      setSelectedRing(box.ring as BranchBoxRing);
    } else {
      setSelectedRing(BranchBoxRing.General);
    }
    setErrorMsg(null);
  }, [box, isOpen]);

  if (!isOpen || !box) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    setErrorMsg(null);

    try {
      await branchBoxRolloutService.setBoxRing(box.id, { ring: selectedRing });
      onSuccess(selectedRing);
      onClose();
    } catch (err) {
      const parsed = parseApiError(err, l('FailedToChangeRing', 'Halka değiştirilemedi.'));
      setErrorMsg(parsed.message);
    } finally {
      setIsSubmitting(false);
    }
  };

  const ringOptions = [
    {
      ring: BranchBoxRing.Canary,
      name: l('RingCanary', 'Kanarya (Canary)'),
      desc: l('RingCanaryDesc', 'İlk açılan test/pilot halkası. Plan başlatıldığında yalnızca bu halka sürüm alır.'),
      icon: Flame,
      color: 'border-amber-400 bg-amber-50/50 dark:bg-amber-950/20 text-amber-700 dark:text-amber-300',
    },
    {
      ring: BranchBoxRing.Early,
      name: l('RingEarly', 'Erken (Early)'),
      desc: l('RingEarlyDesc', 'Kanarya halkası sağlıklı tamamlandıktan sonra açılan genişletilmiş pilot halkası.'),
      icon: Sparkles,
      color: 'border-sky-400 bg-sky-50/50 dark:bg-sky-950/20 text-sky-700 dark:text-sky-300',
    },
    {
      ring: BranchBoxRing.General,
      name: l('RingGeneral', 'Genel (General)'),
      desc: l('RingGeneralDesc', 'Tüm üretim kutularının varsayılan halkası. En son aşamada toplu dağıtılır.'),
      icon: Globe,
      color: 'border-slate-300 bg-slate-50/50 dark:bg-slate-800/30 text-slate-700 dark:text-slate-300',
    },
  ];

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/70 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in duration-150">
      <div className="relative w-full max-w-md rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 shadow-2xl space-y-4 animate-in zoom-in-95 duration-200">
        <div className="flex items-start justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
          <div>
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              {l('ChangeRing', 'Halka Değiştir')}
            </h3>
            <p className="text-xs text-slate-500 font-medium mt-0.5">{box.name}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={isSubmitting}
            className="text-slate-400 hover:text-slate-600 p-1 rounded-lg"
          >
            <X size={16} />
          </button>
        </div>

        {errorMsg && (
          <div className="p-2.5 rounded-lg bg-rose-50 text-rose-700 text-xs border border-rose-200">
            {errorMsg}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-3">
          <div className="space-y-2">
            {ringOptions.map((opt) => {
              const Icon = opt.icon;
              const isSelected = selectedRing === opt.ring;
              return (
                <div
                  key={opt.ring}
                  onClick={() => setSelectedRing(opt.ring)}
                  className={`p-3 rounded-xl border-2 cursor-pointer transition-all flex items-start gap-3 ${
                    isSelected
                      ? opt.color + ' ring-2 ring-teal-500/20 shadow-xs'
                      : 'border-slate-200 dark:border-slate-700 hover:border-slate-300 bg-white dark:bg-slate-800'
                  }`}
                >
                  <div className="mt-0.5">
                    <Icon size={18} />
                  </div>
                  <div className="flex-1">
                    <div className="text-xs font-bold text-slate-900 dark:text-white flex items-center justify-between">
                      <span>{opt.name}</span>
                      {isSelected && <Check size={16} className="text-teal-600" />}
                    </div>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                      {opt.desc}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
            <button
              type="button"
              onClick={onClose}
              disabled={isSubmitting}
              className="px-3.5 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition-colors"
            >
              {l('Cancel', 'Vazgeç')}
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold shadow-xs disabled:opacity-50 transition-colors"
            >
              {isSubmitting && <Loader2 size={13} className="animate-spin" />}
              <span>{l('Save', 'Kaydet')}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default ChangeRingModal;
