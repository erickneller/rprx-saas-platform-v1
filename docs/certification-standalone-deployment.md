# Activate the standalone advisor experience

The dedicated returning-advisor sign-in address is:
https://app.rprx4life.com/certification/login

New advisors should start with their personal invitation, not this bookmark. The copied email now labels both links clearly. Your private admin invitation-form link remains separate and private.

## Before publishing

1. Run `certification-standalone-setup.sql` in your existing Supabase SQL Editor. It requires the certification and external invitation form setups you already ran. Keep the earlier setups; do not replace them with this file.
2. Deploy the updated `rprx-chat` and `ghl-sync` Edge Functions from this project's current source. I could not confirm live deployment from this session. With the Supabase CLI signed into your existing project, run these commands from the project folder:

```sh
supabase functions deploy rprx-chat --project-ref wkzgjvnpnhyluxvclymh
supabase functions deploy ghl-sync --project-ref wkzgjvnpnhyluxvclymh
```

3. Publish/update the app after setup succeeds. Signed-in app pages fail closed until this new account-access setup exists.
4. Keep your Google sign-in return addresses set to the current site, including `/auth/callback` and the dedicated advisor login for email confirmation. The provider callback remains exactly `/auth/callback`, without added query parameters.

## What to check

- Create a personal invitation for a new email. Accept it using that email, complete sign-up/confirmation and phone capture, then open the certification.
- The new account should have no member sidebar. Trying `/dashboard`, `/assessment`, `/plans`, `/profile`, `/admin`, or `/join` should return it to certification.
- Bookmark `/certification/login` and use it to return after signing out.
- In Admin Panel → Users, choose **Free**, **Partner**, or **Pro** under that user's app access to grant the regular app. **Certification Only** removes regular app access. Certification approval remains a separate control.
- Existing accounts retain their previous Free/Paid app access. To convert an advisor who already signed up during earlier testing, explicitly choose **Certification Only** for that account; existing users are not silently downgraded.
- Verify that regular member-data requests and the chat/sync services refuse a Certification Only account. The SQL setup adds restrictive table policies and a PostgREST request guard; the two function changes additionally stop service-role member features.

## Checks already completed

Desktop and mobile browser walkthroughs with simulated accounts covered invitation signup, confirmation waiting, email copying including the bookmark, password-reset destination, standalone lessons, name editing, required phone capture, blocked member pages, sign-out, approval revocation, and admin Free/Paid grants.

The unit suite and isolated PostgreSQL tests passed. The SQL tests covered setup repeatability, preserved existing accounts, new invited and dedicated signup separation, Google-account classification, blocked self-grants, blocked member-data reads/writes and member RPC requests, independent certification approval, admin grants/revocation, and used invitations staying revoked.

Real Google sign-in, live function deployment, production policy behavior and a real recipient's complete journey still need the checks above.
