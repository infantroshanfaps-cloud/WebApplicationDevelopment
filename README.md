WEBISTE DEPLOYMENT LINK :- https://infantroshanfaps-cloud.github.io/WebApplicationDevelopment/

# Savings Goal Visualizer

A zero-dependency interactive web application for tracking savings goals, modeling compound growth, and simulating "what-if" scenarios.

## Features

- **Portfolio KPI Dashboard**: Total saved, total targets, overall completion %, monthly savings rate, and completed goal count.
- **Multi-Goal Management**: Create, edit, delete, search, filter (All / In Progress / Completed), and sort goals by priority, progress, target date, or remaining amount.
- **Target Date Monthly Calculator**: Enter a target date and auto-calculate the exact monthly contribution needed (accounting for compound APY).
- **Interactive SVG Visualizations**:
  - **Circular Progress Ring** with 25% / 50% / 75% / 100% milestone badges.
  - **Projected Growth Timeline** comparing compound balance vs. principal contributions vs. target line, with hover crosshair & tooltip and an optional **2.5% inflation-adjusted** toggle.
  - **Savings Allocation Donut Chart** showing how your saved funds are distributed across goals.
- **What-If Simulator**: Adjust monthly contribution, annual yield (APY), and one-time lump-sum boost sliders to see real-time timeline impact, then apply changes directly to the goal.
- **Contribution History**: Log deposits and withdrawals with dates and notes; remove entries with automatic balance recalculation.
- **Persistence & Portability**: Auto-saves to `localStorage`, supports 7 currencies (`USD`, `EUR`, `GBP`, `INR`, `JPY`, `CAD`, `AUD`), Dark/Light theme toggle, JSON backup export/import, and CSV export.

## How to Run

Open `index.html` directly in any modern web browser (no build step or server required).

## Project Structure

- `index.html` — Application layout and modals
- `styles.css` — Dark/Light theme design system and responsive layout
- `src/finance.js` — Compound interest projection and target-date solver
- `src/storage.js` — `localStorage` persistence, demo data, JSON/CSV export
- `src/charts.js` — Custom interactive SVG charts (progress ring, allocation donut, growth timeline)
- `src/app.js` — UI state management and event handlers
