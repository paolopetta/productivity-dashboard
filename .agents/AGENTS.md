# AGENTS.md - Rules and Instructions for AI Coding Agents

This repository contains a Single Page Application (SPA) Productivity Dashboard for tracking daily completed tasks synced from a public Google Sheets CSV export.

## Architecture Overview
- **Core Technology**: Vanilla HTML5, Vanilla JavaScript (ES6+), Vanilla CSS + Tailwind CSS (via CDN).
- **Data Source**: Google Sheets public CSV export URL (`https://docs.google.com/spreadsheets/d/ID/gviz/tq?tqx=out:csv` or `https://docs.google.com/spreadsheets/d/ID/export?format=csv`).
- **Data Processing Libraries**:
  - `PapaParse`: Client-side CSV parsing with automatic delimiter detection (`,` / `;` / `\t`) and header cleanup.
  - `Chart.js`: Daily task completion trend visualizations (Bar / Line charts).
- **Serverless Integration**: Netlify Serverless Functions (`netlify/functions/get-csv.js`) and `netlify.toml` redirects for bypassing CORS in local or production deployments.

---

## Data Schema
The Google Sheet columns strictly follow this structure:
1. **Colonna 1 (Indice 0)**: `Data` (e.g. `24/07/2026`, `2026-07-24`, or `24 lug 2026, 10:49`)
2. **Colonna 2 (Indice 1)**: `Titolo` (e.g. `Implementazione OAuth2`)
3. **Colonna 3 (Indice 2)**: `Priorità` (`Alta`, `Media`, `Bassa`)
4. **Colonna 4 (Indice 3)**: `Tipo` (e.g. `Lavoro`, `Personale`, `Manutenzione`, `Studio`, `Design`)

### Crucial Parsing Rules
- **Date Normalization**: Dates MUST be normalized using local timezone parsing (`YYYY-MM-DD`) to avoid UTC shifts (e.g., retroceding by one day in European timezones like CET/CEST).
- **Header vs. Positional Mapping**: Map columns primarily by header name clean match (`cleanK.includes('titolo')`, etc.), with strict fallback to exact column order (`Col 0 = Data`, `Col 1 = Titolo`, `Col 2 = Priorità`, `Col 3 = Tipo`).
- **Delimiter Auto-Detection**: PapaParse must be configured to auto-detect `,`, `;`, and `\t` delimiters, removing UTF-8 BOM (`\uFEFF`) and outer quotes from string values.

---

## UI & Design System Guidelines
1. **Mobile First & Compact Layout**:
   - The top KPI cards strip MUST remain ultra-compact (`grid-cols-4`, minimal padding `p-1.5`) on mobile devices.
   - Headers MUST NOT be fixed (`sticky top-0`) to preserve vertical screen space on mobile.
   - The weekly Kanban view (`#weeklyDaysGrid`) must support horizontal scrolling and automatically scroll to the **OGGI (Today)** card on load.
   - The `OGGI` badge MUST be rendered vertically **above** the day name and number inside the weekly Kanban card header.
2. **Design Aesthetics**:
   - High-contrast sleek dark mode (`bg-slate-950`, curated HSL/indigo/emerald glow accents).
   - Dynamic badges per task category (`getTypeBadge`) and priority (`getPriorityBadge`).

---

## Verification & Execution Steps
- Always run/verify changes using `live-server` or `netlify dev`.
- Ensure non-blocking async operations: skeleton loaders and fetch spinners must be cleared promptly (`showLoading(false)`) within 1.5s maximum to avoid blocking the user UI.
