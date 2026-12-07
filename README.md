# Maharashtra GeoDiscovery — MVP 0.1

A React + Vite + Leaflet + Supabase starter for a moderated geographical discovery platform.

## Included in this first version
- Responsive public website
- Interactive OpenStreetMap-based map
- Search by place, district, taluka, village and description
- Six geographical categories
- Community submission form
- Pending-by-default submission workflow
- Supabase email/password admin sign-in
- Reviewer dashboard to approve or reject submissions
- PostGIS geography point column and spatial index
- Row Level Security policies: public reads approved public records only

## Important status
This is a starter MVP, not a deployed or production-audited service. The map starts without records until Supabase is configured and approved data is added. No invented sample locations are included.

## Requirements
- Node.js 20+
- A Supabase project
- A modern browser

## Run locally
1. Extract the ZIP.
2. Run `npm install`.
3. Copy `.env.example` to `.env`.
4. Add your Supabase Project URL and publishable/anon key.
5. In Supabase SQL Editor, run `supabase/schema.sql`.
6. Run `npm run dev`.
7. Open the local URL shown by Vite.

## Create the first administrator
1. Register the intended administrator account through Supabase Auth (or add it through the Auth dashboard).
2. Confirm the email if email confirmation is enabled.
3. In SQL Editor, run the commented INSERT statement at the bottom of `supabase/schema.sql`, replacing the email with the exact admin email.
4. Sign in through the website's shield icon.
5. Verify that the account displays Reviewer access.

Do not allow public users to update `profiles.role`. Never put the Supabase service-role key in `.env` variables prefixed with `VITE_`.

## Deployment
Build with `npm run build`. Deploy the `dist/` directory to Vercel, Netlify or another static host. Add the two VITE_ environment variables in the hosting dashboard and redeploy.

## Data model
`places` stores one feature per record:
- name, category, administrative area
- latitude, longitude and generated PostGIS geography point
- description, evidence/source URL, image URL
- coordinate accuracy and observation date
- status, reviewer, review time and sensitivity

`profiles` stores application roles. Role assignment must be performed by a trusted administrator, not by the public client.

## Verification workflow
1. Submission enters `pending`.
2. Reviewer checks coordinates, duplicate records, evidence, public access, data licence and safety.
3. Reviewer approves, rejects or requests changes.
4. Only `approved` + `public` records appear in the public map.
5. Sensitive ecological or security-relevant locations should be generalized or withheld.

## Before production
- Add CAPTCHA / rate limiting and abuse monitoring.
- Add secure image upload with file-type and size validation.
- Add duplicate detection by spatial proximity and normalized names.
- Add audit logs for moderation actions.
- Add translations and accessibility review.
- Add backups, retention rules and a privacy notice.
- Add district/taluka/village boundary datasets only from authorized sources.
- Review applicable data licences, Survey of India restrictions, government data terms and OSM attribution requirements.
- Use an approved imagery provider; do not scrape Google Maps or copy restricted map tiles.
- Do not publish private residences, personal information, restricted infrastructure, or sensitive species/habitat coordinates.

## Next development milestones
1. District/taluka/village boundary selector.
2. Map click to set coordinates and device GPS with explicit consent.
3. Evidence/photo uploads using Supabase Storage.
4. Admin audit log and edit history.
5. Data import/export (GeoJSON/CSV) with licence metadata.
6. Terrain and satellite layers from authorized services.
7. Marathi, Hindi and English UI.
8. Spatial analytics and coverage dashboard.
