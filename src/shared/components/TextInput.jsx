import React, { useState } from "react";

export default function TextInput({
  id,
  name,
  label,
  type = "text",
  value,
  onChange,
  onBlur,
  placeholder = "",
  error = "",
  helperText = "",
  disabled = false,
  autoComplete,
  className = "",
}) {
  const [showPassword, setShowPassword] = useState(false);

  const inputId = id || name || label?.toLowerCase().replace(/\s+/g, "-");
  const isPasswordField = type === "password";
  const resolvedType = isPasswordField && showPassword ? "text" : type;

  return (
    <div className={`w-full mb-4 ${className}`}>
      {label && (
        <label
          htmlFor={inputId}
          className="block text-sm font-medium text-slate-700 mb-1.5"
        >
          {label}
        </label>
      )}

      <div className="relative flex items-center">
        <input
          id={inputId}
          name={name || inputId}
          type={resolvedType}
          value={value}
          onChange={onChange}
          onBlur={onBlur}
          placeholder={placeholder}
          disabled={disabled}
          autoComplete={autoComplete}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? `${inputId}-error` : undefined}
          className={`w-full rounded-lg border px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 outline-none transition ${
            isPasswordField ? "pr-16" : ""
          } ${
            disabled
              ? "bg-slate-100 text-slate-400 cursor-not-allowed border-slate-200"
              : error
              ? "border-red-500 bg-red-50/30 focus:border-red-600 focus:ring-2 focus:ring-red-500/20"
              : "border-slate-300 bg-white focus:border-blue-600 focus:ring-2 focus:ring-blue-500/20"
          }`}
        />

        {isPasswordField && (
          <button
            type="button"
            onClick={() => setShowPassword((prev) => !prev)}
            disabled={disabled}
            className="absolute right-3 text-xs font-medium text-slate-600 hover:text-slate-900 disabled:opacity-50"
          >
            {showPassword ? "Hide" : "Show"}
          </button>
        )}
      </div>

      {error ? (
        <p
          id={`${inputId}-error`}
          role="alert"
          className="mt-1.5 text-xs font-medium text-red-600"
        >
          {error}
        </p>
      ) : (
        helperText && (
          <p className="mt-1.5 text-xs text-slate-500">{helperText}</p>
        )
      )}
    </div>
  );
}
