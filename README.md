# TEAM-LIQUID-PH

## Authentication setup

1. Copy `.env.example` to `.env.local` and set the Supabase project URL, anon key, and canonical app URL (`NEXT_PUBLIC_SITE_URL`).
2. Set `SUPABASE_SERVICE_ROLE_KEY` in `.env.local` from the Supabase project's API settings. Keep this key server-only; never expose or commit it.
3. Apply the migrations in order: `20261104000000_account_profiles.sql`, `20261104100000_user_management.sql`, `20261104110000_superadmin_approvals.sql`, and `20261104120000_user_rights.sql` (or use the Supabase CLI).
4. Existing Auth users keep their current status. New registrations and invited accounts start as pending and cannot sign in until a superadmin approves them.

Users can request an account at `/signup`. Supabase Auth creates the account, while the account-profile trigger assigns the default `user` role and `pending` status. Admin invitations remain available as an alternative onboarding path. Configure the Supabase Auth redirect allowlist to include the app's `/auth/callback` URL for email confirmation.

The standalone `hope page erp.html` file is a prototype: its user-management actions only change browser-local demo data and cannot approve live Supabase accounts. When Supabase is configured, approve accounts from the running Hope ERP app's Dashboard > Users page.

To grant initial administrator access, run this once as a trusted database owner and replace the email:

```sql
update public.account_profiles as profile
set role = 'superadmin',
    status = 'active'
from auth.users as auth_user
where profile.user_id = auth_user.id
  and lower(auth_user.email) = lower('owner@example.com');
```

Admins can manage standard user accounts only; superadmin records are filtered on the server and never sent to admin screens. Superadmins can approve pending accounts and assign or change roles, including designating admins. The database prevents removing, demoting, or blocking the last active superadmin. Users can be invited by email, and Supabase Auth sends the invitation so each person can set their own password after approval.

Admins and superadmins can assign standard users individual action rights across Customer, Product, Human Resources, Sales, and Reports. Rights changes are saved transactionally and recorded in `public.audit_log`.

Supabase Auth stores and hashes passwords. The app does not store password hashes. Session cookies are refreshed by Next.js middleware. Sign-in checks the profile status, and both authenticated routes check it again on every request.

To block an account, run this as an administrator in the Supabase SQL Editor:

```sql
update public.account_profiles
set status = 'blocked'
where user_id = 'AUTH_USER_UUID';
```

Set `status` back to `active` to restore access. A blocked user's next sign-in is rejected and any existing session is signed out when they next open a protected route.

For password recovery, allow the callback URL (for example, `http://localhost:3000/auth/callback`) in Supabase Auth's redirect URL configuration. If reset requests are rejected with an email rate-limit error, wait for the cooldown before retrying. For production email delivery, configure a custom SMTP provider in Supabase Auth.