import React, { useState } from 'react';
import { Delete, Check, X } from 'lucide-react';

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
  const [valueStr, setValueStr] = useState<string>(initialValue ? initialValue.toString() : '');

  if (!isOpen) return null;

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
    <div className="modal-overlay" onClick={onClose}>
      <div
        className="modal-content"
        onClick={e => e.stopPropagation()}
        style={{ maxWidth: '360px', padding: '1.5rem' }}
      >
        <div className="modal-header" style={{ marginBottom: '1rem' }}>
          <h3 className="modal-title" style={{ fontSize: '1.1rem' }}>{title}</h3>
          <button className="modal-close" onClick={onClose}>
            <X size={20} />
          </button>
        </div>

        {/* Numpad Display */}
        <div className="numpad-display">
          {valueStr || '0'}
        </div>

        {/* Numpad Keyboard */}
        <div className="numpad-grid">
          {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map(key => (
            <button
              key={key}
              type="button"
              className="numpad-key"
              onClick={() => handleKeyPress(key)}
            >
              {key}
            </button>
          ))}

          <button
            type="button"
            className="numpad-key action-key"
            onClick={handleClear}
          >
            C
          </button>

          <button
            type="button"
            className="numpad-key"
            onClick={() => handleKeyPress('0')}
          >
            0
          </button>

          <button
            type="button"
            className="numpad-key action-key"
            onClick={handleBackspace}
          >
            <Delete size={22} />
          </button>

          {allowDecimal && (
            <button
              type="button"
              className="numpad-key action-key"
              onClick={() => handleKeyPress('.')}
            >
              .
            </button>
          )}

          <button
            type="button"
            className={`numpad-key submit-key ${!allowDecimal ? 'grid-span-2' : ''}`}
            onClick={handleConfirm}
            style={{
              gridColumn: allowDecimal ? '1 / span 3' : '1 / span 3',
              marginTop: '0.25rem',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '0.5rem'
            }}
          >
            <Check size={24} />
            <span>Onayla</span>
          </button>
        </div>
      </div>
    </div>
  );
};

export default TouchNumpad;
