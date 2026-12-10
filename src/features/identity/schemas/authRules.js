import { PASSWORD_POLICY, DEFAULT_COUNTRY_CODE } from "../../../shared/constants/security";
import { parseIdentifier } from "../../../shared/utils/identifier";

export function validateName(value = "", fieldLabel = "Name") {
  const cleaned = value.trim();
  if (!cleaned) {
    return `${fieldLabel} is required.`;
  }
  if (cleaned.length < 2) {
    return `${fieldLabel} must be at least 2 characters.`;
  }
  return "";
}

export function validateIdentifier(value = "", countryCode = DEFAULT_COUNTRY_CODE) {
  const trimmed = value.trim();
  if (!trimmed) {
    return "Email or phone number is required.";
  }

  const parsed = parseIdentifier(trimmed, countryCode);
  if (!parsed.isValid) {
    return parsed.kind === "email"
      ? "Please enter a valid email address."
      : `Please enter a valid phone number (${countryCode}).`;
  }

  return "";
}

export function validatePassword(value = "", { strict = true } = {}) {
  if (!value) {
    return "Password is required.";
  }

  // Sign In-এ খালি না থাকলেই প্রাথমিক চেক যথেষ্ট; Sign Up-এ হাই-সিকিউরিটি চেক হবে
  if (!strict) {
    return "";
  }

  if (value.length < PASSWORD_POLICY.minLength) {
    return `Password must be at least ${PASSWORD_POLICY.minLength} characters.`;
  }
  if (value.length > PASSWORD_POLICY.maxLength) {
    return `Password must not exceed ${PASSWORD_POLICY.maxLength} characters.`;
  }
  if (PASSWORD_POLICY.requireUppercase && !/[A-Z]/.test(value)) {
    return "Include at least one uppercase letter (A-Z).";
  }
  if (PASSWORD_POLICY.requireLowercase && !/[a-z]/.test(value)) {
    return "Include at least one lowercase letter (a-z).";
  }
  if (PASSWORD_POLICY.requireNumberOrSymbol && !/[\d\W_]/.test(value)) {
    return "Include at least one number or special character.";
  }

  return "";
}

export function validateSignUpForm(values, countryCode = DEFAULT_COUNTRY_CODE) {
  const errors = {};

  const firstNameError = validateName(values.firstName, "First name");
  if (firstNameError) errors.firstName = firstNameError;

  const lastNameError = validateName(values.lastName, "Last name");
  if (lastNameError) errors.lastName = lastNameError;

  const identifierError = validateIdentifier(values.identifier, countryCode);
  if (identifierError) errors.identifier = identifierError;

  const passwordError = validatePassword(values.password, { strict: true });
  if (passwordError) errors.password = passwordError;

  return errors;
}

export function validateSignInForm(values, countryCode = DEFAULT_COUNTRY_CODE) {
  const errors = {};

  const identifierError = validateIdentifier(values.identifier, countryCode);
  if (identifierError) errors.identifier = identifierError;

  const passwordError = validatePassword(values.password, { strict: false });
  if (passwordError) errors.password = passwordError;

  return errors;
}
