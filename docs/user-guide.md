# User guide

Filecoin Drive connects your wallet to browser-based file storage. See the [README](../README.md) for local setup and the [architecture notes](architecture.md) for implementation details.

## Connect a wallet

Open **Drive** from the landing page, then choose **Connect wallet** or **WalletConnect**.

Drive defaults to **Filecoin Mainnet**. The current interface does not offer a network selector. Wallet sessions, datasets, files and folders remain scoped by chain ID and wallet address internally. No shared deployment wallet or private key is required.

Disconnecting a WalletConnect wallet also ends its remote connection session. Your wallet must support Filecoin Mainnet's EVM network and transaction requests.

After a successful connection, the app remembers the chosen wallet type (and the injected wallet's stable discovery ID when available). On reload it silently restores an already authorized injected account, or reuses a valid WalletConnect session approved for the selected network. It does not automatically request account access, switch wallet networks, or start QR pairing. Locked wallets, expired WalletConnect sessions, or unavailable providers return to explicit Connect. An expired storage authorization requires renewal in Wallet setup, independently of the wallet connection. Disconnect clears this reconnect preference; it does not clear the directory or revoke the storage session key.

### Returning from pin.filecoin.cloud

When you first open Drive at `drive.filecoin.io`, reconnect the **same wallet**. Drive looks up indexed files and folders for that account. Recent uploads can take time to appear.

Open [pin.filecoin.cloud](https://pin.filecoin.cloud/) in the **same browser profile on the same device** for details saved only there and for pending uploads or deletions. Keep any active upload tab open. Check pending work there before retrying it on either site. Clearing site data can remove local records.

Each address has its own wallet connection and browser authorization. Follow **Wallet setup** on the new site when needed. You do not need to move stored files or replace existing share links.

## Authorize and fund storage

1. Connect a wallet compatible with Filecoin Mainnet.
2. Choose a session lifetime of 1, 7 or 30 days and review its permissions. New browser authorizations can create datasets, upload pieces and schedule piece removals. Service termination is not requested. Authorize it with your wallet.
3. Deposit USDFC into Filecoin Pay and approve Warm Storage payments if needed. Payment approval uses unlimited rate and lockup allowances and requires explicit consent. These setup actions require owner-wallet confirmations.
4. Choose **Add encryption key** in Wallet setup and approve the owner-wallet signature requests. This gives the browser encryption access to your group of files. Only sign these requests on trusted apps; another app receiving the same signature can derive the same encryption key.
5. Upload files with the session key. Before sending file bytes, the app checks chain permissions and obtains a read-only funding quote for the actual selected storage copies, including dataset creation, operation fees and lockups. If more funds are needed, it displays the additional USDFC amount; deposits and payment approvals remain separate owner-wallet actions. Reauthorize expired or revoked sessions in Wallet setup.

The Wallet and Storage panel shows **Runway**, the estimated time before a top-up is needed at the account’s current recurring payment rate. It excludes locked reserves and covers the wallet’s USDFC Filecoin Pay account, including other services billed there. Accounts with no recurring spend show **No recurring charges**. This is an estimate, not a file retention guarantee. A failed runway read does not block funding or uploads. **Refresh balances** also refreshes the visible estimate.

You can revoke this browser’s storage key in Wallet setup or manage authorizations in Filecoin Pay Console. Disconnecting does not revoke the storage key. New sessions do not request service termination permission; revocation also clears that permission from older sessions. Renewing a session does not remove older grants.

## Upload files

Selecting several files creates independent uploads. Transfers run one at a time; after a provider receipt is saved, the next file can transfer while earlier files await confirmation. You can add files during a transfer and cancel waiting uploads. Reloading loses the in-memory source files for uploads that have not started.

Choose **Upload**, select files and an upload location, then start the upload. **Encrypt upload (private)** is on by default each time you open the panel. Set up your encryption key before entering the upload panel. Then turn the switch off to upload public files or folders. Anyone with the CID can read public content, and public files cannot be made private later. This choice applies to the selected batch and is preserved when retrying or continuing an upload. Each ordinary upload targets two copies on different providers, but may finish with fewer copies if a provider fails. Check the confirmed copy count in the file list.

Keep the tab open while uploads are running. **Stored** means at least one copy is confirmed; other copies may still be processing. Preview waits for indexing availability. Encrypted Share can prepare a link from a stored copy before indexing finishes and warns when the viewer may not yet retrieve it.

### Names and upload location

Drive checks two values separately before starting an upload:

- **Upload name**: the name of the selected file, including its extension, or the name of the selected folder. Maximum: **96 UTF-8 bytes** for files, **95 UTF-8 bytes** for uploaded folders.
- **Upload location**: the destination path entered in the upload panel, including `/` separators. Maximum: **96 UTF-8 bytes** after path normalization. Leave it empty to upload directly under **My Drive**.

For example, upload the folder `photos` into **Upload location** `trips/2026`. Drive checks `photos` and `trips/2026` separately. The resulting location is `My Drive → trips → 2026 → photos`, but that combined path is not the value checked against either limit. A file such as `photos/day-1/beach.jpg` inside the selected folder is part of its contents; its child path is not subject to these two metadata limits.

`trips/2026` organizes separate uploads in Drive. The uploaded `photos` folder is stored as one unit, with its internal files and folders preserved. See [Folders and search](#folders-and-search) for how these behave.

UTF-8 bytes are not the same as characters: English letters and digits normally take one byte each, while a Chinese character commonly takes three. Rename the selected file or folder, or shorten **Upload location**, if its value is too long. Private upload contents are encrypted in the browser before storage. Names, upload paths, sizes, content identifiers and storage metadata remain public. Unencrypted uploads are marked **Public**.

## Folders and search

The folder sidebar shows **My Drive** as the root, with nested paths derived from visible files. Choose a folder path in the upload panel; deleting all files under a path removes that path from the tree.

Choose **Folder** in the upload panel to store an entire folder as one upload, using the selected privacy setting. Nested paths are preserved. Drive treats the upload as a single item: open its details, download it as a ZIP, or use Preview and Share to open the external viewer. Its contents are not browsed within Drive. The browser picker omits empty folders; selected content and the packed CAR must each fit the 200 MB browser limit. ZIP downloads are limited to 200 MB of extracted content and 10,000 entries, counting files and directories, including the root.

An organizing folder groups independent uploads through their Upload location. It remains navigable in Drive. An uploaded folder is an immutable storage unit; its files cannot be added, renamed or deleted individually. Delete the whole uploaded folder from its details to remove its storage copies. Known name collisions are rejected before upload.

**Search file list** matches names and paths in the wallet’s file records. It does not search inside uploaded folders. Opening Upload from an organizing folder pre-fills its current path.

## Downloads, previews and sharing

Use **Download** to retrieve the original file from a recorded storage provider. Encrypted uploads are decrypted in your browser using the saved encryption credentials. If those credentials are unavailable or cannot open the upload, Drive asks the owner wallet to sign to unlock it. Cancelling the signature cancels access without changing the stored file.

For encrypted uploads, **Preview** prepares a link, then **Open preview** opens the external viewer. Preview and Share links contain access credentials for the entire upload, including every file in an uploaded folder. Anyone with the link can read that upload permanently. These links cannot be revoked; disconnecting or revoking a browser session does not retract access already obtained.

Legacy plaintext previews use the external `inbrowser.link` browser gateway. One confirmed provider with a synced piece and an advertised root CID is enough to enable gateway links; remaining replicas continue their own upload checks. Gateway availability is separate from IPNI indexing: an indexed CID does not guarantee successful gateway retrieval.

Original-file downloads can run alongside an upload. Additional downloads are queued and run one at a time; repeated requests for the same file record are deduplicated. Queued files show **Queued · Cancel** in the list and details. Expand the queue above the file list to manage pending downloads across folders. Pending downloads can be cancelled; an active download cannot be cancelled. A failed download reports its file name and the queue continues. The queue is kept only in the current page and is cleared on reload or a wallet/network change; an already running download may still finish. Closing file details keeps downloads running.

**Share** prepares an encrypted viewer link and its QR code, using the same owner-wallet fallback when needed. It can create the link before public indexing finishes, but the viewer may not retrieve the upload until indexing completes. **Copy link** copies the link and shows confirmation only after copying succeeds. Public files and folders share inbrowser gateway links; public CARs share the provider’s Piece URL to preserve the original archive. CAR records do not offer an IPFS gateway export.

Imported CAR archives appear as one record and download as the original archive. Drive does not expand their internal directories or offer a gateway preview.

## Delete stored files or clear failed records

Select stored files and choose **Delete stored files (N)** to review the affected records and schedule removal of their storage copies. Identical content can share storage, so deletion may affect additional matching records shown in the confirmation. Uploaded folders are deleted as a whole.

Select eligible failed or interrupted uploads and choose **Remove failed records (N)** to remove only their local records. This does not delete stored content or cancel transactions. Records with pending transaction receipts or confirmed copies are protected. With a mixed selection, each action handles only its own category.

Larger deletions may require **Continue deletion** after the provider’s removal queue has space. Records disappear from the normal list once removal has been scheduled for every copy. Running deletion tasks show **Deleting**. After the local task stops, unresolved submitted removals show **Deletion pending** when every unfinished copy has a pending checkpoint and no remaining batch; otherwise, unfinished deletion work shows **Deletion incomplete**. Drive checks saved deletion receipts automatically but does not submit remaining removals after reload. Keep the browser tab open while deletion is running; closing file details does not stop it.

Deletion is scheduled for provider processing, rather than immediate erasure. IPFS caches may retain content. Piece removal does not terminate the whole dataset or immediately end every storage charge.

A stopped partial upload with at least one confirmed copy can be deleted once no provider has an unresolved submission or an unconfirmed stored-file checkpoint. Active uploads remain protected by content locks. Use **Check status** to reconcile missing confirmations; missing API entries alone do not prove failure. Deletion schedules removal of the recorded stored copies, not cancellation of unknown operations.

Upload transaction links are shown only for the dataset whose hash is recorded. API recovery can restore confirmed copies without restoring the original transaction hash; no empty or borrowed transaction links are generated.

## Refresh and recover

Connect the same wallet on another browser to discover indexed Drive files. Recent uploads may take time to appear; reload the page to fetch the latest list. If loading fails, use **Retry**. Older datasets without Drive metadata may only remain available in the browser that cached them.

If saving fails, keep the page open, free browser storage and use **Retry saving**. Clearing site data loses unindexed checkpoints and local-only metadata.

After reload, Drive checks saved provider operations without uploading files again. **Check status** can refresh existing confirmations, but cannot resume unfinished transfers or submission steps. You may need to select the original file again. A timeout alone does not establish that an upload or wallet transaction failed.

Wallet setup transactions that time out remain pending to prevent duplicate submissions. Use **Refresh status** to check again. If IPFS indexing takes longer than usual, the stored file remains downloadable. Checks continue every 30 minutes after the first five attempts while the page is visible; **Check now** resets the cooldown. Indexing is not a guarantee of gateway availability or replica health.


### Planning storage funds

In **Wallet and Storage**, **Storage funds** estimates a top-up for an expected capacity and usage budget (defaults: 1 GiB and 30 days). The read-only SDK quote includes the selected storage copies, dataset setup, required reserves and additional runway. Existing matching datasets are reused. The card shows the SDK’s monthly storage rate, available funds and suggested top-up. Locked reserves are in **How estimates work**. It does not derive a budget total from the deposit shortfall. Many small uploads can incur more operation fees than the single-piece planning estimate. A required top-up automatically fills the deposit input; when no top-up is needed it starts empty. Manual edits are preserved when quotes refresh; **Deposit USDFC** still requires an explicit owner-wallet action. Payment approval remains separate.

Before each transfer, an SDK quote checks the actual packed size against the actual selected storage contexts. Insufficient funding produces **Paused**, pauses the transfer queue and leaves wallet funding actions available. File details link to **Wallet and Storage**, which also shows the last checked upload minimum. After funding or approval, use **Check funding and continue** to recheck and resume. Original file bytes remain available in the current page; after a reload, select the original file or folder again. Other queued files wait until the blocked upload is continued or removed. Ordinary transfer failures retain the existing failure behavior.

Run `node scripts/test-drive-funding.mjs` against `npm run dev` for mocked budget states, waiting-upload navigation and desktop/mobile screenshots. These checks submit no live transactions.

Queued uploads and **Paused** uploads can be selected together with failed local records and removed using **Remove local records**. The selected tasks are canceled as one batch before the queue advances; original file bytes are released. Active transfers and submitted storage operations are excluded. Removing these records does not submit a chain transaction or delete stored files.


### File list status

The file list has selection, Name, Size, Uploaded and Actions columns. Status appears beside the name: a static muted clock for queued uploads that have not started (hover or an accessible label identifies **Waiting to upload**), a spinner for uploads or deletions in progress, a static **Paused** badge when funding or payment approval needs attention, and **Upload failed** when an unfinished upload requires recovery or retry. Open file details for the cause and available actions. Paused uploads remain selectable for **Remove local records**, including alongside queued and failed local records; removing the batch cancels those tasks before the queue advances.

Stored files have no status badge. Privacy markers show a lock for encrypted files and a globe for public files; details spell out **Encrypted** or **Public**. At least one confirmed storage copy is enough to show **Stored** in details; remaining replication and IPFS indexing do not change that status. A provider receiving bytes or an indexed CID alone does not establish confirmed storage. Preview and share availability still follow their own checks. Copy counts, provider receipts and saved progress remain in file details under **Upload details** and **Storage copies**. The list loads automatically; reload the page to discover later remote changes, or use **Retry** if loading fails.

Encrypted file sizes recovered from storage include encryption overhead. A question mark beside the size explains this on hover or keyboard focus; locally uploaded records retain the original file size.

[Back to README](../README.md)

### Uploaded folder markers

New folder uploads carry a trailing `/` in their public metadata label. Drive uses it to display the folder type without downloading or decrypting the content; displayed names omit the marker. For encrypted folders, Preview and Share open the external viewer and grant access to the whole upload. Public folders use the inbrowser gateway.

Older encrypted uploads may have no marker and appear as ordinary items. Drive does not download them to guess their type. Use Preview or Share to open their contents in the external viewer.
