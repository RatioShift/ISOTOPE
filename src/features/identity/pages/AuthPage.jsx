// src/features/identity/pages/AuthPage.jsx
import React, { useState } from "react";
import SignInForm from "../components/SignInForm";
import SignUpForm from "../components/SignUpForm";

export default function AuthPage() {
  const [mode, setMode] = useState("signin"); // "signin" | "signup"

  return (
    <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
      <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-sm border border-slate-200">
        <div className="mb-5 text-center">
          <h1 className="text-xl font-bold text-slate-900">Isotope</h1>
          <p className="text-xs text-slate-500 mt-1">
            {mode === "signin" ? "Sign in to your identity" : "Create your new identity"}
          </p>
        </div>

        <div className="grid grid-cols-2 gap-2 rounded-lg bg-slate-100 p-1 mb-5">
          <button
            type="button"
            onClick={() => setMode("signin")}
            className={`py-1.5 text-xs font-semibold rounded-md transition ${
              mode === "signin" ? "bg-white text-slate-900 shadow-xs" : "text-slate-600"
            }`}
          >
            Sign In
          </button>
          <button
            type="button"
            onClick={() => setMode("signup")}
            className={`py-1.5 text-xs font-semibold rounded-md transition ${
              mode === "signup" ? "bg-white text-slate-900 shadow-xs" : "text-slate-600"
            }`}
          >
            Sign Up
          </button>
        </div>

        {mode === "signin" ? (
          <SignInForm onSwitchToSignUp={() => setMode("signup")} />
        ) : (
          <SignUpForm />
        )}
      </div>
    </div>
  );
}
