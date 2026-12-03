# BookMyTurf Phase 1

- [x] Read the supplied phase-one brief; do not add demo records.
- [x] Build the branded public discovery screen and installable app shell.
- [x] Confirm profile data is required.
- [x] Derive and apply the phase-one schema; keep roles in protected `user_roles`, not profile fields.
- [x] Harden the exposed booking and role functions and index the new data relationships.
- [x] Sign-in and owner workspace routes (dashboard, turfs, courts, calendar, bookings, profile) wired to the applied schema.
- [x] Public home listing from live turfs, public turf details page, slot hold and My bookings (player slots via `get_court_slots`).
- [ ] Online payment and server-side booking confirmation (`confirm_booking` is not callable by clients; needs a gateway webhook).
- [x] Turf-photo storage policies (earlier migration).
- [x] Create the public `turf-photos` bucket (public, 5 MB, JPEG/PNG/WebP); existing photo policies apply unchanged.
- [x] Record `private.get_player_slots_impl` and `public.get_court_slots` in a migration, authenticated-only.
- [ ] Verify the requested routes and RPC flows, document the schema decision, and commit the finished work.