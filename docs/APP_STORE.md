# App Store submission

Bundle ID `uz.reyeltor.app`. Version 1.5.0 (EAS raises the iOS build number on every production build).

## One-time setup (your Mac)
1. Apple Developer → Identifiers: App ID `uz.reyeltor.app` (Push Notifications on).
2. App Store Connect → Apps → New App: iOS, name Reyeltor-uz, bundle ID above, SKU `reyeltor-uz`.
   (Optional) EAS finds the app by bundle ID; or put its numeric Apple ID into `eas.json` → `submit.production.ios.ascAppId`.
3. `npx eas-cli build -p ios --profile production` (sign in with the Apple account; let EAS manage credentials).
4. `npx eas-cli submit -p ios --latest`, then test in TestFlight on a real iPhone (and an iPad).
5. Fill the listing (below), pick the build, submit for review.

## Listing
- Privacy policy URL: https://eeshbaev.github.io/reyeltor-uz/privacy.html.
- Support URL: your Pages site or support email. Category: Lifestyle (or Business). Age rating: 4+.
- Screenshots: 6.9" iPhone (required) and 13" iPad (the app supports tablets): onboarding, map, listing, post, favorites.
- Export compliance: already answered in the app (`ITSAppUsesNonExemptEncryption` false; HTTPS only).

## App Privacy (nutrition labels)
Same as docs/PLAY_DATA_SAFETY.md. All "linked to the user", none used for tracking:
Contact info (name, phone, email), Identifiers (user ID incl. Telegram ID, device/push token),
User content (listing photos and text), Location (coarse/precise: only the pin on a listing),
Usage data (views, saves, contact taps), Search history, Diagnostics (crash/error info).
Purposes: App functionality, Analytics (seller statistics), Fraud prevention. Tracking: No.

## App Review notes (paste)
> Accounts are created and used with the user's own phone number and password. Telegram is used only as a free channel to verify phone ownership (instead of SMS). It is not a login provider, and no third-party account data is used to sign in, so guideline 4.8 does not apply.
> Reviewer account — email: <REVIEWER_EMAIL>  password: <REVIEWER_PASSWORD> (sign in on Profile → Log in; the identifier field takes an email or a phone number).
> Account deletion: Profile → Settings → Privacy & data → Delete all my data.
> Listings marked DEMO are sample content shown while the marketplace grows.

If review asks for Sign in with Apple anyway: set `APPLE_SIGN_IN_ENABLED = true` in lib/auth/appleAuth.ts and follow the comment there.
