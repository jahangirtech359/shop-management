# KHAN STORE — Smart Shop Management System

Full-stack retail POS billing, Code 128 barcode generation & A4 label printing, inventory control, Paytm POS reconciliation, returns, expenses, and financial reporting powered by React, TypeScript, Tailwind CSS, and Supabase.

## Prerequisites

- Node.js 20+
- A Supabase project with the schema, RLS policies, RPC functions, `store-assets` storage bucket, and `create-staff-user` Edge Function deployed.

## Run Locally

1. Install dependencies:
   ```bash
   npm install
   ```
2. Copy `.env.example` to `.env.local` and set your Supabase credentials:
   ```env
   VITE_SUPABASE_URL="https://your-project-ref.supabase.co"
   VITE_SUPABASE_PUBLISHABLE_KEY="sb_publishable_your_publishable_key"
   ```
3. Start the development server:
   ```bash
   npm run dev
   ```
4. Open http://localhost:3000/ and use **Setup Admin** on first launch to create your administrator account.

## Available Scripts

- `npm run dev` — Start Vite dev server on port 3000
- `npm run build` — Build production bundle into `dist/`
- `npm run preview` — Preview production build locally
- `npm run lint` — Run TypeScript type check (`tsc --noEmit`)
