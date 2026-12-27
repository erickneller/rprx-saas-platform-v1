# Open tasks

- Apply the attached standalone advisor account setup before publishing; deploy updated rprx-chat and ghl-sync functions and verify their live 403 responses for Certification Only accounts. Waiting on owner-run SQL and function deployment; no deployment tool or credential is available. Browser checks (simulated accounts), 87 unit tests and isolated SQL security tests passed.

- Apply the updated external-form setup for optional non-expiring private links. Waiting on the owner to run the updated SQL file; no database deployment tool is available here.

- Verify a real certification invitation (both from the admin screen and from a private external form link) through account creation, email confirmation, and certification entry. Waiting on an owner-created invitation and recipient walkthrough; live checks confirmed both setup files are active and signed-out requests without a valid private link are blocked.

- Google sign-in from the current site returns to the old site (rprx4life-old.lovable.app). Waiting on the owner to set the Supabase sign-in Site URL to https://app.rprx4life.com and allow https://app.rprx4life.com/** and https://rprx4life.lovable.app/** as redirect addresses; then retest an invitation with Google.
