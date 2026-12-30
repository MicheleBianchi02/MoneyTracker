# MoneyTracker

> **A powerful, privacy-first personal finance tracker with a built-in Terminal User Interface (TUI) and a REST API backend — all running locally on your machine.**

MoneyTracker gives you complete control over your financial data. It tracks your income and expenses, converts amounts across multiple currencies using live exchange rates, and presents everything through an intuitive, keyboard-driven terminal interface. No cloud, no subscriptions — just you and your finances.

---

## Key Features

- **Interactive TUI Dashboard** — A rich, keyboard-navigable terminal interface built with [Rich](https://github.com/Textualize/rich). View your current month's transactions, balance, and totals at a glance with colour-coded income (green) and expense (red) entries.
- **Multi-Currency Support** — Log transactions in any currency you choose. MoneyTracker automatically fetches daily exchange rates from the **European Central Bank (ECB)** and converts all values to your preferred reporting currency at the historic rate of the transaction date.
- **Annual Category System** — Categories are year-specific by design, reflecting how spending habits evolve over time. Income and expense categories are hierarchical: expenses support a two-level **primary / secondary (subcategory)** structure for precise tracking.
- **Pivot-Table Reporting** — The Expense and Income tabs present data as pivot tables, with categories as rows and the 12 months as columns, including row and column totals for a complete annual overview. Subcategory visibility can be toggled for high-level or detailed breakdowns.
- **Multi-User with JWT Authentication** — Each user's data is fully isolated. The API is secured with OAuth2 Bearer tokens (JWT), ensuring that users can only ever access their own records.
- **Configurable Settings** — Personalise the app with settings for default currency, number format (e.g. `1,000.00` vs `1.000,00`), language (English, Italian, French), theme, and font size.
- **Robust Backend** — Built on **FastAPI** + **SQLite** with a clean layered architecture (domain → services → repositories), a connection pool, a background job manager, and graceful startup/shutdown lifecycle hooks.
- **Currency Validation Warnings** — If an exchange rate could not be fetched for a given transaction date, the dashboard displays a clear warning (`⚠ Some currency conversion rates are not up to date`) so you always know when a total might be approximate.

---

## Tech Stack

| Layer | Technology |
|---|---|
| **Language** | Python ≥ 3.12.3 |
| **Backend Framework** | [FastAPI](https://fastapi.tiangolo.com/) + [Uvicorn](https://www.uvicorn.org/) |
| **TUI Rendering** | [Rich](https://github.com/Textualize/rich) |
| **Database** | SQLite (via built-in `sqlite3`) |
| **Data Validation** | [Pydantic v2](https://docs.pydantic.dev/latest/) |
| **HTTP Client** | [Requests](https://requests.readthedocs.io/) |
| **Exchange Rate Source** | European Central Bank (ECB) API |
| **Authentication** | OAuth2 + JWT (Bearer tokens) |
| **Build System** | [Hatchling](https://hatch.pypa.io/) / `pyproject.toml` |
| **Testing** | [pytest](https://pytest.org/) |

---

## Installation

### Prerequisites

- Python **3.12.3** or newer
- A virtual environment (recommended)

### Steps

1. **Clone the repository:**

   ```bash
   git clone https://github.com/MicheleBianchi02/MoneyTracker.git
   cd MoneyTracker
   ```

2. **Create and activate a virtual environment:**

   ```bash
   python -m venv .venv
   source .venv/bin/activate   # On Windows: .venv\Scripts\activate
   ```

3. **Install the package in editable mode:**

   ```bash
   pip install -e .
   ```

   This installs all required dependencies, including the FastAPI/Uvicorn stack and `pytest`. After a Python upgrade, delete `.venv` and repeat steps 2 and 3.

---

## Building a Release Binary

> These steps are for **developers** who want to produce a distributable binary.
> End-users should follow the [Installing from a Binary Release](#-installing-from-a-binary-release) section below.

### Prerequisites

- The project venv must be active and all dependencies installed (`pip install -e .`)
- PyInstaller must be present in the venv (it is included as a dev dependency)

### Build

```bash
./build.sh
```

The script will:
1. Clean any previous `build/` and `dist/` directories
2. Run PyInstaller using `moneytracker.spec`
3. Produce `dist/moneytracker/` — the self-contained application directory
4. Package it into `moneytracker-linux-<arch>.tar.gz` ready for upload to a GitHub Release

---

## Installing from a Binary Release

> These steps are for **end-users** who downloaded the pre-built binary from the GitHub Releases page.

1. **Download** `moneytracker-linux-x86_64.tar.gz` (or `aarch64`) from the [Releases](../../releases) page.

2. **Extract** the bundle to a permanent location (e.g. `~/.local/` or `/opt/`):

   ```bash
   tar -xzf moneytracker-linux-x86_64.tar.gz -C ~/.local/
   ```

   This creates `~/.local/moneytracker/` containing the executable and its bundled runtime.

3. **Create a symlink** so the command is available system-wide:

   ```bash
   sudo ln -s ~/.local/moneytracker/moneytracker /usr/local/bin/moneytracker
   ```

   > **Tip:** Use `~/.local/bin/` instead of `/usr/local/bin/` if you prefer a user-only install (no `sudo` needed). Make sure `~/.local/bin` is on your `$PATH`.

4. **Run:**

   ```bash
   moneytracker --terminal
   ```

**All user data** (database, config, logs) is stored in your home directory under the standard XDG paths — never inside the installation directory. You can safely move or update the bundle without losing any data.

| Path | Contents |
|---|---|
| `~/.local/share/MoneyTracker/` | SQLite database |
| `~/.config/MoneyTracker/` | Server settings JSON |
| `~/.local/state/MoneyTracker/` | Log files |

---

## Usage

MoneyTracker can be run in two modes: the **Terminal UI (TUI)** for interactive use, or as a **REST API server** for integration with other clients.

### Run the Terminal UI (recommended)

```bash
moneytracker --terminal
```

On first launch you will be asked to choose a display mode:

| Key | Mode | Description |
|---|---|---|
| `a` | Alternate screen | Opens a clean TUI pane; your terminal history is preserved. |
| `c` | Current window | Runs the TUI inline; terminal history above it is cleared. |

You can save your preferred mode permanently when prompted.

### Run the REST API Server only

```bash
moneytracker
```

The server starts at `http://localhost:<port>` (configured in your app settings). Interactive API documentation is available at `http://localhost:<port>/docs`.

---

## Navigating the TUI

Once logged in (or after creating an account), you will land on the main menu. Use the following controls:

| Key / Input | Action |
|---|---|
| Tab labels (`1`–`5`) | Switch between Dashboard, Expenses, Income, Categories, Settings |
| Arrow keys | Navigate tables and lists |
| `Enter` | Select / confirm |
| `a` | Add a new item (transaction, category, currency) |
| `e` | Edit the selected item |
| `d` | Delete the selected item |
| `f` | Apply a filter (date range, category, currency) |
| `q` / `Ctrl+C` | Quit / go back |

> **Tip:** The Dashboard defaults to the **current month**. Use the filter (`f`) to change the date range or currency for the report.

---

## Mobile App

An Android app that uses the REST API, in [`frontend/`](frontend/): built with SvelteKit and packaged with Capacitor. At the first start it asks for the address of your [server](#server).

| Folder | Contents |
|---|---|
| `frontend/core/` | API client and calculations. No interface, so another app can reuse it |
| `frontend/mobile/` | The app |
| `frontend/desktop/` | The [PC app](#pc-app) |
| `frontend/scripts/` | Development backend and demo data |

### Setup

You need Node **24**, Google Chrome, and the Python environment from [Installation](#installation). Then install the app's packages:

```bash
cd frontend
npm ci
```

### Run it on the computer

Run each command from `frontend/`, the first two in their own terminal:

```bash
./scripts/dev-backend.sh               # backend on port 8000
npm run dev                            # app on http://localhost:5173
../.venv/bin/python scripts/seed-demo.py   # creates the user demo, password demo-pass, with data since 2010
```

The development backend has its own database in `frontend/.dev/`. It never touches your real data in `~/.local/share/MoneyTracker/`. To start from scratch, stop it and delete `frontend/.dev/`.

### Build the Android app

You also need:

- **A JDK 21**, in `~/Android/jdk-21` or in `JAVA_HOME`.
- **The Android SDK**, in `~/Android/Sdk` or in `ANDROID_HOME`, with `platform-tools`, `platforms;android-37.0` and `build-tools;36.0.0`. Android Studio can install both.
- **The signing key**, in `~/MoneyTracker-signing/`. Keep a private copy of that folder: Android accepts an update only if it is signed with the same key.

Then, from `frontend/`:

```bash
./scripts/build-apk.sh
```

The result is `frontend/dist/MoneyTracker-<version>.apk`. Before giving a new version to anyone, raise `version` in `frontend/mobile/package.json`.

To install it, open the file on the phone and allow the installation from that app, or connect the phone with USB debugging on:

```bash
~/Android/Sdk/platform-tools/adb install -r dist/MoneyTracker-0.1.0.apk
```

The app accepts only encrypted `https://` addresses. The exception is `http://localhost`, to try the app over USB: `adb reverse tcp:4174 tcp:4174` makes the [PC app](#pc-app)'s demo reachable at `http://localhost:4174`.

### Checks

```bash
npm run check       # types
npm run lint
npm test            # unit tests of core
npm run test:live   # core against the development backend
npm run test:e2e    # the app in Chrome, against the development backend
```

The last two need the development backend. `test:e2e` starts the app itself on port 4173, so stop `preview` first. The tests create their own users and delete them afterwards.

---

## Server

One program serves the Android app and the [PC app](#pc-app) in a browser. Build the PC app first, or copy its `frontend/desktop/build/` folder to the server. Then, from the main folder of the repository:

```bash
.venv/bin/python -m moneytracker.desktop --server --port 8000
```

It uses the data in `~/.local/share/MoneyTracker/` of the user who runs it, and by default it answers only on the server itself. Something in front of it must add the encryption, and pass on every address unchanged. With [Tailscale](https://tailscale.com), after turning on MagicDNS and HTTPS certificates in its admin console:

```bash
tailscale serve --bg 8000
```

The address to enter in the app is the `https://….ts.net` one printed by this command. Another proxy, such as nginx, works the same way.

The [deployment guide](docs/deployment.md) explains the whole setup of a home server: automatic start, Tailscale, access from the local network, updates and backups.

---

## PC App

A graphical app for the computer, in [`frontend/desktop/`](frontend/desktop/). It opens in your default browser, while the backend runs on the same computer. For now it is started from this repository; there is no installer yet.

### Build it

You need the same things as for the mobile app, described in [Setup](#setup). Then, from `frontend/`:

```bash
npm run build:desktop
```

Repeat this after changing the code.

### Try it with demo data

From `frontend/`, start the app on its own database, in `frontend/.dev/desktop/`. It never touches your real data:

```bash
./scripts/desktop-app.sh
```

In a second terminal, also from `frontend/`, create the user `demo` with the password `demo-pass` and transactions since 2010:

```bash
../.venv/bin/python scripts/seed-demo.py http://127.0.0.1:4174
```

The first time can take a few minutes, because the exchange rates of each year are downloaded. Run it again whenever you want the data to reach the current day: it adds only what is missing. The address can also be the one of a [server](docs/deployment.md), to give it a demo account.

Then open `http://127.0.0.1:4174`.

### Use it with your own data

This uses the same database as the terminal app, in `~/.local/share/MoneyTracker/`. Close the terminal app and make a copy first:

```bash
cp -a ~/.local/share/MoneyTracker ~/MoneyTracker-backup
```

Then, from the main folder of the repository:

```bash
.venv/bin/python -m moneytracker.desktop
```

The browser opens on its own. Log in with the username and password you use in the terminal app.

- Closing the tab doesn't stop the app. Choose **Quit** in the side bar for that.
- Starting it again while it runs only opens the browser.
- Press `?` in the app to see the keyboard shortcuts.

### Checks

`npm run check`, `npm run lint` and `npm test` cover the PC app too. The browser tests build the app and start it on port 4174, so stop `desktop-app.sh` first:

```bash
npm run test:e2e -w desktop
```

They need an internet connection, because the first start downloads the list of currencies.

---

## Documentation

Additional documentation is available in the [`docs/`](docs/) directory:

- [`app_guide.md`](docs/app_guide.md) — Core concepts (Annual Categories, Multi-Currency), practical workflows, and frontend implementation insights derived from the TUI.
- [`API_docs.md`](docs/API_docs.md) — Detailed REST API reference for every endpoint.
- [`Domain.md`](docs/Domain.md) — Design notes on the domain model, exchange rate strategy, and category lifecycle.
- [`deployment.md`](docs/deployment.md) — How to install the server on Linux or in a Proxmox container, and reach it with Tailscale or from the local network.
- [`openapi.json`](docs/openapi.json) — Machine-readable OpenAPI 3.x specification (importable into Postman, Insomnia, etc.).

---

## Roadmap

The following improvements and new features are planned for future releases.

### Performance & Infrastructure

- [ ] **Rewrite performance-critical core in C** — Offload hot paths such as currency conversion and summary-table aggregation to a C extension (via `ctypes` or a Python C extension module) to significantly speed up pivot-table generation for large datasets.
- [ ] **Rename the application** — Choose and adopt a final product name across all files, configuration, and documentation.

### New Features

- [ ] **Net worth tracking** — Add backend support for asset and liability accounts (savings, investments, loans, property) to calculate and display a real-time net worth alongside the existing income/expense tracking.
- [ ] **Budgeting** — Define monthly or annual spending targets per category. Track progress against budgets in the dashboard and surface warnings when a category is approaching or has exceeded its limit.
- [x] **Dedicated frontend** — The [mobile app](#mobile-app) and the [PC app](#pc-app), which use the existing REST API.
- [ ] **PC app installer** — A single download with an icon in the applications menu, without needing Python, Node or a terminal.
- [ ] **Recurring transactions** — Define fixed periodic entries (e.g. monthly rent, annual subscriptions, regular salary) that are auto-logged on schedule, eliminating repetitive manual entry.
- [ ] **CSV / bank statement import** — Allow users to import transactions directly from CSV or OFX exports provided by their bank, lowering the barrier to entry for users migrating from spreadsheets or other tools.
- [ ] **Data export** — Export filtered transactions and summary reports to CSV or JSON for external analysis, backup, or migration.

---

## Contributing

Contributions are welcome! Here is how to get started:

1. **Fork** the repository and create your branch from `main`:
   ```bash
   git checkout -b feature/your-feature-name
   ```
2. **Make your changes** and ensure all tests pass:
   ```bash
   pytest
   ```
3. **Commit** your changes with a clear, descriptive message.
4. **Open a Pull Request** against `main`, describing what you changed and why.

Please follow the existing code style and add tests for any new functionality.

---

## License

This project is licensed under the **GNU General Public License v3.0 or later**.
See the [`LICENSE.txt`](LICENSE.txt) file for the full licence text.

---
