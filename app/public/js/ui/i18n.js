/* Lightweight, DRY Isotope i18n (English / Bangla)
 * Sets <html lang="bn|en"> so Noto Sans Bengali & Bangla spacing rules apply automatically.
 */
const DICT = {
  en: {
    welcome_back: 'Welcome back',
    login_sub: 'Sign in to your shared living ledger',
    sign_in_google: 'Sign in with Google',
    or: 'or',
    email_or_phone: 'Email or verified mobile',
    password: 'Password',
    sign_in: 'Sign in',
    request_new_pw: 'Request a new password',
    new_here: 'New here?',
    create_account_link: 'Create an account',
    create_account_title: 'Create an account',
    create_account_sub: 'Shared bills and meals, kept clear',
    step_account: 'Account',
    step_verify: 'Verify',
    full_name: 'Full name',
    mobile: 'Mobile',
    email: 'Email',
    pw_placeholder: 'Password (8+ chars, e.g. Dhaka@26)',
    dob_label: 'Date of birth',
    dob_help: 'Type DD / MM (e.g. 4 → April) / YYYY, or scroll above.',
    agree_prefix: 'I agree to the',
    terms: 'Terms',
    and: 'and',
    privacy: 'Privacy Policy',
    create_account_btn: 'Create account',
    have_account: 'Have an account?',
    log_in_here: 'Log in here',
    verify_email_title: 'Verify your email',
    verify_email_help: 'Enter the 6-digit code we sent to your email. Check spam if it arrives late.',
    verify_email_btn: 'Verify email',
    resend_code: 'Resend code',
    change_email: 'Change email',
    back_to_signup: 'Back to sign up',
    reset_pw_title: 'Reset password',
    reset_pw_sub: 'Enter your email to check your account',
    email_address: 'Email address',
    check_btn: 'Check',
    back_to_signin: 'Back to sign in',
    no_account_found: 'No account found with this email.',
    sign_up_instead: 'Sign up instead',
    verify_reset_title: 'Verify reset code',
    verify_code_btn: 'Verify code',
    try_another_way: 'Try another way',
    use_passkey: 'Use a Passkey instead',
    use_totp: 'Use Google Authenticator',
    verify_totp_btn: 'Verify Authenticator code',
    new_pw_title: 'New password',
    new_pw_sub: 'Code verified — set a strong password',
    new_pw_ph: 'New password (8+ chars, e.g. Dhaka@26)',
    repeat_pw_ph: 'Repeat new password',
    save_new_pw: 'Save new password',
    welcome: 'Welcome',
    edit_profile_email: 'Edit profile & email',
    join_mess: 'Join a mess',
    create_new_mess: 'Create new mess',
    open_mess: 'Open mess',
    leave: 'Leave',
    no_active_mess: 'No active mess yet',
    no_active_mess_sub: 'Join your roommates with a Mess ID or set up a fresh space in under a minute.',
    settings_title: 'Profile & Settings',
    account: 'Account',
    preferences: 'Preferences',
    support_legal: 'Support & Legal',
    language: 'Language',
    theme: 'Theme',
    sign_out: 'Sign out',
    dark: 'Dark',
    light: 'Light',
  },
  bn: {
    welcome_back: 'স্বাগতম',
    login_sub: 'আপনার শেয়ার করা মেস হিসাবের খাতায় সাইন ইন করুন',
    sign_in_google: 'Google দিয়ে সাইন ইন করুন',
    or: 'অথবা',
    email_or_phone: 'ইমেইল বা যাচাইকৃত মোবাইল নম্বর',
    password: 'পাসওয়ার্ড',
    sign_in: 'সাইন ইন',
    request_new_pw: 'নতুন পাসওয়ার্ডের অনুরোধ করুন',
    new_here: 'নতুন ব্যবহারকারী?',
    create_account_link: 'নতুন অ্যাকাউন্ট খুলুন',
    create_account_title: 'নতুন অ্যাকাউন্ট',
    create_account_sub: 'মেসের মিল ও খরচ, একদম স্বচ্ছ',
    step_account: 'অ্যাকাউন্ট',
    step_verify: 'যাচাই',
    full_name: 'পুরো নাম',
    mobile: 'মোবাইল নম্বর',
    email: 'ইমেইল',
    pw_placeholder: 'পাসওয়ার্ড (৮+ অক্ষর, যেমন Dhaka@26)',
    dob_label: 'জন্মতারিখ',
    dob_help: 'DD / MM (যেমন 4 → April) / YYYY লিখুন অথবা উপরে স্ক্রল করুন।',
    agree_prefix: 'আমি সম্মত আছি',
    terms: 'শর্তাবলি',
    and: 'এবং',
    privacy: 'গোপনীয়তা নীতিতে',
    create_account_btn: 'অ্যাকাউন্ট তৈরি করুন',
    have_account: 'অ্যাকাউন্ট আছে?',
    log_in_here: 'এখানে লগইন করুন',
    verify_email_title: 'ইমেইল যাচাই করুন',
    verify_email_help: 'আপনার ইমেইলে পাঠানো ৬-সংখ্যার কোডটি লিখুন। দেরি হলে spam ফোল্ডার দেখুন।',
    verify_email_btn: 'ইমেইল যাচাই করুন',
    resend_code: 'আবার কোড পাঠান',
    change_email: 'ইমেইল বদলান',
    back_to_signup: 'সাইন আপে ফিরে যান',
    reset_pw_title: 'পাসওয়ার্ড রিসেট',
    reset_pw_sub: 'আপনার অ্যাকাউন্ট যাচাই করতে ইমেইল লিখুন',
    email_address: 'ইমেইল ঠিকানা',
    check_btn: 'যাচাই করুন',
    back_to_signin: 'সাইন ইনে ফিরে যান',
    no_account_found: 'এই ইমেইলে কোনো অ্যাকাউন্ট পাওয়া যায়নি।',
    sign_up_instead: 'নতুন অ্যাকাউন্ট খুলুন',
    verify_reset_title: 'রিসেট কোড যাচাই',
    verify_code_btn: 'কোড যাচাই করুন',
    try_another_way: 'অন্য উপায়ে চেষ্টা করুন',
    use_passkey: 'Passkey ব্যবহার করুন',
    use_totp: 'Google Authenticator ব্যবহার করুন',
    verify_totp_btn: 'Authenticator কোড যাচাই করুন',
    new_pw_title: 'নতুন পাসওয়ার্ড',
    new_pw_sub: 'কোড যাচাই হয়েছে — নতুন পাসওয়ার্ড দিন',
    new_pw_ph: 'নতুন পাসওয়ার্ড (৮+ অক্ষর, যেমন Dhaka@26)',
    repeat_pw_ph: 'পাসওয়ার্ড আবার লিখুন',
    save_new_pw: 'নতুন পাসওয়ার্ড সেভ করুন',
    welcome: 'স্বাগতম',
    edit_profile_email: 'প্রোফাইল ও ইমেইল এডিট করুন',
    join_mess: 'মেসে যোগ দিন',
    create_new_mess: 'নতুন মেস তৈরি করুন',
    open_mess: 'মেস খুলুন',
    leave: 'ছেড়ে যান',
    no_active_mess: 'এখনো কোনো মেসে নেই',
    no_active_mess_sub: 'মেস আইডি দিয়ে যুক্ত হন অথবা এক মিনিটেই নতুন মেস শুরু করুন।',
    settings_title: 'প্রোফাইল ও সেটিংস',
    account: 'অ্যাকাউন্ট',
    preferences: 'পছন্দসমূহ',
    support_legal: 'সহায়তা ও নীতি',
    language: 'ভাষা',
    theme: 'থিম',
    sign_out: 'সাইন আউট',
    dark: 'ডার্ক',
    light: 'লাইট',
  },
};

const listeners = new Set();

export function getLang() {
  return localStorage.getItem('isotope-lang') === 'bn' ? 'bn' : 'en';
}

export function initLang() {
  document.documentElement.lang = getLang();
}

export function setLang(lang) {
  const next = lang === 'bn' ? 'bn' : 'en';
  localStorage.setItem('isotope-lang', next);
  document.documentElement.lang = next;
  listeners.forEach((fn) => fn(next));
}

export function onLangChange(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export function t(key) {
  const lang = getLang();
  return DICT[lang]?.[key] ?? DICT.en[key] ?? key;
}

export function langToggleBtn() {
  const lang = getLang();
  return `<button type="button" class="iso-icon-btn iso-act lang-pill" data-lang-toggle aria-label="${lang === 'bn' ? 'Switch to English' : 'বাংলায় দেখুন'}" title="${lang === 'bn' ? 'English' : 'বাংলা'}">${lang === 'bn' ? 'EN' : 'বাং'}</button>`;
}
