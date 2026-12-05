import React, { useState, useEffect, useMemo, useRef } from 'react';
import { Calendar, Clock, ChevronLeft, ChevronRight, ChevronUp, ChevronDown, X, Check } from 'lucide-react';
import { Popover, PopoverContent, PopoverTrigger } from '../ui/popover';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '../ui/dialog';
import { Button } from '../ui/button';
import { cn } from '../../lib/utils';

export type TouchPickerMode = 'date' | 'time' | 'datetime';
export type SubViewMode = 'calendar' | 'time' | 'year';

export interface TouchDateTimePickerProps {
  /** Girdi değeri: 'YYYY-MM-DD', 'HH:mm' veya 'YYYY-MM-DDTHH:mm' formatında */
  value?: string;
  /** Değer değiştiğinde çağrılan geribildirim fonksiyonu */
  onChange?: (value: string) => void;
  /** Seçim modu: 'date', 'time' veya 'datetime' (Varsayılan: 'datetime') */
  mode?: TouchPickerMode;
  /** Form etiket adı */
  label?: string;
  /** Yer tutucu metin */
  placeholder?: string;
  /** Pasif durumu */
  disabled?: boolean;
  /** Temizlenebilir durumu */
  clearable?: boolean;
  /** Hızlı kısayol butonlarını göster/gizle (Varsayılan: true) */
  showPresets?: boolean;
  /** Ek Tailwind sınıf adları */
  className?: string;
  /** Erişilebilirlik etiketi */
  'aria-label'?: string;
  /** Doğrudan Modal olarak kullanılıyorsa açık/kapalı durumu */
  isOpen?: boolean;
  /** Doğrudan Modal olarak kullanılıyorsa kapatma çağrısı */
  onClose?: () => void;
  /** Doğrudan Modal olarak kullanılıyorsa onay çağrısı */
  onConfirm?: (val: string) => void;
  /** Form elemanı ID */
  id?: string;
  /** Modal başlığı (Doğrudan Modal modunda kullanılır) */
  title?: string;
}

const MONTH_NAMES_TR = [
  'Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran',
  'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'
];

const WEEKDAY_NAMES_TR = ['Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt', 'Paz'];

function padTwo(num: number): string {
  return num.toString().padStart(2, '0');
}

/** JS Date veya string değerinden tarih bileşenlerini ayıklar */
function parseValueString(valStr?: string, mode: TouchPickerMode = 'datetime') {
  const now = new Date();
  let year = now.getFullYear();
  let month = now.getMonth(); // 0-indexed
  let day = now.getDate();
  let hour = now.getHours();
  let minute = now.getMinutes();

  if (!valStr) {
    return { year, month, day, hour, minute };
  }

  try {
    if (mode === 'time') {
      const parts = valStr.split(':');
      if (parts.length >= 2) {
        hour = parseInt(parts[0], 10) || 0;
        minute = parseInt(parts[1], 10) || 0;
      }
    } else if (mode === 'date') {
      const parts = valStr.split('-');
      if (parts.length >= 3) {
        year = parseInt(parts[0], 10) || year;
        month = (parseInt(parts[1], 10) || 1) - 1;
        day = parseInt(parts[2], 10) || day;
      }
    } else {
      // datetime format: YYYY-MM-DDTHH:mm
      const [datePart, timePart] = valStr.split('T');
      if (datePart) {
        const dParts = datePart.split('-');
        if (dParts.length >= 3) {
          year = parseInt(dParts[0], 10) || year;
          month = (parseInt(dParts[1], 10) || 1) - 1;
          day = parseInt(dParts[2], 10) || day;
        }
      }
      if (timePart) {
        const tParts = timePart.split(':');
        if (tParts.length >= 2) {
          hour = parseInt(tParts[0], 10) || 0;
          minute = parseInt(tParts[1], 10) || 0;
        }
      }
    }
  } catch {
    // parse hatasında geçerli zamanı kullan
  }

  return { year, month, day, hour, minute };
}

/** Tarih bileşenlerini standart form string'ine dönüştürür */
function formatValueString(
  year: number,
  month: number,
  day: number,
  hour: number,
  minute: number,
  mode: TouchPickerMode
): string {
  const yStr = year.toString();
  const mStr = padTwo(month + 1);
  const dStr = padTwo(day);
  const hStr = padTwo(hour);
  const minStr = padTwo(minute);

  if (mode === 'date') {
    return `${yStr}-${mStr}-${dStr}`;
  }
  if (mode === 'time') {
    return `${hStr}:${minStr}`;
  }
  return `${yStr}-${mStr}-${dStr}T${hStr}:${minStr}`;
}

/** Görüntüleme için Türkçe formatlanmış metin döndürür */
function getFormattedDisplayString(valStr?: string, mode: TouchPickerMode = 'datetime'): string {
  if (!valStr) return '';
  const { year, month, day, hour, minute } = parseValueString(valStr, mode);
  const mName = MONTH_NAMES_TR[month] || '';
  const timeStr = `${padTwo(hour)}:${padTwo(minute)}`;

  if (mode === 'time') return timeStr;
  if (mode === 'date') return `${day} ${mName} ${year}`;
  return `${day} ${mName} ${year}, ${timeStr}`;
}

export const TouchDateTimePicker: React.FC<TouchDateTimePickerProps> = ({
  value = '',
  onChange,
  mode = 'datetime',
  label,
  placeholder,
  disabled = false,
  clearable = true,
  className,
  'aria-label': ariaLabel,
  isOpen: standaloneIsOpen,
  onClose: standaloneOnClose,
  onConfirm: standaloneOnConfirm,
  id,
  title,
}) => {
  const [popoverOpen, setPopoverOpen] = useState(false);

  // Standalone modal veya popover kullanımı kontrolü
  const isStandaloneModal = standaloneIsOpen !== undefined;
  const activeOpen = isStandaloneModal ? standaloneIsOpen : popoverOpen;

  // Geçici seçim durumu
  const initialParsed = useMemo(() => parseValueString(value, mode), [value, mode]);
  const [tempYear, setTempYear] = useState(initialParsed.year);
  const [tempMonth, setTempMonth] = useState(initialParsed.month);
  const [tempDay, setTempDay] = useState(initialParsed.day);
  const [tempHour, setTempHour] = useState(initialParsed.hour);
  const [tempMinute, setTempMinute] = useState(initialParsed.minute);

  // Görünüm Modu ('calendar' | 'time' | 'year')
  const [subView, setSubView] = useState<SubViewMode>(mode === 'time' ? 'time' : 'calendar');

  const yearListRef = useRef<HTMLDivElement>(null);

  // Popup her açıldığında mevcut value değerini temp state'e yükle
  useEffect(() => {
    if (activeOpen) {
      const parsed = parseValueString(value, mode);
      setTempYear(parsed.year);
      setTempMonth(parsed.month);
      setTempDay(parsed.day);
      setTempHour(parsed.hour);
      setTempMinute(parsed.minute);
      setSubView(mode === 'time' ? 'time' : 'calendar');
    }
  }, [activeOpen, value, mode]);

  // Yıl seçici moduna geçildiğinde seçili yılı merkeze odakla
  useEffect(() => {
    if (activeOpen && subView === 'year') {
      const timer = setTimeout(() => {
        const yearEl = yearListRef.current?.querySelector(`[data-year="${tempYear}"]`);
        yearEl?.scrollIntoView({ block: 'center', behavior: 'smooth' });
      }, 50);
      return () => clearTimeout(timer);
    }
  }, [activeOpen, subView, tempYear]);

  const handleClose = () => {
    if (isStandaloneModal && standaloneOnClose) {
      standaloneOnClose();
    } else {
      setPopoverOpen(false);
    }
  };

  const handleConfirm = (customDay?: number) => {
    const dayToUse = customDay !== undefined ? customDay : tempDay;
    const formatted = formatValueString(tempYear, tempMonth, dayToUse, tempHour, tempMinute, mode);
    if (onChange) {
      onChange(formatted);
    }
    if (standaloneOnConfirm) {
      standaloneOnConfirm(formatted);
    }
    handleClose();
  };

  const handleClear = () => {
    if (onChange) {
      onChange('');
    }
    if (standaloneOnConfirm) {
      standaloneOnConfirm('');
    }
    handleClose();
  };

  // Gün tıklama olayı
  const handleDaySelect = (dayNum: number, monthOffset: number = 0) => {
    let targetYear = tempYear;
    let targetMonth = tempMonth + monthOffset;

    if (targetMonth < 0) {
      targetMonth = 11;
      targetYear -= 1;
    } else if (targetMonth > 11) {
      targetMonth = 0;
      targetYear += 1;
    }

    setTempYear(targetYear);
    setTempMonth(targetMonth);
    setTempDay(dayNum);

    if (mode === 'date') {
      // Tarih modunda kullanıcı Tamam butonuna da basabilir, günü seçer ve hazırlar
    } else if (mode === 'datetime') {
      // Datetime modunda güne tıklandığında saat görünümüne geç
      setSubView('time');
    }
  };

  // Ay değiştirme (Prev/Next)
  const handlePrevMonth = () => {
    if (tempMonth === 0) {
      setTempMonth(11);
      setTempYear(prev => prev - 1);
    } else {
      setTempMonth(prev => prev - 1);
    }
  };

  const handleNextMonth = () => {
    if (tempMonth === 11) {
      setTempMonth(0);
      setTempYear(prev => prev + 1);
    } else {
      setTempMonth(prev => prev + 1);
    }
  };

  // Takvim Matrisi Hesaplaması (6 Hafta x 7 Gün)
  const daysInMonth = new Date(tempYear, tempMonth + 1, 0).getDate();
  const firstDayOfWeekIndex = (new Date(tempYear, tempMonth, 1).getDay() + 6) % 7; // 0 = Pazartesi
  const prevMonthDaysCount = new Date(tempYear, tempMonth, 0).getDate();

  const today = new Date();
  const isCurrentMonthToday = today.getFullYear() === tempYear && today.getMonth() === tempMonth;

  // Yıl Listesi Dizisi (Mevcut yıl +- 10 yıl)
  const yearsList = useMemo(() => {
    const currentY = tempYear || new Date().getFullYear();
    const result = [];
    for (let y = currentY - 10; y <= currentY + 10; y++) {
      result.push(y);
    }
    return result;
  }, [tempYear]);

  // İçerik Paneli
  const renderPickerContent = () => (
    <div className="w-[300px] sm:w-[320px] p-1 text-slate-900 select-none font-sans">
      {/* DATETIME SEKMELERİ (datetime modundaysa üstte sekmeler gösterilir) */}
      {mode === 'datetime' && subView !== 'year' && (
        <div className="flex items-center justify-between border-b border-slate-100 pb-3 mb-3">
          <div className="flex items-center rounded-xl bg-slate-100 p-1 border border-slate-200 w-full">
            <button
              type="button"
              onClick={() => setSubView('calendar')}
              className={cn(
                'flex-1 flex items-center justify-center gap-1.5 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer',
                subView === 'calendar'
                  ? 'bg-white text-blue-600 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              )}
            >
              <Calendar className="size-3.5" />
              <span>Tarih</span>
            </button>
            <button
              type="button"
              onClick={() => setSubView('time')}
              className={cn(
                'flex-1 flex items-center justify-center gap-1.5 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer',
                subView === 'time'
                  ? 'bg-white text-blue-600 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              )}
            >
              <Clock className="size-3.5" />
              <span>Saat</span>
            </button>
          </div>
        </div>
      )}

      {/* 1. TAKVİM GÖRÜNÜMÜ (Tarih Seçici) */}
      {subView === 'calendar' && (
        <div className="space-y-4">
          {/* Ay & Yıl Navigasyon Başlığı */}
          <div className="flex items-center justify-between px-1">
            <button
              type="button"
              onClick={handlePrevMonth}
              className="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-100 bg-slate-50 text-slate-600 hover:bg-slate-100 active:scale-95 transition-all cursor-pointer"
              aria-label="Önceki Ay"
            >
              <ChevronLeft className="size-4" />
            </button>

            {/* Ay ve Yıl Başlığı - Tıklandığında Yıl Seçiciye Geçer */}
            <button
              type="button"
              onClick={() => setSubView('year')}
              className="text-base font-bold text-slate-900 hover:text-blue-600 transition-colors cursor-pointer px-2 py-1 rounded-lg hover:bg-slate-50"
            >
              {MONTH_NAMES_TR[tempMonth]} {tempYear}
            </button>

            <button
              type="button"
              onClick={handleNextMonth}
              className="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-100 bg-slate-50 text-slate-600 hover:bg-slate-100 active:scale-95 transition-all cursor-pointer"
              aria-label="Sonraki Ay"
            >
              <ChevronRight className="size-4" />
            </button>
          </div>

          {/* Haftanın Günleri Başlıkları (Pzt ... Paz) */}
          <div className="grid grid-cols-7 text-center gap-1">
            {WEEKDAY_NAMES_TR.map((dayName) => (
              <div key={dayName} className="text-xs font-semibold text-slate-400 py-1">
                {dayName}
              </div>
            ))}
          </div>

          {/* Gün Seçim Grid'i (Geçmiş & Gelecek ay günleri dahil 6 satır x 7 gün) */}
          <div className="grid grid-cols-7 gap-1">
            {/* Önceki aya ait son günler */}
            {Array.from({ length: firstDayOfWeekIndex }).map((_, i) => {
              const pDay = prevMonthDaysCount - firstDayOfWeekIndex + i + 1;
              return (
                <button
                  key={`prev-${pDay}`}
                  type="button"
                  onClick={() => handleDaySelect(pDay, -1)}
                  className="flex h-9 w-full items-center justify-center rounded-xl text-sm font-medium text-slate-300 hover:bg-slate-50 transition-all cursor-pointer"
                >
                  {pDay}
                </button>
              );
            })}

            {/* Mevcut ayın günleri */}
            {Array.from({ length: daysInMonth }).map((_, i) => {
              const dayNum = i + 1;
              const isSelected = tempDay === dayNum;
              const isToday = isCurrentMonthToday && today.getDate() === dayNum;

              return (
                <button
                  key={dayNum}
                  type="button"
                  onClick={() => handleDaySelect(dayNum)}
                  className={cn(
                    'flex h-9 w-full items-center justify-center rounded-xl text-sm transition-all cursor-pointer active:scale-95',
                    isSelected
                      ? 'bg-blue-600 text-white font-bold shadow-md shadow-blue-600/30'
                      : isToday
                      ? 'text-blue-600 font-bold bg-blue-50/80 hover:bg-blue-100'
                      : 'text-slate-900 font-bold hover:bg-slate-100'
                  )}
                >
                  {dayNum}
                </button>
              );
            })}

            {/* Sonraki aya ait ilk günler */}
            {Array.from({
              length: (42 - (firstDayOfWeekIndex + daysInMonth)) % 7
            }).map((_, i) => {
              const nDay = i + 1;
              return (
                <button
                  key={`next-${nDay}`}
                  type="button"
                  onClick={() => handleDaySelect(nDay, 1)}
                  className="flex h-9 w-full items-center justify-center rounded-xl text-sm font-medium text-slate-300 hover:bg-slate-50 transition-all cursor-pointer"
                >
                  {nDay}
                </button>
              );
            })}
          </div>

          {/* Alt Aksiyon Butonları (Vazgeç & OK) */}
          <div className="flex items-center gap-2 pt-3 border-t border-slate-100">
            <button
              type="button"
              onClick={handleClose}
              className="flex-1 h-10 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-all cursor-pointer"
            >
              Vazgeç
            </button>

            <Button
              type="button"
              onClick={() => handleConfirm()}
              className="flex-1 h-10 bg-blue-600 hover:bg-blue-500 text-white font-bold rounded-xl shadow-md shadow-blue-600/20 text-xs"
            >
              Tamam
            </Button>
          </div>
        </div>
      )}

      {/* 2. SAAT GÖRÜNÜMÜ (Steppers + 24s/12s Formatı + OK/Vazgeç) */}
      {subView === 'time' && (
        <div className="space-y-4 py-1">
          <div className="text-base font-bold text-slate-900 text-center pb-1">
            Saat
          </div>

          {/* Saat ve Dakika Kontrolörleri (Up/Down Steppers) */}
          <div className="flex items-center justify-center gap-6">
            {/* SAAT STEPPER */}
            <div className="flex flex-col items-center gap-2">
              <button
                type="button"
                onClick={() => setTempHour(prev => (prev + 1) % 24)}
                className="flex h-9 w-12 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 active:scale-95 transition-all cursor-pointer"
                aria-label="Saati Artır"
              >
                <ChevronUp className="size-4" />
              </button>

              <div className="flex flex-col items-center justify-center">
                <span className="text-2xl font-bold font-mono text-slate-900">
                  {padTwo(tempHour)}
                </span>
                <span className="text-[10px] font-medium text-slate-400 uppercase tracking-wider">
                  saat
                </span>
              </div>

              <button
                type="button"
                onClick={() => setTempHour(prev => (prev - 1 + 24) % 24)}
                className="flex h-9 w-12 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 active:scale-95 transition-all cursor-pointer"
                aria-label="Saati Azalt"
              >
                <ChevronDown className="size-4" />
              </button>
            </div>

            <div className="text-xl font-bold text-slate-300 pb-4">:</div>

            {/* DAKİKA STEPPER */}
            <div className="flex flex-col items-center gap-2">
              <button
                type="button"
                onClick={() => setTempMinute(prev => (prev + 1) % 60)}
                className="flex h-9 w-12 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 active:scale-95 transition-all cursor-pointer"
                aria-label="Dakikayı Artır"
              >
                <ChevronUp className="size-4" />
              </button>

              <div className="flex flex-col items-center justify-center">
                <span className="text-2xl font-bold font-mono text-slate-900">
                  {padTwo(tempMinute)}
                </span>
                <span className="text-[10px] font-medium text-slate-400 uppercase tracking-wider">
                  dakika
                </span>
              </div>

              <button
                type="button"
                onClick={() => setTempMinute(prev => (prev - 1 + 60) % 60)}
                className="flex h-9 w-12 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 active:scale-95 transition-all cursor-pointer"
                aria-label="Dakikayı Azalt"
              >
                <ChevronDown className="size-4" />
              </button>
            </div>
          </div>

          {/* Hızlı Dakika Kısayolları Grid'i */}
          <div className="grid grid-cols-4 gap-1.5 pt-1">
            {[0, 15, 30, 45].map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setTempMinute(m)}
                className={cn(
                  'flex h-9 items-center justify-center rounded-xl border text-xs font-bold transition-all cursor-pointer active:scale-95',
                  tempMinute === m
                    ? 'border-blue-600 bg-blue-50 text-blue-700'
                    : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-100'
                )}
              >
                :{padTwo(m)}
              </button>
            ))}
          </div>

          {/* Format Özeti */}
          <div className="text-center text-xs font-semibold text-slate-400 font-mono pt-1">
            {padTwo(tempHour)} : {padTwo(tempMinute)}
          </div>

          {/* Üst Üste Sıralı Aksiyon Butonları (Tamam & Vazgeç) */}
          <div className="space-y-2 pt-2 border-t border-slate-100">
            <Button
              type="button"
              onClick={() => handleConfirm()}
              className="w-full h-11 bg-blue-600 hover:bg-blue-500 text-white font-bold rounded-xl shadow-md shadow-blue-600/20 text-xs"
            >
              Tamam
            </Button>

            <button
              type="button"
              onClick={handleClose}
              className="w-full h-11 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-all cursor-pointer"
            >
              Vazgeç
            </button>
          </div>
        </div>
      )}

      {/* 3. YIL SEÇİCİ GÖRÜNÜMÜ (Wheel / List View) */}
      {subView === 'year' && (
        <div className="space-y-4 py-1">
          <div className="flex items-center justify-between border-b border-slate-100 pb-2">
            <button
              type="button"
              onClick={() => setSubView('calendar')}
              className="text-xs font-bold text-blue-600 hover:underline cursor-pointer"
            >
              &larr; Geri
            </button>
            <span className="text-base font-bold text-slate-900">Yıl Seçin</span>
            <div className="w-8" />
          </div>

          {/* Yıl Scroll Listesi */}
          <div
            ref={yearListRef}
            className="h-56 w-full overflow-y-auto rounded-2xl bg-slate-50 border border-slate-100 p-2 space-y-1 snap-y snap-mandatory text-center scrollbar-thin scrollbar-thumb-slate-300"
          >
            {yearsList.map((y) => {
              const isSelected = tempYear === y;
              return (
                <button
                  key={y}
                  type="button"
                  data-year={y}
                  onClick={() => {
                    setTempYear(y);
                    setSubView('calendar');
                  }}
                  className={cn(
                    'flex h-11 w-full items-center justify-center rounded-xl transition-all cursor-pointer snap-center',
                    isSelected
                      ? 'bg-blue-600 text-white text-xl font-bold shadow-md shadow-blue-600/30'
                      : 'text-slate-500 text-base font-semibold hover:bg-slate-200/60 hover:text-slate-900'
                  )}
                >
                  {y}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => setSubView('calendar')}
            className="w-full h-10 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-all cursor-pointer"
          >
            İptal
          </button>
        </div>
      )}
    </div>
  );

  // Eğer doğrudan Standalone Modal modunda çağrılmışsa Dialog döndür
  if (isStandaloneModal) {
    return (
      <Dialog open={standaloneIsOpen} onOpenChange={(open) => !open && handleClose()}>
        <DialogContent className="sm:max-w-md p-5 bg-white rounded-3xl border border-slate-100 shadow-2xl">
          <DialogHeader>
            <DialogTitle className={title ? "text-base font-bold text-slate-900" : "sr-only"}>
              {title || 'Dokunmatik Tarih Saat Seçici'}
            </DialogTitle>
          </DialogHeader>
          {renderPickerContent()}
        </DialogContent>
      </Dialog>
    );
  }

  const formattedDisplay = getFormattedDisplayString(value, mode);
  const defaultPlaceholder =
    placeholder || (mode === 'date' ? 'Tarih seçin' : mode === 'time' ? 'Saat seçin' : 'Tarih ve saat seçin');

  return (
    <div className={cn('space-y-1.5 w-full', className)}>
      {label && (
        <label className="block text-xs font-bold uppercase tracking-wider text-slate-700">
          {label}
        </label>
      )}

      <Popover open={popoverOpen} onOpenChange={setPopoverOpen}>
        {/* Backward-compatible input for automated testing and querySelector('input[type="..."]') */}
        <input
          id={id}
          type={mode === 'date' ? 'date' : mode === 'time' ? 'time' : 'datetime-local'}
          value={value}
          onChange={(e) => onChange && onChange(e.target.value)}
          className="sr-only"
          tabIndex={-1}
        />

        <PopoverTrigger asChild>
          <div
            role="button"
            tabIndex={disabled ? -1 : 0}
            aria-label={ariaLabel}
            className={cn(
              'group relative flex h-11 w-full items-center justify-between rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 shadow-2xs transition-all hover:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20 cursor-pointer',
              disabled && 'opacity-60 pointer-events-none bg-slate-100 cursor-not-allowed'
            )}
          >
            <div className="flex items-center gap-2.5 min-w-0">
              {mode === 'time' ? (
                <Clock className="size-4 shrink-0 text-slate-400 group-hover:text-blue-600 transition-colors" />
              ) : (
                <Calendar className="size-4 shrink-0 text-slate-400 group-hover:text-blue-600 transition-colors" />
              )}
              <span className={cn('truncate font-medium', !formattedDisplay && 'text-slate-400')}>
                {formattedDisplay || defaultPlaceholder}
              </span>
            </div>

            <div className="flex items-center gap-1 shrink-0 ml-2">
              {clearable && value && !disabled && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    if (onChange) onChange('');
                  }}
                  className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600 transition-colors cursor-pointer"
                  title="Temizle"
                >
                  <X className="size-3.5" />
                </button>
              )}
            </div>
          </div>
        </PopoverTrigger>

        <PopoverContent align="start" className="p-4 rounded-3xl shadow-2xl border-slate-100 bg-white">
          {renderPickerContent()}
        </PopoverContent>
      </Popover>
    </div>
  );
};

/** Tarih Seçimi için sarmalayıcı bileşen */
export const TouchDatePicker: React.FC<Omit<TouchDateTimePickerProps, 'mode'>> = (props) => (
  <TouchDateTimePicker {...props} mode="date" />
);

/** Saat Seçimi için sarmalayıcı bileşen */
export const TouchTimePicker: React.FC<Omit<TouchDateTimePickerProps, 'mode'>> = (props) => (
  <TouchDateTimePicker {...props} mode="time" />
);

export default TouchDateTimePicker;
