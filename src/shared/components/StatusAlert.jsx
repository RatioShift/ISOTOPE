import React from "react";

const TONES = {
  error: "border-red-200 bg-red-50 text-red-800",
  warning: "border-amber-200 bg-amber-50 text-amber-900",
  info: "border-blue-200 bg-blue-50 text-blue-800",
  success: "border-emerald-200 bg-emerald-50 text-emerald-800",
};

export default function StatusAlert({
  tone = "error",
  title,
  message,
  actionLabel,
  onAction,
  className = "",
}) {
  if (!message && !title) return null;

  const toneClass = TONES[tone] || TONES.error;

  return (
    <div
      role="alert"
      className={`rounded-lg border p-3.5 text-sm ${toneClass} ${className}`}
    >
      {title && <p className="font-semibold mb-0.5">{title}</p>}
      {message && <p className="leading-relaxed">{message}</p>}

      {actionLabel && onAction && (
        <button
          type="button"
          onClick={onAction}
          className="mt-2 inline-block text-xs font-semibold underline underline-offset-2 hover:opacity-80 cursor-pointer"
        >
          {actionLabel}
        </button>
      )}
    </div>
  );
}
