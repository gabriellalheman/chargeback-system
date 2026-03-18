# Pivot Chargeback System — Deployment Guide

Step-by-step guide to get the app live. No coding knowledge required.

---

## Step 1 — Set up the Supabase Database

1. Go to [supabase.com](https://supabase.com) and open your project
2. In the left sidebar, click **SQL Editor**
3. Click **New Query**
4. Open the file `supabase-schema.sql` from this folder, copy everything, paste it into the editor
5. Click **Run**
6. You should see "Success" — the tables are now created

---

## Step 2 — Set up the Storage Bucket

1. Still in Supabase, go to **Storage** in the left sidebar
2. Click **New Bucket**
3. Name it exactly: `evidence`
4. Check **Public bucket** ✓
5. Click **Save**

---

## Step 3 — Create Your First User Account

1. In Supabase, go to **Authentication** → **Users**
2. Click **Add User** → **Create new user**
3. Enter email + password for each team member (up to 4–5 people)
4. Repeat for each person

---

## Step 4 — Deploy to Vercel

1. Go to [github.com](https://github.com) and create a new **private** repository
   - Click the **+** in the top right → New repository
   - Name it `chargeback-system`
   - Select **Private**
   - Click **Create repository**

2. Upload the code:
   - Open Terminal, navigate to this folder:
     ```
     cd ~/chargeback-system
     git remote add origin https://github.com/YOUR_USERNAME/chargeback-system.git
     git branch -M main
     git push -u origin main
     ```
   - Replace `YOUR_USERNAME` with your GitHub username

3. Go to [vercel.com](https://vercel.com) → **Add New** → **Project**
4. Connect your GitHub account and select the `chargeback-system` repository
5. Click **Deploy** — but wait, don't click yet!

---

## Step 5 — Add Environment Variables in Vercel

Before deploying, add these environment variables in Vercel:

In the **Environment Variables** section during setup (or go to Settings → Environment Variables later):

| Variable | Value |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | `https://algvchifjpnqftxyhvxv.supabase.co` |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | *(your anon key)* |
| `SUPABASE_SERVICE_ROLE_KEY` | *(your service role key)* |
| `SLACK_WEBHOOK_URL` | *(your Slack webhook URL)* |
| `PIVOT_API_URL` | `https://api.pivot-payment.com/backend-portal/crm/v1/adjustments` |
| `PIVOT_API_KEY` | *(your Pivot API key)* |
| `NEXT_PUBLIC_APP_URL` | *(your Vercel domain, e.g. `https://chargeback-system.vercel.app`)* |
| `CRON_SECRET` | *(generate a random secret, e.g. any long random string)* |

> ⚠️ To generate a random CRON_SECRET, go to [randomkeygen.com](https://randomkeygen.com) and copy any key from "Memorable Passwords" or "Strong Passwords".

After adding all variables, click **Deploy**.

---

## Step 6 — Configure Vercel Cron (Slack Deadline Alerts)

The app sends daily Slack alerts for upcoming deadlines at 8 AM. This is already configured in `vercel.json`.

After deployment:
1. Go to your Vercel project → **Settings** → **Cron Jobs**
2. You should see `/api/cron/deadline-alerts` running daily at 08:00
3. That's it — it runs automatically every day

---

## Done! Your app is live.

Open your Vercel domain and log in with the credentials you created in Step 3.

---

## Day-to-day Usage

### Creating a new chargeback case
1. Click **New Case** in the sidebar
2. Fill in all the transaction details from the bank email
3. Set the deadlines (important!)
4. Click **Create Case**

### Updating case status
1. Open a case
2. Use the **Status** dropdown to update it
3. Changes are logged automatically in the Audit Trail

### Sharing a case with a merchant
1. Open the case
2. Click **Share Link** — link is copied to clipboard
3. Send it to the merchant via email/WhatsApp
4. Merchant can upload evidence without logging in

### Downloading an invoice
1. Open a case
2. Mark status as **Chargedback (Lost)** — invoice auto-generates
3. Click **Download Invoice** in the Financial Settlement section

### Deducting merchant balance
1. Make sure the Merchant ID is filled in the case (edit if needed)
2. In the Financial Settlement section, click **Deduct Balance**
3. The system calls Pivot's API automatically

---

## Troubleshooting

**Can't log in?**
- Check that you created users in Supabase → Authentication → Users

**Evidence upload fails?**
- Make sure the `evidence` storage bucket was created in Supabase and is set to Public

**Slack alerts not working?**
- Check that `SLACK_WEBHOOK_URL` env var is correct in Vercel

**Balance deduction fails?**
- Check that the Merchant ID on the case matches the merchant's ID in Pivot's system
- Check `PIVOT_API_KEY` env var in Vercel

---

## Customising the Invoice Template

To customise the invoice PDF design in the future:
1. Open `lib/pdf/invoice.tsx`
2. The **styles** object at the top controls all colours and sizes
3. To add a logo: import `{ Image } from '@react-pdf/renderer'` and add `<Image src="/logo.png" style={{ width: 80 }} />` inside the `<View style={styles.header}>` section
4. The comment `TEMPLATE:` marks the specific line to change the company name
