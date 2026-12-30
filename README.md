# FinTrack Lite — Student Expense Tracker

A clean, responsive personal finance and student expense tracker built with semantic HTML5, modern CSS3, and Vanilla ES6+ JavaScript—no external frameworks or build tools required.

## Features

- **Financial Overview Dashboard** — Displays Total Income/Budget, Total Expenses, and Remaining Balance with tabular numerals and dynamic entry counts (formatted in INR via `Intl.NumberFormat('en-IN', ...)`).
- **Monthly Budget Usage Meter** — Tracks spending rate against total budget with percentage readout and status states (`Safe`, `Caution`, `Alert`).
- **Add Transaction Form** — Supports `Expense` and `Income` entries with description, amount, date, and category selection (`Food`, `Travel`, `Books & Study`, `Bills`, `Entertainment`, `Allowance`), plus inline client-side validation.
- **Expense Breakdown** — Category-wise spending summary updated dynamically as transactions change.
- **Transaction History** — Search bar, category filter, type filter (`All` / `Income` / `Expense`), empty-state messaging with a clear-filters action, and individual entry management.
- **Reset Data Confirmation** — Native `<dialog>` modal to confirm clearing all stored transactions.
- **Dark / Light Theme Toggle** — Uses `<meta name="color-scheme">` and a synchronous pre-paint script to avoid theme flashing, syncing with OS preference and saving manual selection.
- **First-Visit Starter Data** — Seeds sample transactions on first load when no saved data exists.
- **Accessibility** — Skip link, semantic landmarks, `aria-live` announcements, toast notifications, and `aria-invalid` validation feedback.

## Project Structure

```text
WE-MP-2/
├── index.html   # Semantic dashboard layout, forms, history table & reset dialog
├── style.css    # Pure CSS3 styling, light/dark color schemes & responsive grid
├── script.js    # State management, formatting, validation, filters & localStorage
└── README.md
```

## Getting Started

No build step or package installation is required.

### Option 1: Open directly
Open `index.html` in any modern web browser.

### Option 2: Run with a local static server
```bash
python3 -m http.server 8000
```
Then visit `http://localhost:8000` in your browser.

### Currency Customization
To switch from INR (`en-IN` / `INR`) to another currency such as USD (`en-US` / `USD`), update `currencyFormatter` and `dateFormatter` near the top of `script.js`.

## Browser Storage (`localStorage`)

All financial records remain private in your browser:

| Key | Purpose |
| --- | --- |
| `fintrack-transactions-v1` | JSON array of saved income and expense transactions |
| `fintrack-theme` | Saved color theme (`light` or `dark`) |

## Tech Stack

- **HTML5** — Semantic landmarks and native `<dialog>` confirmation modal
- **CSS3** — CSS Grid/Flexbox, responsive layout, and OS-aware light/dark theming
- **JavaScript (ES6+)** — `Intl.NumberFormat` / `Intl.DateTimeFormat`, client-side validation, filtering, and Web Storage API
