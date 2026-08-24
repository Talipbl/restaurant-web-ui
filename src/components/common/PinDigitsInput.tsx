import React, { useState } from 'react';
import { Delete } from 'lucide-react';
import { cn } from '../../lib/utils';

interface PinDigitsInputProps {
  id: string;
  value: string;
  onChange: (value: string) => void;
  autoFocus?: boolean;
  className?: string;
  /** Dokunmatik cihazlarda ve formlarda tuş takımı gösterme kontrolü */
  showKeypad?: boolean;
}

const KEYPAD_DIGITS = ['1', '2', '3', '4', '5', '6', '7', '8', '9'];

/**
 * 4 haneli PIN girişi bileşeni.
 * Hem fiziksel klavyeyi (input) hem de dokunmatik numerik tuş takımını destekler.
 */
export const PinDigitsInput: React.FC<PinDigitsInputProps> = ({
  id,
  value,
  onChange,
  autoFocus,
  className,
  showKeypad = true,
}) => {
  const [isFocused, setIsFocused] = useState(!!autoFocus);

  const appendDigit = (digit: string) => {
    if (value.length >= 4) return;
    onChange(value + digit);
  };

  const backspace = () => onChange(value.slice(0, -1));
  const preventBlur = (e: React.MouseEvent | React.TouchEvent) => e.preventDefault();

  return (
    <div className="w-full space-y-3">
      {/* Input Kutusu */}
      <input
        id={id}
        type="password"
        inputMode="numeric"
        autoComplete="off"
        maxLength={4}
        autoFocus={autoFocus}
        onFocus={() => setIsFocused(true)}
        onBlur={() => setIsFocused(false)}
        className={cn(
          'w-full h-12 px-4 rounded-xl border border-slate-300 bg-white text-center text-xl font-mono font-bold tracking-[0.5em] text-slate-900 shadow-2xs focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 transition-all',
          className
        )}
        value={value}
        onChange={(event) =>
          onChange(event.target.value.replace(/[^0-9]/g, '').slice(0, 4))
        }
      />

      {/* Dokunmatik Tuş Takımı */}
      {showKeypad && isFocused && (
        <div className="grid grid-cols-3 gap-2 p-2 bg-slate-50 rounded-2xl border border-slate-200 animate-in fade-in-50 zoom-in-95 duration-150">
          {KEYPAD_DIGITS.map((digit) => (
            <button
              key={digit}
              type="button"
              onMouseDown={preventBlur}
              onTouchStart={preventBlur}
              onClick={() => appendDigit(digit)}
              className="h-11 rounded-xl bg-white hover:bg-slate-100 active:scale-95 border border-slate-200 text-slate-900 font-bold text-base shadow-2xs transition-all flex items-center justify-center cursor-pointer select-none"
            >
              {digit}
            </button>
          ))}
          <div />
          <button
            type="button"
            onMouseDown={preventBlur}
            onTouchStart={preventBlur}
            onClick={() => appendDigit('0')}
            className="h-11 rounded-xl bg-white hover:bg-slate-100 active:scale-95 border border-slate-200 text-slate-900 font-bold text-base shadow-2xs transition-all flex items-center justify-center cursor-pointer select-none"
          >
            0
          </button>
          <button
            type="button"
            onMouseDown={preventBlur}
            onTouchStart={preventBlur}
            onClick={backspace}
            aria-label="Sil"
            className="h-11 rounded-xl bg-white hover:bg-slate-100 active:scale-95 border border-slate-200 text-slate-600 hover:text-slate-900 flex items-center justify-center transition-all cursor-pointer select-none shadow-2xs"
          >
            <Delete size={18} />
          </button>
        </div>
      )}
    </div>
  );
};

export default PinDigitsInput;
