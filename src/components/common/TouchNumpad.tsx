import React, { useState, useEffect } from 'react';
import { Delete, Check } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '../ui/dialog';
import { Button } from '../ui/button';

interface TouchNumpadProps {
  title?: string;
  initialValue?: number;
  isOpen: boolean;
  onClose: () => void;
  onConfirm: (val: number) => void;
  allowDecimal?: boolean;
}

export const TouchNumpad: React.FC<TouchNumpadProps> = ({
  title = 'Sayısal Değer Girin',
  initialValue = 0,
  isOpen,
  onClose,
  onConfirm,
  allowDecimal = false
}) => {
  const [valueStr, setValueStr] = useState<string>(
    initialValue !== undefined && initialValue !== null && initialValue !== 0 ? initialValue.toString() : ''
  );

  useEffect(() => {
    if (isOpen) {
      setValueStr(
        initialValue !== undefined && initialValue !== null && initialValue !== 0
          ? initialValue.toString()
          : ''
      );
    }
  }, [isOpen, initialValue]);

  const handleKeyPress = (num: string) => {
    if (num === '.' && (!allowDecimal || valueStr.includes('.'))) return;
    if (valueStr === '0' && num !== '.') {
      setValueStr(num);
    } else {
      setValueStr(prev => prev + num);
    }
  };

  const handleBackspace = () => {
    setValueStr(prev => prev.slice(0, -1));
  };

  const handleClear = () => {
    setValueStr('');
  };

  const handleConfirm = () => {
    const num = parseFloat(valueStr);
    onConfirm(isNaN(num) ? 0 : num);
    onClose();
  };

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-xs p-6 bg-zinc-900 border-zinc-800 text-zinc-100 rounded-2xl">
        <DialogHeader>
          <DialogTitle className="text-lg font-bold text-white text-center">{title}</DialogTitle>
        </DialogHeader>

        {/* Numpad Display */}
        <div className="flex h-16 w-full items-center justify-end rounded-xl border border-zinc-800 bg-zinc-950 px-4 text-3xl font-bold tracking-wider text-emerald-400 font-mono shadow-inner">
          {valueStr || '0'}
        </div>

        {/* Numpad Keyboard */}
        <div className="grid grid-cols-3 gap-2 mt-2">
          {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((key) => (
            <button
              key={key}
              type="button"
              onClick={() => handleKeyPress(key)}
              className="flex h-14 items-center justify-center rounded-xl border border-zinc-800 bg-zinc-800/60 text-xl font-bold text-white shadow transition-all hover:bg-zinc-700 active:scale-95 cursor-pointer"
            >
              {key}
            </button>
          ))}

          <button
            type="button"
            onClick={handleClear}
            className="flex h-14 items-center justify-center rounded-xl border border-zinc-800 bg-zinc-800/30 text-base font-bold text-amber-400 shadow transition-all hover:bg-zinc-800 active:scale-95 cursor-pointer"
          >
            C
          </button>

          <button
            type="button"
            onClick={() => handleKeyPress('0')}
            className="flex h-14 items-center justify-center rounded-xl border border-zinc-800 bg-zinc-800/60 text-xl font-bold text-white shadow transition-all hover:bg-zinc-700 active:scale-95 cursor-pointer"
          >
            0
          </button>

          <button
            type="button"
            onClick={handleBackspace}
            aria-label="Sil"
            className="flex h-14 items-center justify-center rounded-xl border border-zinc-800 bg-zinc-800/30 text-red-400 shadow transition-all hover:bg-zinc-800 active:scale-95 cursor-pointer"
          >
            <Delete className="size-5" />
          </button>

          {allowDecimal && (
            <button
              type="button"
              onClick={() => handleKeyPress('.')}
              className="col-span-3 flex h-12 items-center justify-center rounded-xl border border-zinc-800 bg-zinc-800/30 text-xl font-bold text-zinc-300 shadow transition-all hover:bg-zinc-800 active:scale-95 cursor-pointer"
            >
              .
            </button>
          )}

          <Button
            type="button"
            onClick={handleConfirm}
            className="col-span-3 h-14 text-base font-bold bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl shadow-lg shadow-emerald-950/40 gap-2 mt-1"
          >
            <Check className="size-6" />
            <span>Onayla</span>
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
};

export default TouchNumpad;
