import React, { useState, useRef } from 'react';
import {
  UploadCloud,
  FileArchive,
  ShieldCheck,
  AlertTriangle,
  X,
  Loader2,
  CheckCircle2,
} from 'lucide-react';
import { useLocalization } from '../../../../context/AbpContext';
import {
  branchBoxRolloutService,
  BranchBoxRolloutConsts,
  type BranchBoxReleaseDto,
} from '../../../../api/services/devices/branchBoxRolloutService';
import { parseApiError } from '../../../../utils/apiErrorHandler';

interface UploadReleaseModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: (release: BranchBoxReleaseDto) => void;
}

export const UploadReleaseModal: React.FC<UploadReleaseModalProps> = ({
  isOpen,
  onClose,
  onSuccess,
}) => {
  const { l } = useLocalization();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [isSecurityRequired, setIsSecurityRequired] = useState(false);
  const [notes, setNotes] = useState('');
  const [isDragging, setIsDragging] = useState(false);

  const [uploadProgress, setUploadProgress] = useState<number | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleFileSelect = (file: File) => {
    setErrorMsg(null);
    if (!file.name.toLowerCase().endsWith('.zip')) {
      setErrorMsg(l('InvalidFileTypeZip', 'Yalnızca ZIP uzantılı BranchBox paketleri yüklenebilir.'));
      return;
    }
    if (file.size > BranchBoxRolloutConsts.MaxPackageBytes) {
      setErrorMsg(
        l(
          'PackageTooLargeLocal',
          'Paket boyutu izin verilen 512 MiB sınırını aşıyor ({size} MB).',
          undefined,
          { size: (file.size / (1024 * 1024)).toFixed(1) }
        )
      );
      return;
    }
    setSelectedFile(file);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      handleFileSelect(e.dataTransfer.files[0]);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedFile) {
      setErrorMsg(l('PleaseSelectFile', 'Lütfen bir ZIP paketi seçin.'));
      return;
    }

    setIsSubmitting(true);
    setErrorMsg(null);
    setUploadProgress(0);

    try {
      const release = await branchBoxRolloutService.uploadRelease(
        {
          package: selectedFile,
          isSecurityRequired,
          notes: notes.trim() || undefined,
        },
        (progress) => {
          setUploadProgress(progress);
        }
      );
      onSuccess(release);
      handleClose();
    } catch (err) {
      const parsed = parseApiError(err, l('FailedToUploadRelease', 'Paket yüklenemedi.'));
      setErrorMsg(parsed.message);
    } finally {
      setIsSubmitting(false);
      setUploadProgress(null);
    }
  };

  const handleClose = () => {
    if (isSubmitting) return;
    setSelectedFile(null);
    setIsSecurityRequired(false);
    setNotes('');
    setErrorMsg(null);
    setUploadProgress(null);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/70 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in duration-150">
      <div className="relative w-full max-w-lg rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 shadow-2xl space-y-5 animate-in zoom-in-95 duration-200">
        {/* Başlık */}
        <div className="flex items-start justify-between border-b border-slate-100 dark:border-slate-800 pb-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-teal-500/10 border border-teal-500/20 text-teal-600 dark:text-teal-400 flex items-center justify-center">
              <UploadCloud size={22} />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                {l('UploadRelease', 'Yeni Sürüm Yükle')}
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {l(
                  'UploadReleaseSubtitle',
                  'Genel kurulum paketini (BranchBox-Installer-<sürüm>.zip) yükleyin; sürüm hem güncellemeye hem kutu kurulumuna açılır (Maks. 512 MiB)'
                )}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleClose}
            disabled={isSubmitting}
            className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            <X size={18} />
          </button>
        </div>

        {errorMsg && (
          <div className="flex items-start gap-2.5 p-3.5 rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900/40 text-rose-700 dark:text-rose-300 text-xs">
            <AlertTriangle size={16} className="shrink-0 mt-0.5 text-rose-500" />
            <span>{errorMsg}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Sürükle Bırak Alanı */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
              {l('PackageFile', 'Paket Dosyası (ZIP)')} *
            </label>
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setIsDragging(true);
              }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={handleDrop}
              onClick={() => fileInputRef.current?.click()}
              className={`border-2 border-dashed rounded-xl p-5 text-center cursor-pointer transition-colors ${
                isDragging
                  ? 'border-teal-500 bg-teal-50/50 dark:bg-teal-950/20'
                  : selectedFile
                  ? 'border-emerald-400 bg-emerald-50/30 dark:bg-emerald-950/20'
                  : 'border-slate-300 dark:border-slate-700 hover:border-slate-400 bg-slate-50/50 dark:bg-slate-800/30'
              }`}
            >
              <input
                ref={fileInputRef}
                type="file"
                accept=".zip"
                className="hidden"
                onChange={(e) => {
                  if (e.target.files && e.target.files.length > 0) {
                    handleFileSelect(e.target.files[0]);
                  }
                }}
              />
              {selectedFile ? (
                <div className="flex items-center justify-center gap-3">
                  <FileArchive className="text-emerald-500" size={28} />
                  <div className="text-left">
                    <div className="font-semibold text-xs text-slate-900 dark:text-white">
                      {selectedFile.name}
                    </div>
                    <div className="text-[11px] text-slate-500">
                      {(selectedFile.size / (1024 * 1024)).toFixed(2)} MB
                    </div>
                  </div>
                </div>
              ) : (
                <div className="space-y-1">
                  <UploadCloud className="mx-auto text-slate-400" size={28} />
                  <div className="text-xs text-slate-700 dark:text-slate-300 font-medium">
                    {l('DragAndDropPrompt', 'ZIP paketini buraya sürükleyin veya dosya seçin')}
                  </div>
                  <div className="text-[11px] text-slate-400">
                    {l('ZipLimitNote', 'Maksimum 512 MiB. Sürüm bilgisi imzalı manifestten okunur.')}
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* İlerleme Çubuğu */}
          {uploadProgress !== null && (
            <div className="space-y-1">
              <div className="flex justify-between text-[11px] text-slate-600 dark:text-slate-400 font-medium">
                <span>{l('Uploading', 'Yükleniyor...')}</span>
                <span>{uploadProgress}%</span>
              </div>
              <div className="w-full bg-slate-100 dark:bg-slate-800 rounded-full h-2 overflow-hidden">
                <div
                  className="bg-teal-600 h-2 rounded-full transition-all duration-200"
                  style={{ width: `${uploadProgress}%` }}
                />
              </div>
            </div>
          )}

          {/* Güvenlik Zorunluluğu Checkbox */}
          <div className="p-3 rounded-xl bg-amber-50/60 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-900/40 space-y-1">
            <label className="flex items-start gap-2.5 cursor-pointer">
              <input
                type="checkbox"
                checked={isSecurityRequired}
                onChange={(e) => setIsSecurityRequired(e.target.checked)}
                className="mt-0.5 rounded border-slate-300 text-amber-600 focus:ring-amber-500"
              />
              <div>
                <span className="text-xs font-semibold text-amber-900 dark:text-amber-300 flex items-center gap-1.5">
                  <ShieldCheck size={14} className="text-amber-600" />
                  {l('SecurityRequired', 'Güvenlik Zorunlu')}
                </span>
                <p className="text-[11px] text-amber-800 dark:text-amber-400/90 mt-0.5">
                  {l(
                    'SecurityRequiredUploadHint',
                    'İşaretlenirse bu sürüm filonun asgari güvenli sürümü olur; altındaki kutular bakım penceresini beklemeden otomatik hedef alır.'
                  )}
                </p>
              </div>
            </label>
          </div>

          {/* Sürüm Notları */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
              {l('Notes', 'Notlar')}
            </label>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder={l('ReleaseNotesPlaceholder', 'Örn: Güvenlik yaması ve performans optimizasyonu...')}
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-teal-500/20 focus:border-teal-500"
            />
          </div>

          {/* Butonlar */}
          <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-slate-100 dark:border-slate-800">
            <button
              type="button"
              onClick={handleClose}
              disabled={isSubmitting}
              className="px-4 py-2 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl transition-colors"
            >
              {l('Cancel', 'Vazgeç')}
            </button>
            <button
              type="submit"
              disabled={isSubmitting || !selectedFile}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold shadow-xs disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
            >
              {isSubmitting ? (
                <>
                  <Loader2 size={14} className="animate-spin" />
                  <span>{l('Uploading', 'Yükleniyor...')}</span>
                </>
              ) : (
                <>
                  <CheckCircle2 size={14} />
                  <span>{l('UploadAndVerify', 'Yükle ve Doğrula')}</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default UploadReleaseModal;
