# 423.singles — Live growth analytics admin setup

The Marketing & Growth Studio now includes an authenticated production-metrics panel.

## What it returns

The `singles-admin-growth` Edge Function returns aggregate counts only:

- Total member profiles (excluding deleted profiles)
- Active profiles
- New member profiles over the last 7 and 30 days
- Active mutual matches
- Total sent messages
- Active Plus and Premium subscriptions
- Published events
- Open or reviewing safety reports

It never returns names, email addresses, profile text, photos, message bodies, or member-level rows.

## Security model

- The Edge Function requires a valid Supabase Auth JWT (`verify_jwt=true`).
- It independently verifies the session with Supabase Auth.
- Authorization is based only on the server-controlled `app_metadata.role` claim.
- The required role is exactly `singles_admin`.
- It does not trust `user_metadata`, a browser-side flag, or a client-supplied user ID.
- The service-role key is read only inside the deployed Edge Function and is never included in the browser bundle.
- The function performs read-only aggregate queries.

## Grant the administrator role

The connected Supabase project is currently labeled `423.rent` and shares Auth with 423.news. The 423.singles dating records are isolated in `singles_*` tables. The admin role is attached to the selected Auth user, so grant it only to the account that should administer 423.singles.

In Supabase Dashboard, open **Authentication → Users**, select the intended administrator, and edit that user's **Raw App Meta Data** to include:

```json
{
  "role": "singles_admin"
}
```

Preserve any existing app metadata keys; do not replace unrelated metadata.

If you use the SQL Editor instead, replace the placeholder with the exact email address of the intended administrator and run this as a project owner:

```sql
update auth.users
set raw_app_meta_data =
  coalesce(raw_app_meta_data, '{}'::jsonb)
  || jsonb_build_object('role', 'singles_admin')
where lower(email) = lower('REPLACE_WITH_ADMIN_EMAIL');

select id, email, raw_app_meta_data->>'role' as admin_role
from auth.users
where lower(email) = lower('REPLACE_WITH_ADMIN_EMAIL');
```

Verify that exactly the intended account has the role. Never put this authorization value in `raw_user_meta_data` / `user_metadata`, because users can edit their own metadata.

After the role is granted, sign out and sign back in to refresh the JWT. Open `marketing-dashboard.html`, sign in using that Auth account, and choose **Refresh** to load the live aggregate metrics.

## Current limitations

- No admin account has been granted this role by this implementation.
- The metrics panel will deny access until the project owner assigns the role to the intended account.
- Campaign budgets, publishing calendars, social platform performance, ad spend, and revenue attribution remain editable planning data; no ad or payment provider is connected.
- The current Supabase Auth project is shared with 423.rent / 423.news. Dating business data remains in the dedicated `singles_*` tables, but complete infrastructure-level Auth separation would require a dedicated Supabase project.
