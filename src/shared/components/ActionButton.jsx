import React from "react";

const VARIANTS = {
  primary:
    "bg-blue-600 text-white hover:bg-blue-700 focus:ring-blue-500/30",
  secondary:
    "bg-slate-100 text-slate-800 hover:bg-slate-200 focus:ring-slate-400/30",
  outline:
    "border border-slate-300 bg-white text-slate-800 hover:bg-slate-50 focus:ring-slate-400/20",
};

export default function ActionButton({
  children,
  type = "button",
  variant = "primary",
  isLoading = false,
  disabled = false,
  fullWidth = true,
  onClick,
  className = "",
}) {
  const isDisabled = disabled || isLoading;
  const variantClass = VARIANTS[variant] || VARIANTS.primary;

  return (
    <button
      type={type}
      onClick={onClick}
      disabled={isDisabled}
      className={`${
        fullWidth ? "w-full" : ""
      } inline-flex items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-sm font-semibold transition focus:outline-none focus:ring-2 ${variantClass} ${
        isDisabled ? "opacity-60 cursor-not-allowed" : "cursor-pointer"
      } ${className}`}
    >
      {isLoading && (
        <span
          className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent"
          aria-hidden="true"
        />
      )}
      <span>{children}</span>
    </button>
  );
}
