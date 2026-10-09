import React from 'react';
import { Minus, Plus } from 'lucide-react';

export interface QuantityStepperProps {
  value: number;
  onChange: (value: number) => void;
  min?: number;
  max?: number;
  step?: number;
  disabled?: boolean;
  className?: string;
  'aria-label'?: string;
}

export const QuantityStepper: React.FC<QuantityStepperProps> = ({
  value,
  onChange,
  min = 1,
  max = 999,
  step = 1,
  disabled = false,
  className = '',
  'aria-label': ariaLabel = 'Miktar',
}) => {
  const canDecrease = !disabled && value > min;
  const canIncrease = !disabled && value < max;

  const handleDecrease = () => {
    if (canDecrease) {
      const nextValue = Math.max(min, value - step);
      onChange(nextValue);
    }
  };

  const handleIncrease = () => {
    if (canIncrease) {
      const nextValue = Math.min(max, value + step);
      onChange(nextValue);
    }
  };

  return (
    <div
      className={`quantity-stepper ${className}`}
      role="group"
      aria-label={ariaLabel}
      data-testid="quantity-stepper"
    >
      {/* Azalt Butonu */}
      <button
        type="button"
        className="quantity-stepper-btn"
        onClick={handleDecrease}
        disabled={!canDecrease}
        aria-label="Miktarı Azalt"
        data-testid="quantity-stepper-decrease"
      >
        <Minus size={20} />
      </button>

      {/* Adet Göstergesi (Kalın & Sabit Genişlikli Rakam) */}
      <div
        className="quantity-stepper-value"
        role="spinbutton"
        aria-valuenow={value}
        aria-valuemin={min}
        aria-valuemax={max}
        aria-label={ariaLabel}
        data-testid="quantity-stepper-value"
      >
        {value}
      </div>

      {/* Artır Butonu */}
      <button
        type="button"
        className="quantity-stepper-btn"
        onClick={handleIncrease}
        disabled={!canIncrease}
        aria-label="Miktarı Artır"
        data-testid="quantity-stepper-increase"
      >
        <Plus size={20} />
      </button>
    </div>
  );
};

export default QuantityStepper;
