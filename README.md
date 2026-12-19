# JeevanCare AI

A multilingual, WCAG 2.2 AA–accessible healthcare navigation and verified facility registry platform for India.

## Core Principles

- **Zero Fake Data**: Verified hospitals, doctors, bed counts, blood stock, and health camps start empty until self-registered and approved by a Platform Admin. Missing or stale (>120 min) bed telemetry reports explicitly as unavailable or stale with manual phone fallback.
- **Live Google Maps Discovery**: Nearby hospitals, doctors/clinics, pharmacies, dentists, and physiotherapists load live from **Google Maps Platform Places API (New)** using GPS or city autocomplete. Google listings are clearly separated from JeevanCare-verified registry entries.
- **Clinical Safety & DPDP Act 2023 Alignment**:
  - **AI Saathi** provides healthcare navigation only — it never diagnoses illness or prescribes medications.
  - Hard deterministic red-flag escalation routes emergencies directly to **India 112** (English, Hindi, Marathi).
  - **Prescription OCR Reader** strictly generates `unverified_ocr_draft` text for patient review and never infers dosages.
  - Only verified doctors can issue signed prescriptions.
  - Users can grant and revoke granular **DPDP Act 2023** consent categories inside **Portals**, with immutable server-side audit logging.
- **Accessibility & 10 Indian Languages**:
  - First-login language gate supporting `en, hi, mr, gu, ta, te, kn, bn, ml, pa`.
  - **Blind / Low-Vision Mode**: High-contrast styling paired with Web Speech TTS announcements.
  - **Hearing-Impaired Mode**: Live visible caption strip synced to interface actions and assistant responses.

## Architecture

- **Frontend**: React 19 + TypeScript + Vite + Tailwind CSS v4 + `@vis.gl/react-google-maps`
- **Backend**: Express + TypeScript (`server.ts`) mounting Vite middleware in development
- **AI**: Server-side `@google/genai` Interactions API (`gemini-helium`, `store: false`) for `/api/saathi/ask` and multimodal `/api/ocr/prescription-draft`
- **Auth**: `scrypt` password hashing with HMAC-SHA256 bearer session tokens across 11 healthcare roles
- **Persistence**: Local JSON disk store (`data/jeevancare_store.json`) for JeevanCare registry, consent, audit logs, camps, vitals, and verified clinical records. Google Maps Content is never stored or cached.

## Environment Variables

Copy `.env.example` to `.env` and configure:

- `GEMINI_API_KEY` — Server-side Gemini API key (never exposed to the client)
- `VITE_GOOGLE_MAPS_API_KEY` — Google Maps Platform JavaScript & Places API (New) browser key (restrict by HTTP referrer and designated APIs in Google Cloud Console)
- `SESSION_SECRET` — Secret used to sign HMAC-SHA256 session tokens
- `APP_URL` — Public URL of the deployed service

## Local Development

```bash
npm install
npm run dev
```

The server listens on port `3000`.

## Production Build & Start

```bash
npm run build
npm start
```

## Notes on Safety & Compliance

Google Maps Platform is used strictly for general facility discovery and directions—not emergency dispatch or storing patient medical records. Emergency actions route directly to India's official **112** service.
