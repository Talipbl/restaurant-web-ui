import React, { useEffect, useState } from 'react';
import { Package, X, Loader2, Download } from 'lucide-react';
import { useLocalization } from '../../../context/AbpContext';
import {
  hostBranchBoxService,
  type BranchBoxInstallableReleaseDto,
} from '../../../api/services/devices/hostBranchBoxService';
import { parseApiError } from '../../../utils/apiErrorHandler';

interface InstallPackageModalProps {
  isOpen: boolean;
  box: { id: string; name: string; status: string } | null;
  onClose: () => void;
  onDownloaded: (message: string) => void;
}

/**
 * Kutu kurulum paketi: host bir sürüm seçer ve o kutuya özel zipi indirir. Liste yalnız geri
 * çekilmemiş ve kurulum paketi olan sürümleri taşır; varsayılan en yeni yayındır.
 */
export const InstallPackageModal: React.FC<InstallPackageModalProps> = ({ isOpen, box, onClose, onDownloaded }) => {
  const { l } = useLocalization();

  const [releases, setReleases] = useState<BranchBoxInstallableReleaseDto[]>([]);
  const [releaseId, setReleaseId] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [isDownloading, setIsDownloading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setIsLoading(true);
    setErrorMsg(null);
    hostBranchBoxService
      .getInstallableReleases()
      .then((items) => {
        setReleases(items);
        setReleaseId(items[0]?.id ?? '');
      })
      .catch((err) => {
        setErrorMsg(parseApiError(err, l('FailedToLoadInstallableReleases', 'Sürümler yüklenemedi.')).message);
      })
      .finally(() => setIsLoading(false));
  }, [isOpen, l]);

  if (!isOpen || !box) return null;

  const handleClose = () => {
    if (isDownloading) return;
    setReleases([]);
    setReleaseId('');
    setErrorMsg(null);
    onClose();
  };

  const handleDownload = async () => {
    if (!releaseId) return;
    setIsDownloading(true);
    setErrorMsg(null);
    try {
      await hostBranchBoxService.downloadInstallPackage(box.id, releaseId);
      onDownloaded(
        box.status === 'Pending'
          ? l(
              'InstallPackageDownloadedWithToken',
              "Kurulum paketi indirildi. Zip'i kutuya taşıyıp açın ve INSTALL.cmd'yi çalıştırın; içindeki token 24 saat geçerlidir ve önceki paketleri geçersiz kılar."
            )
          : l('InstallPackageDownloaded', "Kurulum paketi indirildi. Zip'i kutuya taşıyıp açın ve INSTALL.cmd'yi çalıştırın.")
      );
      setIsDownloading(false);
      handleClose();
    } catch (err) {
      setErrorMsg(parseApiError(err, l('FailedToDownloadInstallPackage', 'Kurulum paketi indirilemedi.')).message);
      setIsDownloading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/70 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in duration-150">
      <div
        data-testid="install-package-modal"
        className="relative w-full max-w-md rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 shadow-2xl space-y-4 animate-in zoom-in-95 duration-200"
      >
        <div className="flex items-start justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-amber-500/10 text-amber-600 border border-amber-500/20 flex items-center justify-center">
              <Package size={18} />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                {l('DownloadInstallPackage', 'Kurulum Paketini İndir')}
              </h3>
              <p className="text-xs text-slate-500 font-medium">{box.name}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleClose}
            disabled={isDownloading}
            className="text-slate-400 hover:text-slate-600 p-1 rounded-lg"
          >
            <X size={16} />
          </button>
        </div>

        {errorMsg && (
          <div className="p-2.5 rounded-lg bg-rose-50 text-rose-700 text-xs border border-rose-200">{errorMsg}</div>
        )}

        {isLoading ? (
          <div className="flex items-center gap-2 text-xs text-slate-500">
            <Loader2 size={14} className="animate-spin" />
            {l('Loading', 'Yükleniyor...')}
          </div>
        ) : releases.length === 0 ? (
          <p data-testid="install-package-empty" className="text-xs text-slate-600 dark:text-slate-300">
            {l(
              'InstallPackageNoRelease',
              'Kurulum paketi olan bir sürüm yok. Önce Sürümler ekranında "Yeni Sürüm Yükle" ile genel kurulum paketini (BranchBox-Installer-<sürüm>.zip) yükleyin.'
            )}
          </p>
        ) : (
          <div className="space-y-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                {l('SelectRelease', 'Sürüm Seçin')}
              </label>
              <select
                value={releaseId}
                onChange={(e) => setReleaseId(e.target.value)}
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-teal-500/20 focus:border-teal-500"
              >
                {releases.map((r) => (
                  <option key={r.id} value={r.id}>
                    v{r.version}
                  </option>
                ))}
              </select>
            </div>
            <button
              type="button"
              data-testid="install-package-download"
              onClick={() => void handleDownload()}
              disabled={isDownloading || !releaseId}
              className="w-full flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-xl bg-amber-600 hover:bg-amber-700 text-white disabled:opacity-60 transition-colors cursor-pointer"
            >
              {isDownloading ? <Loader2 size={14} className="animate-spin" /> : <Download size={14} />}
              <span>{l('DownloadInstallPackage', 'Kurulum Paketini İndir')}</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
