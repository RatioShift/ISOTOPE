# Isotope: Auth ও Onboarding পেজ ট্রি + সিকিউরিটি

খসড়া v2 · ২৬ ডিসেম্বর ২০২৬ · 🔒 = সিকিউরিটি নিয়ম

## আগে যে ঝুঁকিগুলো ঠিক করা দরকার

1. **শেয়ার করা Mess Password দুর্বল সুরক্ষা।** এটা সহজে ছড়ায়, আর কেউ মেস ছাড়লেও জেনে রাখে। তাই আসল গেট হবে ম্যানেজারের অনুমোদন।
2. **মেম্বারের প্রতিবার Mess Password দেওয়া দরকার নেই।** সার্ভার মেম্বারশিপ যাচাই করবে, বাটনের নাম হবে “Open”।
3. **ম্যানেজারের অনুমোদন স্ক্রিন নেই।** এটা ছাড়া Pending অবস্থা শেষ হবে না।
4. **Phone দিয়ে login আছে, কিন্তু phone যাচাই নেই।** যে কেউ অন্যের নম্বর দিয়ে অ্যাকাউন্ট খুলতে পারে।
5. **Google ব্যবহারকারীর Mobile ও বয়সের তথ্য থাকবে না।** তাই প্রোফাইল সম্পূর্ণ করার ধাপ লাগবে।
6. **Forgot password, session ও account delete ফ্লো নেই।**

## কোডের নিয়ম

Email যাচাই, password reset ও email বদল, তিন জায়গায় একই নিয়ম: ৩ মিনিট মেয়াদ, একবার ব্যবহার, ৫ বার ভুলে বাতিল। ৬০ সেকেন্ড পরে আবার পাঠানো যাবে, ঘণ্টায় সর্বোচ্চ ৫টি কোড। ৩ মিনিটে email দেরিতে পৌঁছাতে পারে, তাই আবার পাঠানোর বাটন ও spam ফোল্ডার দেখার বার্তা রাখুন।

## এখনো যে গ্যাপগুলো খেয়াল রাখতে হবে

- **মেসের বাইরের ইউজারের notification:** তার app shell নেই, তাই অনুমোদন বা বাতিলের খবর email-এ যাবে।
- **ম্যানেজার অ্যাকাউন্টে ঢুকতে না পারলে:** মেস আটকে যাবে। পরিচয় যাচাইসহ support-ভিত্তিক recovery নীতি লাগবে।
- **ম্যানেজার টাকার হিসাব নিয়ন্ত্রণ করে:** তার অ্যাকাউন্টে Passkey বা দ্বিতীয় ধাপের যাচাই বাধ্যতামূলক করার পরামর্শ দিই।

## সব জায়গায় প্রযোজ্য সিকিউরিটি

| বিষয় | নিয়ম |
| --- | --- |
| Password সংরক্ষণ | Argon2id + আলাদা salt |
| Session | HttpOnly, Secure, SameSite cookie; localStorage-এ token নয় |
| Session মেয়াদ | ১৪ দিন নিষ্ক্রিয় বা মোট ৩০ দিন; login-এ নতুন session ID |
| ওয়েব | HTTPS + HSTS, কড়া CSP, CSRF সুরক্ষা, সার্ভারে input যাচাই |
| PWA | Service worker auth response ক্যাশ করবে না; logout-এ স্থানীয় ডেটা মুছবে |
| Log | password, কোড, token কখনো log-এ নয় |
| ভূমিকা | ডিফল্টে অনুমতি নেই; প্রতিটি request-এ mess-ভিত্তিক যাচাই |

## আইন ও মানদণ্ড

- **বাংলাদেশের Personal Data Protection Act, 2026:** ১৮ বছরের নিচে হলে অভিভাবকের সম্মতি লাগে। সম্মতি প্রত্যাহার, ডেটা মোছা ও breach জানানোর ব্যবস্থাও রাখতে হবে। চালুর আগে আইনজীবী দিয়ে যাচাই করুন। সূত্র: [কমপ্লায়েন্স গাইড](https://bdadvocacy.com/guides/personal-data-protection-act-2026-compliance-bangladesh/)
- **NIST SP 800-63B-4:** শুধু password দিয়ে login হলে ন্যূনতম ১৫ অক্ষর; বাধ্যতামূলক symbol বা নিয়মিত password বদল নয়। সূত্র: [NIST](https://nvlpubs.nist.gov/nistpubs/SpecialPublications/NIST.SP.800-63B-4.pdf)
- কোডের মেয়াদ, rate limit ও session-এর সংখ্যাগুলো আমার প্রস্তাবিত ডিফল্ট।

## বাস্তবায়িত নিরাপত্তা আপডেট (v1 Changelog — ২৬ ডিসেম্বর ২০২৬)

- **Password Policy (আপডেটেড)**: ৮+ অক্ষরের মিক্সড পাসওয়ার্ড (অক্ষর + সংখ্যা/চিহ্ন) এবং কমন/ফাঁস হওয়া পাসওয়ার্ড ব্লক (`server/config.js`)।
- **Bangladesh Mobile Validation**: কঠোর `01[3-9]\d{8}` যাচাই (`+880`/`880` অটো-নরমালাইজেশনসহ)।
- **Rate Limit (Too many attempts)**: ১৫ মিনিটের উইন্ডো ও ১৫ মিনিটের ব্লক (login: ১৫/IP ও ৮/identifier), এরর বার্তায় এখন বাকি মিনিট স্পষ্টভাবে দেখায়।
- **Google Authenticator (TOTP / 2FA)**: জিরো-ডিপেন্ডেন্সি RFC 6238 বাস্তবায়ন (`server/utils/totp.js`), `/account/security`-তে setup/enable/disable এবং পাসওয়ার্ড রিসেটে শর্তসাপেক্ষ ব্যবহার।
- **Dev বনাম Prod ডেটা আইসোলেশন**: `isotope.dev.db` ও `isotope.prod.db` আলাদা; production-এ `seedIfEmpty()` এবং `/api/dev/outbox` সম্পূর্ণ বন্ধ।
- **Forgot Password নোট**: UX সুবিধার জন্য এখন ইমেইল না থাকলে `"No account found"` দেখায়; abuse ঠেকাতে কঠোর rate limiting (`10 req / 15 min`) সক্রিয় আছে।
