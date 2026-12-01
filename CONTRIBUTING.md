# Contributing

Thanks for helping build the Filecoin Pin demo! This document captures the preferred project layout, integration points for [`filecoin-pin`](https://github.com/filecoin-project/filecoin-pin), and day-to-day conventions.

## Local Setup

### 1. Install Dependencies

```bash
npm install
```

### 2. Browser Wallet Authentication

The app uses the connected browser wallet and defaults to Filecoin Mainnet on first visit. The current interface does not expose a network selector. Internal wallet/network scoping and Calibration support remain covered by unit tests. On startup, a saved Calibration preference is migrated to Mainnet. This does not delete testnet data or automatically switch the connected wallet’s chain. It does not use deployment private keys or a shared session key.

Connect an Ethereum-compatible browser wallet. Reloads silently restore the selected wallet's existing permission or WalletConnect session; they never initiate a new account-access prompt, network switch or QR pairing. Explicit Disconnect disables automatic reconnection. In Wallet setup, authorize a browser session with an explicit lifetime. New sessions request only three Warm Storage permissions: create data sets, add pieces, and schedule piece removals. Revocation also clears the termination permission granted by older versions. Renewing a session does not remove previously granted termination permission; it must be revoked or allowed to expire. Deposit USDFC and approve storage payments separately with the owner wallet. Session keys are saved before requesting authorization so a submitted transaction cannot leave the browser without its key. A definite wallet rejection restores the previous session, or removes a newly created draft, provided another tab has not replaced it. Unknown submission outcomes retain the key for recovery; the session UI shows an expiry and renewal/revocation actions only after chain validation succeeds.

WalletConnect defaults to Beck’s registered public project ID. To override it, copy [`.env.example`](.env.example) to `.env.local`, set `VITE_WALLETCONNECT_PROJECT_ID`, then restart Vite. The remote provider and QR modal are loaded for explicit pairing or restoration of a previously selected WalletConnect session by [`wallet-connect.ts`](src/lib/filecoin-pin/wallet-connect.ts). Injected and remote wallets share the same session authorization and wallet/network isolation.

Session credentials are encrypted in IndexedDB using a non-exportable AES-GCM wrapping key. File caches contain metadata and operation checkpoints only. Scripts running on the same origin can still use stored credentials; encryption does not protect against a compromised application origin.

### 3. Funds and development testing

The default app uses Mainnet, where operations spend real FIL and USDFC. The mocked unit and browser checks do not need tokens or submit live transactions. Calibration is retained internally for development. Using it requires a source-level configuration change; there is no network selector in the current UI. Calibration test tokens are available from:

- **Test FIL** - For transaction gas fees
  - Get from: [Filecoin Calibration Faucet](https://faucet.calibnet.chainsafe-fil.io/funds.html)

- **Test USDFC** - For storage payments (USD stablecoin backed by FIL)
  - Get from: [USDFC Faucet](https://forest-explorer.chainsafe.dev/faucet/calibnet_usdfc)

### 4. Run the Development Server

```bash
npm run dev
```

Visit `http://localhost:5173` to see the app.

### 5. Code Quality

Before opening a PR, run:

```bash
npm run lint       # Check for issues
npm run lint:fix   # Auto-fix formatting and linting
npm run test       # Unit and regression tests
npm run build      # Type check and production build
```

## Source Layout

This demo follows a simple structure that separates core logic from UI components.

### Core [`filecoin-pin`](https://github.com/filecoin-project/filecoin-pin) Integration

The main logic demonstrating `filecoin-pin` usage:

- **[`src/hooks/use-filecoin-upload.ts`](src/hooks/use-filecoin-upload.ts)** - Core upload hook showing how to use `filecoin-pin` to upload files to Filecoin with progress tracking.
- **[`src/context/filecoin-pin-provider.tsx`](src/context/filecoin-pin-provider.tsx)** - React context that initializes and exposes the Synapse client, manages wallet state.
- **[`src/lib/filecoin-pin/`](src/lib/filecoin-pin/)** - Connected-wallet configuration and Synapse clients.
  - [`config.ts`](src/lib/filecoin-pin/config.ts) - Default network and session lifetime.
  - [`synapse.ts`](src/lib/filecoin-pin/synapse.ts) - Integration types and application source.
  - [`wallet.ts`](src/lib/filecoin-pin/wallet.ts) - Helper functions for fetching and formatting wallet data.
- **[`src/lib/local-storage/`](src/lib/local-storage/)** - Browser localStorage utilities.
  - [`data-set.ts`](src/lib/local-storage/data-set.ts) - Stores and retrieves data set IDs scoped by wallet address.

### Browser Drive

- [`src/context/chain-provider.tsx`](src/context/chain-provider.tsx) — wagmi connector registry and TanStack Query cache.
- [`src/context/browser-wallet-provider.tsx`](src/context/browser-wallet-provider.tsx) — wagmi connection adapter, session authorization and revocation. Synapse React resolves owner signing clients; the lazy WalletConnect transport retains namespace account normalization.
- [`src/lib/filecoin-pin/drive-api.ts`](src/lib/filecoin-pin/drive-api.ts) — wallet-scoped indexed file discovery, scheduled-removal checks, and additive cache reconciliation.
- [`src/lib/filecoin-pin/file-size.ts`](src/lib/filecoin-pin/file-size.ts) — optional bounded root-block reads for original-file sizes, with CID verification and two concurrent workers.
- [`src/lib/filecoin-pin/drive-metadata.ts`](src/lib/filecoin-pin/drive-metadata.ts) — UTF-8 limits for immutable upload names and paths.
- [`src/lib/filecoin-pin/browser-wallet.ts`](src/lib/filecoin-pin/browser-wallet.ts) — owner and session clients with chain permission validation.
- [`src/context/upload-tasks-context.tsx`](src/context/upload-tasks-context.tsx) — independent upload workers, early stored-file checkpoints and per-file progress.
- [`src/hooks/use-upload-recovery.ts`](src/hooks/use-upload-recovery.ts) — bounded read-only recovery of saved provider operations, with task locks to exclude live workers in other tabs.
- [`src/hooks/use-file-deletion.ts`](src/hooks/use-file-deletion.ts) — deletion operation state, permission checks, content locks and durable directory checkpoints. Different content and storage copies can be deleted concurrently; only identical content is mutually excluded. Each copy persists its hash and confirmation independently; a failed copy does not stop other copies. The wallet stays locked until all local deletion tasks finish. Unsubmitted work does not automatically resume after reload; submitted transaction checkpoints remain available for continuation. `planDeletion` in [`delete.ts`](src/lib/filecoin-pin/delete.ts) computes active aliases and resumable checkpoints without side effects.
- [`src/hooks/use-deletion-recovery.ts`](src/hooks/use-deletion-recovery.ts) — read-only recovery of saved pending deletion receipts without session authorization. Checks run every 30 seconds for up to ten minutes per observed transaction in the current view; reloading restarts this window, and foreground resume permits a further check. Two content groups are checked at a time, active content locks are skipped, and no deletion is submitted automatically. Manual continuation stays disabled throughout the automatic-check window, including time between polls, and until an in-flight check finishes. Unconfirmed submissions remain `Deletion pending` after the window expires; missing submissions or remaining batches are `Deletion incomplete`. Errors are cleared once every copy of the content is scheduled.
- [`src/hooks/use-wallet-transaction.ts`](src/hooks/use-wallet-transaction.ts) — bounded confirmation recovery for owner-wallet transactions, with foreground/manual status refresh and wallet/network-scoped pending hashes.
- [`src/lib/filecoin-pin/transaction-receipt.ts`](src/lib/filecoin-pin/transaction-receipt.ts) — receipt recovery using a persisted Filecoin message CID and Lotus `StateSearchMsg` with a 120-epoch lookback; ordinary Ethereum receipts and session-permission reconciliation remain available. Deletion confirmation shares this resolver before waiting and after a receipt-wait failure, retaining message CIDs and successful replacement hashes in per-copy checkpoints.
- [`src/lib/local-storage/session-vault.ts`](src/lib/local-storage/session-vault.ts) — encrypted browser session persistence using idb-keyval, with short key-mutation locks, revision-guarded revocation and cross-tab/foreground synchronization.
- [`src/lib/local-storage/drive-directory.ts`](src/lib/local-storage/drive-directory.ts) — path normalization and deriving the folder tree from file records.
- [`src/lib/local-storage/directory-store.ts`](src/lib/local-storage/directory-store.ts) — short per-wallet/network Web Locks, directory notifications and recovery of unsaved local mutations. All live file and checkpoint changes must use this shared persistence path; never save a captured React history array over the directory.
- [`src/components/drive/`](src/components/drive/) — wallet setup, file table, folder navigation and file details.
- [`src/lib/filecoin-pin/download.ts`](src/lib/filecoin-pin/download.ts) and [`delete.ts`](src/lib/filecoin-pin/delete.ts) — original-file retrieval and resumable scheduling of removals.
- [`src/lib/filecoin-pin/content-lock.ts`](src/lib/filecoin-pin/content-lock.ts) — cross-tab content operation locks, held through upload directory persistence. Missing-root deletions use an exclusive wallet/network lock; normal operations share that lock and exclusively lock their root CID.
- [`src/lib/filecoin-pin/upload-input.ts`](src/lib/filecoin-pin/upload-input.ts) — content-based CAR import or ordinary UnixFS packing; CAR roots and original archive download mode remain in the directory.
- [`src/components/drive/storage-runway.tsx`](src/components/drive/storage-runway.tsx) — lazy SDK runway display in wallet setup, using Filecoin Pay Console’s duration convention.
- [`src/lib/filecoin-pin/upload-funding.ts`](src/lib/filecoin-pin/upload-funding.ts) — read-only funding quotes for the exact storage contexts used by an upload.

To run the mocked browser checks, start `npm run dev`, install Chromium with `npx playwright install chromium`, then run `npm run test:drive`. On a machine with Chrome installed, use `PLAYWRIGHT_CHANNEL=chrome npm run test:drive`. The checks mock wallet requests and external RPCs and do not submit transactions to a live network. They also open two pages in one browser context to exercise native Web Locks, concurrent file-cache writes, same-content upload/deletion exclusion, storage events and rereading missed changes on resume. Mobile viewport checks cover layout, not physical-device browser compatibility.

To exercise the WalletConnect UI without a live relay, use the running dev server and run `DRIVE_TEST_WALLETCONNECT=1 npm run test:drive`. This replaces the remote SDK with a mock and checks lazy loading, pairing parameters, authorization, Mainnet session restoration, account isolation and disconnect. Use `DRIVE_TEST_URL` if the dev server is on another port. A real project ID and a Filecoin-compatible mobile wallet are required for live QR pairing validation.

Theme colors for foreground, surface, accent, links and status tones live in [`src/index.css`](src/index.css). Use semantic colors for text and icons; white text is reserved for filled buttons whose contrast is checked. With `npm run dev` running, `PLAYWRIGHT_CHANNEL=chrome npm run test:drive:theme` renders shared components and the actual landing page, console and details in both themes. It checks normal, focused and hovered text at 4.5:1 (3:1 for large text) and icons at 3:1; disabled controls are exempt.

### Supporting Hooks

- [`src/hooks/use-data-set-manager.ts`](src/hooks/use-data-set-manager.ts) - Manages data set lifecycle (creation, localStorage persistence, storage context).
- [`src/hooks/use-dataset-pieces.ts`](src/hooks/use-dataset-pieces.ts) - Fetches and displays uploaded pieces from a data set.

### UI Components

- [`src/components/upload/`](src/components/upload/) - Drag-and-drop zone and progress display UI.
- [`src/components/layout/`](src/components/layout/) - Drive content layout and upload orchestration.
- [`src/components/file-picker/`](src/components/file-picker/) - File selection UI with drag-and-drop support.
- [`src/components/ui/`](src/components/ui/) - Reusable UI components (buttons, cards, badges, etc.).
- [`src/app.tsx`](src/app.tsx) - Top-level shell.
- [`src/main.tsx`](src/main.tsx) - React entry point and provider registration.

Keep UI-only concerns inside [`src/components/`](src/components/) and use the hooks above to consume Filecoin data.

## Coding Guidelines

- TypeScript, React, and Vite defaults apply. Prefer functional components and hooks.
- Use Biome (`npm run lint` / `npm run lint:fix`) for formatting and linting.
- Keep comments concise; favor self-documenting code when possible.
- When adding hooks or context, provide minimal unit tests or storybook-like examples once testing scaffolding is in place.

## Commit Messages

This project uses [Conventional Commits](https://www.conventionalcommits.org/) for all commit messages and PR titles.

**Format:** `<type>: <description>`

**Common types:**

- `feat:` - New feature
- `fix:` - Bug fix
- `docs:` - Documentation changes
- `refactor:` - Code refactoring (no behavior change)
- `test:` - Adding or updating tests
- `chore:` - Maintenance tasks, dependency updates

**Examples:**

```
feat: add drag-and-drop file upload support
fix: correct IPNI indexing verification logic
docs: update README with deployment instructions
refactor: simplify wallet initialization flow
```

## Pull Requests

- Target `staging` for all normal PRs. See the [release process](docs/RELEASE.md)
  for staging validation, promotion to `main`, deployment setup and emergency fixes.
- Use conventional commit format for your PR title (see above).
- Reference the GitHub issue in the PR description.
- Include screenshots or terminal output for user-facing changes or CLI flows.
- Ensure new directories and files adhere to the structure above so future contributors can quickly navigate Filecoin integration points.

### Folder uploads

Directory uploads use `label: "<name>/"`, alongside `path` and the SDK-added `ipfsRootCID`, to stay within three piece metadata keys. Strip only a valid directory marker on discovery; never add it to payload names or displayed paths. Uploaded directory names have a 95-byte UTF-8 limit to leave room for `/`; file names and upload paths retain 96 bytes. Historical encrypted records without a marker remain unclassified; do not read whole uploads just to guess their type.

The browser folder picker uses `filecoin-pin/core/unixfs`'s `createCarFromFileList` to pack relative paths into one UnixFS directory and one CAR. The browser cannot select empty folders. The 200 MB browser limit applies to both selected bytes and the packed CAR.

Organizing folders group independent uploads using path metadata and remain navigable in Drive. Uploaded folders are immutable storage units shown as single items. Drive opens their details; Preview and Share open the external viewer, and Download retrieves the complete folder as a ZIP. There is no internal uploaded-folder browser, child selection, or directory listing cache. Known name collisions are rejected before upload; historical records remain separate by record ID.

[`ipfs-content.ts`](src/lib/filecoin-pin/ipfs-content.ts) verifies bounded provider block reads for metadata and legacy retrieval. [`directory.ts`](src/lib/filecoin-pin/directory.ts) traverses UnixFS only to create downloaded ZIPs with `fflate`. These are integration helpers, not a second implementation of UnixFS packing.

### Wallet setup guidance

At the top of the wallet drawer, the app highlights one next step at a time: gas funds, browser authorization, storage deposit, or payment approval. Guidance buttons scroll to and focus the relevant controls; they never select consent or submit wallet transactions. The target briefly highlights unless reduced motion is requested. Pending wallet requests and transactions suppress additional setup actions, while failed balance/configuration reads offer a retry. Once all prerequisites pass, the drawer offers Continue to upload.

### Batch operations

Selecting multiple files creates independent uploads. Transfers run one at a time; after a provider acknowledges receipt and the checkpoint is saved, the next file can transfer while earlier files await confirmation. Users can add files during a transfer and cancel waiting uploads. Source bytes remain in memory: reloading interrupts uploads that have not started, and the original files must be selected again.

File-list selection supports batch deletion of stored records, including whole uploaded folders. Organizing folders are not recursively deleted. Identical content is grouped into one deletion task, and the confirmation lists all affected records. Different content can be deleted concurrently using the existing per-content locks.
