import React from "react";

export interface SwitchProps {
  id?: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  disabled?: boolean;
  label?: string;
  "aria-label"?: string;
  size?: "sm" | "md" | "lg";
  className?: string;
}

export const Switch: React.FC<SwitchProps> = ({
  id,
  checked,
  onChange,
  disabled = false,
  label,
  "aria-label": ariaLabel,
  size = "md",
  className = "",
}) => {
  const isSm = size === "sm";
  const isLg = size === "lg";

  const trackSizes = isSm ? "h-5 w-9" : isLg ? "h-7 w-13" : "h-6 w-11";
  const knobSizes = isSm ? "h-4 w-4" : isLg ? "h-6 w-6" : "h-5 w-5";
  const translatePos = isSm ? "translate-x-4" : isLg ? "translate-x-6" : "translate-x-5";

  const switchElement = (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={ariaLabel || label}
      id={id}
      disabled={disabled}
      onClick={() => !disabled && onChange(!checked)}
      className={`relative inline-flex ${trackSizes} shrink-0 cursor-pointer items-center rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none focus:ring-2 focus:ring-emerald-500/20 disabled:cursor-not-allowed disabled:opacity-50 ${
        checked ? "bg-emerald-600" : "bg-slate-300"
      } ${className}`}
    >
      <span
        aria-hidden="true"
        className={`pointer-events-none inline-block ${knobSizes} transform rounded-full bg-white shadow-md ring-0 transition duration-200 ease-in-out ${
          checked ? translatePos : "translate-x-0"
        }`}
      />
    </button>
  );

  if (!label) return switchElement;

  return (
    <label
      htmlFor={id}
      className={`inline-flex items-center gap-2 cursor-pointer select-none ${
        disabled ? "cursor-not-allowed opacity-50" : ""
      }`}
    >
      {switchElement}
      <span className="text-xs font-semibold text-slate-700">{label}</span>
    </label>
  );
};

export default Switch;
