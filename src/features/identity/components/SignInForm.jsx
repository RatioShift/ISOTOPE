import React, { useState } from "react";
import TextInput from "../../../shared/components/TextInput";
import ActionButton from "../../../shared/components/ActionButton";
import StatusAlert from "../../../shared/components/StatusAlert";
import { validateSignInForm } from "../schemas/authRules";
import GoogleAuthButton from "./GoogleAuthButton";

export default function SignInForm({ onSwitchToSignUp }) {
  const [values, setValues] = useState({ identifier: "", password: "" });
  const [errors, setErrors] = useState({});
  const [alertInfo, setAlertInfo] = useState(null);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setValues((prev) => ({ ...prev, [name]: value }));
    if (errors[name]) {
      setErrors((prev) => ({ ...prev, [name]: "" }));
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    const nextErrors = validateSignInForm(values);
    setErrors(nextErrors);

    if (Object.keys(nextErrors).length > 0) return;

    // ইনিশিয়াল প্রিভিউ ডেমো মেসেজ (পরবর্তীতে আসল Auth যুক্ত হবে)
    setAlertInfo({
      tone: "info",
      title: "Preview Mode",
      message: "Account verification will connect in the next step. Need an account?",
      actionLabel: "Switch to Sign Up",
      onAction: onSwitchToSignUp,
    });
  };

  return (
    <form onSubmit={handleSubmit} noValidate>
      {alertInfo && (
        <StatusAlert
          tone={alertInfo.tone}
          title={alertInfo.title}
          message={alertInfo.message}
          actionLabel={alertInfo.actionLabel}
          onAction={alertInfo.onAction}
          className="mb-4"
        />
      )}

      <TextInput
        name="identifier"
        label="Email or Phone"
        placeholder="name@example.com or 017XXXXXXXX"
        value={values.identifier}
        onChange={handleChange}
        error={errors.identifier}
      />

      <TextInput
        name="password"
        type="password"
        label="Password"
        placeholder="Enter your password"
        value={values.password}
        onChange={handleChange}
        error={errors.password}
      />

      <ActionButton type="submit">Sign In</ActionButton>

      <GoogleAuthButton
        onClick={() =>
          setAlertInfo({
            tone: "info",
            message: "Google Sign-In UI is ready; interaction will be added later.",
          })
        }
      />
    </form>
  );
}
