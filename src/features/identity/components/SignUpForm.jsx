import React, { useState } from "react";
import TextInput from "../../../shared/components/TextInput";
import ActionButton from "../../../shared/components/ActionButton";
import StatusAlert from "../../../shared/components/StatusAlert";
import { validateSignUpForm } from "../schemas/authRules";
import GoogleAuthButton from "./GoogleAuthButton";

export default function SignUpForm() {
  const [values, setValues] = useState({
    firstName: "",
    lastName: "",
    identifier: "",
    password: "",
  });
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
    const nextErrors = validateSignUpForm(values);
    setErrors(nextErrors);

    if (Object.keys(nextErrors).length > 0) return;

    setAlertInfo({
      tone: "success",
      title: "Validation Passed",
      message: "Identity fields look valid for this initial preview.",
    });
  };

  return (
    <form onSubmit={handleSubmit} noValidate>
      {alertInfo && (
        <StatusAlert
          tone={alertInfo.tone}
          title={alertInfo.title}
          message={alertInfo.message}
          className="mb-4"
        />
      )}

      <TextInput
        name="firstName"
        label="First Name"
        placeholder="First name"
        value={values.firstName}
        onChange={handleChange}
        error={errors.firstName}
      />

      <TextInput
        name="lastName"
        label="Last Name"
        placeholder="Last name"
        value={values.lastName}
        onChange={handleChange}
        error={errors.lastName}
      />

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
        placeholder="Create a strong password"
        helperText="At least 8 characters with uppercase, lowercase, and number/symbol."
        value={values.password}
        onChange={handleChange}
        error={errors.password}
      />

      <ActionButton type="submit">Create Identity</ActionButton>
      <GoogleAuthButton />
    </form>
  );
}
