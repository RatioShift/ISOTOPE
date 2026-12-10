import { DEFAULT_COUNTRY_CODE } from "../constants/security";

/**
 * ভবিষ্যতে সহজে নতুন দেশ যুক্ত করার জন্য Country Rules Registry।
 * প্রতিটি দেশে:
 * - dialCode: আন্তর্জাতিক ডায়াল কোড
 * - localRegex: দেশের ভেতরের সাধারণ ফরম্যাট
 * - e164Regex: স্ট্যান্ডার্ড আন্তর্জাতিক ফরম্যাট (+দেশকোড...)
 * - normalizeLocal: লোকাল নম্বরকে E.164 ফরম্যাটে আনার ফাংশন
 */
export const COUNTRY_PHONE_RULES = {
  BD: {
    code: "BD",
    name: "Bangladesh",
    dialCode: "+880",
    localRegex: /^01[3-9]\d{8}$/,
    e164Regex: /^\+8801[3-9]\d{8}$/,
    normalizeLocal: (digitsOnly) => {
      if (digitsOnly.startsWith("880") && digitsOnly.length === 13) {
        return `+${digitsOnly}`;
      }
      if (digitsOnly.startsWith("01") && digitsOnly.length === 11) {
        return `+880${digitsOnly.slice(1)}`;
      }
      return null;
    },
  },
  US: {
    code: "US",
    name: "United States",
    dialCode: "+1",
    localRegex: /^[2-9]\d{9}$/,
    e164Regex: /^\+1[2-9]\d{9}$/,
    normalizeLocal: (digitsOnly) => {
      if (digitsOnly.startsWith("1") && digitsOnly.length === 11) {
        return `+${digitsOnly}`;
      }
      if (digitsOnly.length === 10) {
        return `+1${digitsOnly}`;
      }
      return null;
    },
  },
  IN: {
    code: "IN",
    name: "India",
    dialCode: "+91",
    localRegex: /^[6-9]\d{9}$/,
    e164Regex: /^\+91[6-9]\d{9}$/,
    normalizeLocal: (digitsOnly) => {
      if (digitsOnly.startsWith("91") && digitsOnly.length === 12) {
        return `+${digitsOnly}`;
      }
      if (digitsOnly.length === 10) {
        return `+91${digitsOnly}`;
      }
      return null;
    },
  },
};

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function isValidEmail(value = "") {
  return EMAIL_REGEX.test(value.trim());
}

/**
 * নির্দিষ্ট দেশের নিয়ম অনুযায়ী ফোন নম্বর যাচাই ও নরমালাইজ করে।
 * রিটার্ন: { isValid: boolean, normalized: string | null, countryCode: string }
 */
export function validateAndNormalizePhone(rawValue = "", countryCode = DEFAULT_COUNTRY_CODE) {
  const rule = COUNTRY_PHONE_RULES[countryCode] || COUNTRY_PHONE_RULES[DEFAULT_COUNTRY_CODE];
  const trimmed = rawValue.trim();

  // ফোন নম্বরে শুধু ডিজিট, শুরুতে '+', স্পেস, ড্যাশ বা ব্র্যাকেট থাকতে পারে
  if (!/^[+\d\s()-]+$/.test(trimmed)) {
    return { isValid: false, normalized: null, countryCode: rule.code };
  }

  const digitsOnly = trimmed.replace(/\D/g, "");
  const hasPlus = trimmed.startsWith("+");

  if (hasPlus) {
    const e164Candidate = `+${digitsOnly}`;
    if (rule.e164Regex.test(e164Candidate)) {
      return { isValid: true, normalized: e164Candidate, countryCode: rule.code };
    }
    return { isValid: false, normalized: null, countryCode: rule.code };
  }

  // লোকাল ফরম্যাট (যেমন 01712345678)
  if (rule.localRegex.test(digitsOnly)) {
    const normalized = rule.normalizeLocal(digitsOnly);
    return {
      isValid: Boolean(normalized),
      normalized,
      countryCode: rule.code,
    };
  }

  // ইউজার যদি দেশের কোডসহ '+' ছাড়া লেখে (যেমন 8801712345678)
  const normalizedFromCountryDigits = rule.normalizeLocal(digitsOnly);
  if (normalizedFromCountryDigits && rule.e164Regex.test(normalizedFromCountryDigits)) {
    return {
      isValid: true,
      normalized: normalizedFromCountryDigits,
      countryCode: rule.code,
    };
  }

  return { isValid: false, normalized: null, countryCode: rule.code };
}

/**
 * ডাইনামিক Identifier (Email অথবা Phone) বিশ্লেষণ করে।
 * রিটার্ন: { kind: "email" | "phone" | "unknown", isValid: boolean, normalizedValue: string }
 */
export function parseIdentifier(rawValue = "", countryCode = DEFAULT_COUNTRY_CODE) {
  const trimmed = rawValue.trim();

  if (!trimmed) {
    return { kind: "unknown", isValid: false, normalizedValue: "" };
  }

  // '@' থাকলে বা অক্ষর থাকলে Email হিসেবে ধরার চেষ্টা
  if (trimmed.includes("@") || /[a-zA-Z]/.test(trimmed)) {
    const validEmail = isValidEmail(trimmed);
    return {
      kind: "email",
      isValid: validEmail,
      normalizedValue: validEmail ? trimmed.toLowerCase() : trimmed,
    };
  }

  // অন্যথায় Phone হিসেবে যাচাই
  const phoneResult = validateAndNormalizePhone(trimmed, countryCode);
  return {
    kind: "phone",
    isValid: phoneResult.isValid,
    normalizedValue: phoneResult.normalized || trimmed,
  };
}
