# ForgePress Frontend (Next.js 15 + React 19 + Tailwind CSS + TypeScript)

Boutique-industrial web-to-print storefront, constrained in-browser artwork designer, customer portal, and administrator production console for the **ForgePress Printworks** platform (Digital Heroes Level 2 PRD).

## Key Surfaces
- **Storefront (`/`)**: Equal-weight 6-division product hub, live instant-price calculator with volume breaks & VAT, real-work gallery preview, and 6-stage pipeline overview.
- **Configurator & Constrained Designer (`/configure/[slug]`)**: Dynamic mm sizing with `-/+` steppers, material & orientation selector, safe-zone constrained editor (bleed/trim/safe guides, shrink-to-fit, logo upload), finished artwork upload (`PDF/SVG/AI/PNG`), CSV variable-data merge with live row preview, Save Quote, and Checkout.
- **Customer Dashboard (`/dashboard`)**: Profile & alerts, Order history with 6-stage tracker, Active proofs (`v1/v2` approval gate, change requests, revisions, audit logs), Saved designs vault with Preflight score, 1-Click Reorder, and downloadable PDF invoices.
- **Administrator Production Console (`/admin`)**: Searchable/filterable 6-stage job queue, ready-for-production lock/unlock indicators, 300 DPI PDF/PNG/CSV downloads & regeneration, product parameter manager, user role management, reports/analytics, Xero CSV/JSON export, completed archive, and email logs.

## Local Development
```bash
cp .env.example .env.local
# Fill NEXT_PUBLIC_API_URL, NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY
npm install
npm run dev
# Runs at http://localhost:3000
```

## Vercel Deployment (Standalone Repo)
1. Import this repository into your **new Vercel account** (Root Directory: `.`).
2. Add Environment Variables:
   - `NEXT_PUBLIC_API_URL` (your deployed Backend Vercel URL)
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - `NEXT_PUBLIC_CURRENCY_CODE=GBP`
   - `NEXT_PUBLIC_CURRENCY_SYMBOL=£`
   - `NEXT_PUBLIC_VAT_RATE=0.20`
3. Deploy!
