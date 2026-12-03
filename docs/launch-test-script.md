# Launch test script (Phase 5)

Run on one iPhone and one Android phone with two test accounts (A = seller, B = buyer). Tick each box on both phones.

## Accounts
- [ ] Register A with Telegram; sign out; sign in with the phone number and password.
- [ ] Reset B's password by Telegram, then by email.
- [ ] Guest (signed out): save a listing as a heart; open Favourites, it is listed with a note; register, it is still there.

## Publishing (account A)
- [ ] Publish in So'm with 1 photo.
- [ ] Publish in USD with 10 photos. Viewer on B sees it in So'm and in USD; USD shows the exact amount.
- [ ] Try 11 photos: the picker stops at 10.
- [ ] Turn off the internet mid-publish: a clear failure message, nothing half-published.
- [ ] Fail one photo: you are asked whether to publish anyway.
- [ ] Edit price, archive as sold, reactivate; check the coin balance after each step.

## Reports
- [ ] Report a test listing from three accounts older than one day: it disappears from the map, A gets a push, "My listings" shows the hold note.
- [ ] In Supabase run `select * from reported_listings_for_review();` then `select restore_reported_listing('<id>');`: the listing is back at no coin cost.

## Alerts
- [ ] Saved search: a new matching listing alerts within 5 minutes; the evening digest arrives.
- [ ] A price drop of 3% or more alerts the person who saved it.

## Permissions and access
- [ ] Notifications, location and photos: allow, deny, then allow in Settings.
- [ ] Largest text size and VoiceOver/TalkBack on the map, a listing and the post form.

## Account data
- [ ] Export my data; delete account B: its photo URLs return "not found".

## Cities
- [ ] Samarkand and two other cities: pick an area, filter by it, search a landmark (pending the OpenStreetMap survey work).

## Before store release
- [ ] Terms of Service reviewed by a lawyer; Sentry key set; store listings updated.
