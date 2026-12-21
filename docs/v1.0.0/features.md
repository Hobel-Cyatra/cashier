# Hobel Cyatra Feature Specification v1.0.0

> **Language convention:** UI labels, user-facing messages, and fixed phrases are kept in Indonesian, exactly as the application must display them. English translations in parentheses are for reference only and must not appear in the UI. Rupiah amounts are written in Indonesian format, as in the application UI (period = thousands separator, comma = decimal separator), unless a section explicitly says otherwise (for example, the JSON format in section 10.1).

Hobel Cyatra provides five modules: **Kas** (Cash), **Kas Cepat** (Quick Cash), **Saya** (Me), **Pengaturan Sistem** (System Settings), and **Pengguna** (Users). The Kas module manages cash accounts and cash transactions. The Kas Cepat module speeds up transaction recording at the cashier counter before all products are registered.

## 1. Application access

### 1.1 Application launch flow

The application checks the following conditions in order.

1. If initialization was started but not finished, resume from the last unfinished step.
2. If no user exists and initialization was never started, start initialization by creating the system owner account.
3. If initialization is complete and the login session is still active, show the home page.
4. If no login session is available or the session has expired, show the login page.

### 1.2 Initialization step 1 — System owner

| Field                                  | Required | Input rules                                                                    |
| -------------------------------------- | -------- | ------------------------------------------------------------------------------ |
| Nama (Name)                            | Yes      | At least 3 characters. Capital letters are allowed. Ignore digits and symbols. |
| Username                               | Yes      | At least 3 characters, lowercase, no spaces. Ignore symbols.                   |
| Nomor HP (Mobile number)               | No       | If filled, use the format `081...` with at least 9 digits. Ignore letters.     |
| Email                                  | No       | If filled, use a valid email format.                                           |
| Nomor telepon (Phone number)           | No       | If filled, at least 3 characters. Ignore letters.                              |
| Password                               | Yes      | At least 8 characters and contains both uppercase and lowercase letters.       |
| Konfirmasi password (Confirm password) | Yes      | At least 8 characters and contains both uppercase and lowercase letters.       |

### 1.3 Initialization step 2 — Store information

| Field                          | Required | Input rules                                     |
| ------------------------------ | -------- | ----------------------------------------------- |
| Nama toko (Store name)         | Yes      | At least 3 characters.                          |
| Alamat toko (Store address)    | Yes      | At least 10 characters.                         |
| Nama perusahaan (Company name) | No       | If filled, at least 3 characters.               |
| Nomor telepon (Phone number)   | No       | —                                               |
| Nomor HP (Mobile number)       | Yes      | Use the format `081...` with at least 9 digits. |
| NPWP (Indonesian tax ID)       | No       | —                                               |

If the application is closed after step 1 is complete, the application continues directly to step 2 when reopened. The user does not need to recreate the system owner account.

### 1.4 Login and session validity

- The user enters a username, mobile number, or email in a single field with at least 3 characters. The password is entered in a separate field.
- A login session is valid until the end of the same day at most. After the date changes, the user must log in again.
- Closing the application does not end a login session that is still valid.

## 2. Navigation and user interface

### 2.1 Home page and module navigation

- Display modules as large square buttons with an icon or pictogram and a label below.
- The default module order is **Kas**, **Kas Cepat**, **Saya**, **Pengaturan Sistem**, then **Pengguna**.
- Users can pin modules to the grid. Arrange buttons from left to right, with at most six buttons per row, then continue on the next row.
- Inside a module, use a side navigation panel that can be shown or hidden.
- Show modules and menus according to the user's permissions. Leave pages that are not yet implemented blank, without a placeholder message.

### 2.2 Top bar and full screen

Use a compact top bar, roughly one data row high. Show the active menu name on the left. On the right, place the light/dark theme toggle and the **Keluar** (Log out) button with an icon and the `danger` variant.

Use `F11` to toggle between windowed mode and full-screen mode.

### 2.3 Unsaved changes

The application tracks unsaved changes across all forms. When the user starts changing data, mark that unsaved changes exist. If the user closes the window in this state, show a confirmation dialog using Carbon's `ComposedModal`.

| Element  | Text                                                              |
| -------- | ----------------------------------------------------------------- |
| Question | Apakah Anda yakin ingin keluar? (Are you sure you want to leave?) |
| Checkbox | Saya yakin ingin keluar. (I am sure I want to leave.)             |
| Button   | Keluar (Leave)                                                    |

### 2.4 Forms and actions

Whenever possible, show entity details and the edit form on the same page. This rule applies to every detail view, both when the user selects an entity from a list and when the application directly shows a single entity. Use a separate page only if the view is too complex.

| Context                                           | Edit button placement and appearance                                                                                                                                                                 |
| ------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| One entity, or several clearly separated entities | At the top right of each section, use the label **Edit** and a pencil icon.                                                                                                                          |
| Several entities that are hard to tell apart      | At the top right of the relevant section, use the label **Edit** followed by the entity name and a pencil icon, for example **Edit Produk** (Edit Product) or **Edit Transaksi** (Edit Transaction). |
| A single data row                                 | At the right end of the row, use a pencil icon only.                                                                                                                                                 |

The **Hapus** (Delete) button follows the same placement and labeling rules. Use a trash can icon and the `danger` variant.

- Include a confirmation dialog on forms that modify data. Keep the positions of the action button and the close button consistent, even when the confirmation level differs.
- Follow the [form validation rules](../../AGENTS.md#form-validation) for all important inputs, including immediate feedback, per-field error messages, automatic focus, and button state.
- As needed, show loading indicators for pages or components, disable controls while a process is running, and use progress bars.

### 2.5 Money input and display

Use Indonesian format (`id-ID`) for all rupiah amounts, including balances, tariff limits, fees, previews, confirmations, and history. Separate every three digits of the integer part with a period (`.`) and use a comma (`,`) for **at most six decimal digits**.

- As the user types, deletes, or pastes digits, update the thousands separators immediately. For example, when the user types `10000`, the field shows `1`, `10`, `100`, `1.000`, then `10.000`. Keep the cursor position relative to the digit being edited.
- While the user types a fraction, keep the comma and any zeros just entered so the user can continue from `10.000,00` to `10.000,000001`. An empty field stays empty.
- In previews and final display, remove only the trailing zeros of the fraction. If the whole fraction is zero, also remove the comma. Apply this display to the field when the user leaves the field or confirms the value.
- Accept pasted numbers with or without correct thousands separators. If the separators are misplaced, ask the user to correct them so the application does not misread the amount.
- If the user enters more than six decimal digits, show the message “Masukkan maksimal 6 angka setelah koma. Hapus angka selebihnya.” (Enter at most 6 digits after the comma. Remove the extra digits.) Follow the [form validation rules](#24-forms-and-actions). Do not truncate or round the value automatically.

|            Input |     Final display |
| ---------------: | ----------------: |
| `2600000,897650` | `2.600.000,89765` |
| `9256009,220000` |    `9.256.009,22` |
|   `10000,000000` |          `10.000` |
|   `10000,000001` |   `10.000,000001` |
|       `0,010020` |         `0,01002` |

Use one input component and one money formatter across the whole application. Formatting affects display only. Follow the [money calculation and storage rules](#10-money-calculation-and-storage) to preserve the original value.

### 2.6 Charts and underlying data

Use Carbon Charts Svelte (`@carbon/charts-svelte`) in the existing account, transaction, and session views. Keep charts out of cashier entry forms, confirmation dialogs, and the activity log.

- Derive each chart and its **Lihat data** (View data) table from the same records. Apply [read permissions](#31-permission-checks) in Rust before aggregation. Apply the same filters to both views, including records beyond the current page.
- Label the period or session, axes, and units in Indonesian. Distinguish series with text as well as color in both themes. Start bars at zero and show negative balances on the opposite side of zero.
- Make exact values and actions available by keyboard, touch, and pointer. Provide the same actions in the table. When the user returns from a detail view, restore the filters and focus.
- Use the [money formatter](#25-money-input-and-display) for rupiah labels, tooltips, and table cells. Keep [amounts and totals exact](#101-precision-and-data-exchange). Only drawing coordinates may use approximate values. Never derive a displayed amount from a coordinate.
- If no records match, show **Tidak ada data yang sesuai.** (No matching data.) Keep genuine zero values visible. If loading fails, show **Grafik gagal dimuat.** (The chart could not be loaded.) and **Coba lagi** (Retry). Keep the underlying list usable.

## 3. Permissions and roles

### 3.1 Permission checks

- Every user other than the system owner has one or more roles. A user's effective permissions are the union of the permissions of all their roles.
- The system owner (`System Owner`) has full access without needing permissions granted through roles.
- Show modules, menus, and buttons for viewing data only if the user has the read (`read`) permission on the related module and entity.
- Show actions that modify data only if the user has permission for that operation.
- The backend must re-check permissions on every operation. Filtering the display in the UI is only a preliminary check.

### 3.2 Permission list

The **Pengguna** module shows permissions by the hierarchy of module, then entity, then operation. Each permission has a label, a description, and a `module.entity.operation` code.

If the same entity is used in several modules, each module has its own `module.entity` pair. Add permissions through migrations when a new feature is introduced. The permission list can only be viewed through the application.

### 3.3 Built-in system roles

The built-in roles below have all permissions in their respective modules.

| Role              | Module            |
| ----------------- | ----------------- |
| Kas Admin         | Kas               |
| Kas Counter Admin | Kas Cepat         |
| User Admin        | Pengguna          |
| System Admin      | Pengaturan Sistem |

Built-in roles can only be created or changed through the data seeding process (`seeding`). Roles that are no longer used must be archived and cannot be permanently deleted. Users who hold an archived role cannot log in.

## 4. Kas module

### 4.1 Cash accounts

- Every cash account must have exactly one account type: **Tunai** (Cash), **Bank**, or **E-wallet**.
- When creating an account, the user must enter an opening balance. The value may be zero and must not be negative.
- Record the opening balance as a transaction.
- New accounts do not appear by default in the Kas Cepat transaction account choices. The user must first [activate the account in Kas Cepat](#51-opening-the-kas-cepat-module). Setting a default account in the Kas module does not activate it automatically.

Show **Saldo per akun** (Balance per account) as a [horizontal bar chart](#26-charts-and-underlying-data) in the account list. Each bar shows one account's current posted balance. Selecting a bar opens that account's transaction history for users with permission to view it.

### 4.2 Cash transactions

A transaction has two statuses.

| Status               | Effect on balances                                                                                 |
| -------------------- | -------------------------------------------------------------------------------------------------- |
| Draf (`draft`)       | The transaction does not yet affect account balances.                                              |
| Dibukukan (`posted`) | The transaction affects account balances. Show a confirmation dialog before posting a transaction. |

The default rules for the transaction description apply according to the transaction type.

| Transaction type             | Description                      |
| ---------------------------- | -------------------------------- |
| Saldo awal (Opening balance) | No length rule is set.           |
| Pemasukan (Income)           | Required, at least 3 characters. |
| Pengeluaran (Expense)        | Required, at least 3 characters. |
| Transfer                     | Required, at least 3 characters. |
| Penyesuaian (Adjustment)     | Required, 50 characters.         |
| Pembalikan (Reversal)        | Required, 100 characters.        |

Validation settings are available at **Pengaturan Sistem → Kas → Keterangan Transaksi** (System Settings → Kas → Transaction Description).

#### Daily balance history

Show **Tren saldo harian** (Daily balance trend) as a line chart in the selected account's transaction history. For each date in the selected period, plot the balance after the last posting of the day. Start with the balance carried into the period. Carry it forward on days without postings and omit dates before the account opened. Label today's point **Saldo saat ini** (Current balance).

Use the posting date. Count each posted adjustment and each session's posted net change once. Exclude drafts and the individual Kas Cepat payments behind a session result. Selecting a point shows that day's postings for the account.

#### Restrictions while a Kas Cepat session is active

- For every account used in an active session, the Kas module allows **Simpan Draf** (Save Draft) only. Disable **Bukukan** (Post) and show the reason together with the identity of the session that is using the account.
- This rule applies to new transactions and existing drafts, including transfers, reversals, and ordinary adjustments. If even one involved account is used in the session, the entire transaction remains a draft. Other accounts that are not involved can still be used as usual.
- The only exception is the [special adjustment for an opening balance discrepancy](#52-opening-a-session-and-checking-balances) made by an authorized user. The permission to post ordinary transactions does not grant this exception.
- The backend re-checks the session status and all related accounts right before posting. Ordinary drafts are not posted automatically when the session ends.

### 4.3 Kas Cepat settings

In the Kas module, the user can set default accounts for sales, Wi-Fi vouchers, cash withdrawal, transfer, and top up. The default sales cash account is used to check the drawer's opening balance. Only accounts that have been activated in Kas Cepat can be used for transactions.

For cash withdrawal, transfer, and top up, distinguish three accounts: the account that receives the principal amount, the account that receives the store service fee, and the source account for the funds paid out. The principal-receiving account and the service-fee-receiving account may be the same or different. Store each component separately even when they go into the same account.

#### Store service fee per range

Set the store service fee separately for cash withdrawal, transfer, and top up. Each range has a lower bound, an upper bound, and a service fee amount. Use the **principal amount** (nominal pokok) to determine the range, before adding any fees. The principal amount must be greater than Rp0 and at most Rp10.000.000.

Within one service type, ranges must not overlap. The lower bound is excluded from the range, while the upper bound is included. Compare amounts at full precision. If the configured ranges are Rp0–Rp100.000 and Rp100.000–Rp200.000, an amount of Rp100.000 uses the first range's fee and an amount of Rp100.000,000001 uses the second range's fee.

#### Global platform fee

Transfer and top up use one shared **Biaya platform** (Platform fee) setting for all ranges and providers. The initial value is **Rp0**. The user can set the amount and the source account used to pay the platform fee. This account may be the same as the principal source account or different. Cash withdrawal does not use a platform fee.

### 4.4 Kas Cepat menu in the Kas module

The **Kas → Kas Cepat** menu shows one summary for each closed session, including sessions that are still awaiting posting. Two sessions closed on the same date still have two summaries. This menu remains accessible according to the user's permissions when opening the Kas Cepat module is blocked.

- The **session list** shows the session ID, opening and closing time, cashier, total funds in and out, and posting status.
- The **session detail** shows the opening balance, special adjustments, closing balance per account, the actual amount in the drawer at closing, and the [transaction and revenue breakdown](#56-session-history-and-details). Users can open the transactions that make up each summary.
- **Posting** is done by an authorized user after reviewing the drafts and confirming the **Bukukan** (Post) action. Apply the net result of the session per account as a single unit. If posting fails, keep the drafts without partially changing balances. A retry must not post the same session twice.

#### Revenue comparison across closed sessions

Show **Pendapatan per sesi** (Revenue per session) as a stacked bar chart above the session list. Filter by closing date and posting status. Order bars by closing time and label each with its session ID and status. Keep sessions on the same date separate.

Use the five [revenue sources](#session-charts) as segments. Let users isolate a source to compare, for example, transfer fees across sessions. Selecting a bar opens that session's detail. Posting changes the status of the existing session without adding a second bar.

## 5. Kas Cepat module

### 5.1 Opening the Kas Cepat module

1. When the user selects **Kas Cepat**, check all closed sessions, with no date limit. If any session result is not yet `posted` in the Kas module, **refuse to open the module**. This check still applies if the session took place several days ago or earlier on the same day.
   - Show the ID and closing time of every session that has not been posted. Example message for one session: “Kas Cepat belum bisa dibuka. Sesi #42 yang ditutup pada 12 Mei 2026 pukul 20.15 belum dibukukan.” (Kas Cepat cannot be opened yet. Session #42, closed on 12 May 2026 at 20:15, has not been posted.)
   - Provide a **Lihat sesi** (View session) button leading to **Kas → Kas Cepat** for users who have access. If the user cannot post sessions, direct the user to contact an authorized officer.
2. After all earlier sessions are posted, open Kas Cepat in a new maximized window. Provide large buttons for touch screens and full keyboard navigation.
3. If an active session already exists, continue it. If not, show the session opening page. Re-check the posting prerequisites before starting a new session, including when the window is still open after the previous session was closed.

Only the results of closed Kas Cepat sessions are checked in step 1. Transactions of the running session and ordinary drafts in the Kas module do not prevent the user from continuing the active session.

The application may have only one active cashier session at a time. A cashier session stays active when the user logs out, the login session ends, the application is closed, or the application stops unexpectedly.

#### Activating accounts

Before opening a session, the user can choose accounts in **Kas Cepat → Pengaturan Akun** (Account Settings). All new accounts are inactive for Kas Cepat. Once activated, an account appears in the balance list and in the transaction account choices.

When a session is opened, record all accounts that are active in Kas Cepat along with their opening balances. The [posting restriction in the Kas module](#restrictions-while-a-kas-cepat-session-is-active) applies to all of those accounts until the session is closed, including accounts that have no transactions yet. Changes to the account selection take effect starting from the next session.

### 5.2 Opening a session and checking balances

1. Make sure the default sales cash account has been set in the Kas module. If not, show a dialog explaining the required setting. Provide a button leading to the settings in the Kas module for users who have access. Otherwise, direct the user to contact the system administrator.
2. If that account is not yet active in Kas Cepat, direct the user to **Pengaturan Akun** in Kas Cepat before continuing.
3. Show the balance of every account that is active in Kas Cepat. Ask the cashier to fill in **Nominal aktual** (Actual amount) according to the cash in the drawer.
4. Compare the actual amount with the opening balance of the default sales cash account. If they are equal, the cashier can open the session. If they differ, show both amounts, the difference, and the two options below.

| Option                              | Application action                                                                                                                                                                                                                                                  |
| ----------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Sesuaikan sekarang** (Adjust now) | Close the options dialog and return focus to the **Nominal aktual** field on the same form. Keep its value so the cashier can correct and recheck it. Do not open the Kas module or change account balances.                                                        |
| **Sesuaikan nanti** (Adjust later)  | Use a button with the `danger` variant. The cashier must type `Saya memutuskan selesaikan nanti` (I decide to resolve it later) before being able to open the session with the discrepancy. Show a warning on the session screen until the discrepancy is resolved. |

#### Special adjustment for an opening balance discrepancy

If the cashier defers resolution and the discrepancy is real, a user with special permission can post an adjustment in the Kas module while the session is active.

- Link the adjustment to the session, the cash account, and the unresolved opening balance discrepancy. Limit the amount and direction of the adjustment according to that discrepancy.
- After the adjustment is posted, the cashier selects **Perbarui** (Refresh) on the session screen. Reload the adjusted opening balance and compare it with the actual amount entered at opening, without including transactions that occurred after the session was opened.
- Remove the warning if the discrepancy is zero. Show the adjustment in the session history and exclude its value from the closing draft because it has already been posted.

### 5.3 Recording transactions

When the cashier saves a transaction, record its details and update the session's running balance. The balance in the Kas module changes only when an authorized user posts the session result, except for special adjustments.

| Type                          | Cashier flow and recording                                                                                                       |
| ----------------------------- | -------------------------------------------------------------------------------------------------------------------------------- |
| Penjualan (Sale)              | Enter the amount and choose the receiving account. Record the entire payment immediately as sales income in the session.         |
| Voucher Wi-Fi (Wi-Fi voucher) | Use the same flow as a sale. Record the entire payment as Wi-Fi voucher income so that its revenue can be viewed separately.     |
| Tarik tunai (Cash withdrawal) | Record the principal received from the customer, the store service fee received, and the cash handed over from the drawer.       |
| Transfer                      | Accept cash or non-cash payment. Record the principal sent to the customer's destination and the platform fee paid by the store. |
| Top up                        | Accept the customer's payment. Record the balance top-up from the source account and the platform fee paid by the store.         |
| Kustom (Custom)               | A user with special permission can choose accounts and record funds in and funds out in a single transaction.                    |

#### Preview for cash withdrawal, transfer, and top up

1. As the cashier types the **Nominal pokok** (Principal amount), immediately look up the tariff range for the selected service. Show the preview on the same form without waiting for the cashier to press `Enter` or leave the field.
2. Fill in the principal-receiving account, the source account, and the service-fee-receiving account according to the service's default settings. Show all three accounts, the service fee according to the range, and **Total pembayaran pelanggan** (Total customer payment). For transfer and top up, also show the account and amount of the platform fee from the global setting, including when the fee is Rp0.
3. If the default values are correct, the cashier only needs to press `Enter` from the amount field to open the save confirmation. The cashier does not need to go through every account and fee field.
4. To change values, the cashier presses `Tab` or selects the desired field directly. The cashier can choose another account that is active in the session and change the platform fee amount. Users with the appropriate permission can also change the store service fee amount. Changes apply only to that transaction.
5. Update the preview and total every time a value changes. If the principal amount moves to another range, use the new range's fee and keep the account selections and platform fee that were already changed. When the transaction is confirmed, save the last values shown.

For example, if the top up fee for the Rp0–Rp200.000 range is Rp3.000, when the cashier types Rp150.000 the application immediately shows the default accounts, a service fee of Rp3.000, a platform fee of Rp0, and a total of **Rp153.000**. If the cashier changes the platform fee to Rp2.500, the total immediately becomes **Rp155.500**. The store service fee revenue remains Rp3.000.

Apply [form validation](#24-forms-and-actions) while the cashier fills in the transaction. While the form is invalid, disable **Simpan** (Save) and prevent `Enter` from opening the confirmation.

- If the amount is out of bounds or has no tariff, clear the previous tariff and total. Show the reason in the **Nominal pokok** field, for example “Belum ada tarif top up untuk Rp150.000. Periksa nominal atau atur rentang tarif di Modul Kas.” (There is no top up tariff yet for Rp150.000. Check the amount or set the tariff ranges in the Kas module.)
- The service fee and platform fee may be zero and must not be negative. The platform fee source account is required only if the platform fee is greater than Rp0.
- If a required account has not been chosen or is inactive, ask the cashier to choose an active account in the related field.

#### Payment components

| Component                                 | Recording                                                                                                                                                                                                      |
| ----------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Dana pokok (Principal)                    | Record the value received from the customer and the value paid out for cash withdrawal, transfer, or top up in their respective accounts.                                                                      |
| Biaya jasa toko (fee) (Store service fee) | Record as store revenue in the service-fee-receiving account. Store the originating service type so that service fee revenue can be traced.                                                                    |
| Biaya platform (Platform fee)             | For transfer and top up, record the final amount billed to the customer as funds in, and record the same amount as an expense from the platform fee source account. Neither adds to store service fee revenue. |

**Total customer payment** = principal + store service fee + platform fee charged to the customer.

#### Cash withdrawal example

A customer pays Rp103.000 to withdraw Rp100.000. The cashier hands over Rp100.000 from the drawer. The session detail stores three components.

| Component            |  Funds in | Funds out |
| -------------------- | --------: | --------: |
| Principal received   | Rp100.000 |         — |
| Store service fee    |   Rp3.000 |         — |
| Cash from the drawer |         — | Rp100.000 |

If both receipts go into the same account, the session draft records an increase of Rp103.000 in that account and a decrease of Rp100.000 in cash. If the accounts differ, the principal-receiving account increases by Rp100.000 and the service-fee-receiving account increases by Rp3.000. Cash still decreases by Rp100.000. In both cases, the service fee revenue remains Rp3.000.

#### Transfer or top up example

For an amount of Rp100.000, a store service fee of Rp3.000, and a platform fee of Rp2.500, the customer pays Rp105.500. The store pays out Rp100.000 for the transaction and Rp2.500 for the provider. The detail records three incoming components and two outgoing components, even though the provider debits Rp102.500 at once. The store service fee revenue is Rp3.000.

### 5.4 Navigation and keyboard shortcuts

On the transaction page with an active session, the cashier can type digits directly to open **Penjualan** (Sale). Put the first digit into the amount field. If focus is already in an input field, send the keystroke to that field.

| Key                 | Behavior                                                                                                                                     |
| ------------------- | -------------------------------------------------------------------------------------------------------------------------------------------- |
| `Tab` / `Shift+Tab` | Move focus to the next or previous control in display order. Skip hidden and disabled controls.                                              |
| `→` / `↓`           | Move to the next option or control in the active group.                                                                                      |
| `←` / `↑`           | Move to the previous option or control in the active group.                                                                                  |
| `Enter`             | Select the highlighted option or run the focused button. On a valid transaction form, open the confirmation with the values shown.           |
| `Esc`               | Close the option list or the topmost dialog and return focus to its trigger. Still ask for confirmation if the action would discard changes. |
| `F1`                | Penjualan (Sale)                                                                                                                             |
| `F2`                | Voucher Wi-Fi                                                                                                                                |
| `F3`                | Tarik tunai (Cash withdrawal)                                                                                                                |
| `F4`                | Transfer                                                                                                                                     |
| `F5`                | Top up                                                                                                                                       |
| `F6`                | Kustom (Custom)                                                                                                                              |
| `F7`                | Riwayat (History)                                                                                                                            |
| `F11`               | Enter or exit full screen.                                                                                                                   |

- Focus order follows the form from top to bottom and from left to right. In the sales form, for example, focus moves from the amount to the receiving account, then to the save button. In longer forms, each `Tab` press moves focus one step to the next control.
- Keep the default arrow key behavior when editing text, moving the cursor, changing numbers, or choosing options in a list. While a dialog is open, navigation stays inside the dialog.
- Show the shortcuts on the related buttons. When a transaction type is chosen, focus the amount field. Shortcuts follow the same permissions and action state as their buttons.
- Handle `F1`–`F7` without modifier keys in the Kas Cepat window. Prevent WebView default actions such as reloading the page with `F5`. Do not override `Alt+F4` or open another transaction behind a dialog.

### 5.5 Closing a session and posting its result

1. Ask the cashier to enter the actual amount of cash in the drawer. If an opening balance discrepancy is still pending, refuse to close the session and direct the cashier to resolve the discrepancy and refresh the balance.
2. Show the session summary for confirmation. For each account, compute the net change as total funds in minus total funds out during the session. Do not recompute the opening balance or adjustments that have already been posted.
3. When the cashier confirms closing, save the session summary and create the **session result draft** in the Kas module in a single process. If it fails, keep the session active so that closing can be retried without duplication.
4. After closing succeeds, show the status **Menunggu pembukuan** (Awaiting posting). The draft summarizes the net change per account and includes the session reference. Transaction details remain stored in Kas Cepat. The Kas module balances have not changed yet.
5. An authorized user reviews and posts the session result through **Kas → Kas Cepat**. After posting succeeds, change the status to **Dibukukan** (`posted`). Kas Cepat can be opened again after all earlier sessions are posted.

In the summary details, the default notes per transaction type include the date and the user who closed the session, for example `Penjualan <tanggal> closed by <username>` or `Pemasukan transfer <tanggal> closed by <username>` (`<tanggal>` = date).

### 5.6 Session history and details

| Location                | Sessions that can be viewed                                                                                                    |
| ----------------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| **Kas Cepat → Riwayat** | The running session and earlier sessions. The cashier can check transactions that have been saved without closing the session. |
| **Kas → Kas Cepat**     | Closed sessions, both those awaiting posting and those already posted.                                                         |

Both views use the same session data and follow the user's permissions. Kas Cepat history does not grant access to other transactions in the Kas module.

When the user selects a session, show the following three sections.

- **Saldo per akun** (Balance per account), with the opening balance, special adjustment, funds in, funds out, and the running balance or closing balance.
- **Pendapatan** (Revenue), with total sales, Wi-Fi voucher revenue, and store service fees broken down per service. Separate the forwarded principal and platform fees from store revenue.
- **Daftar transaksi** (Transaction list), with time, type, cashier, and amount. Opening a transaction shows the breakdown of customer payment, service fee, platform fee, and the source and destination account of each component.

#### Session charts

Include a [chart](#26-charts-and-underlying-data) in each section. Label the active session **Sesi berjalan** (Running session) and refresh its charts after each successful save. Always use the amounts saved with each transaction, even if tariffs or default accounts later change.

- **Dana masuk dan keluar per akun** (Funds in and out per account) uses two bars per account to compare incoming and outgoing funds before netting. Include principal and platform fee movements. Exclude opening balances and special adjustments from the bars and show them separately in the balance table. Selecting a bar shows the contributing movements for that account and direction.
- **Pendapatan per sumber** (Revenue by source) uses horizontal bars for **Penjualan**, **Voucher Wi-Fi**, **Jasa tarik tunai**, **Jasa transfer**, and **Jasa top up**. Count only the store service fee for the last three sources. Selecting a bar shows the transactions and the amount each contributed to revenue.
- **Jumlah transaksi per jam** (Transactions per hour) uses one bar per clock hour from opening through the current or closing hour. Include the date when a session crosses midnight. Count each saved transaction once, regardless of its payment components. Selecting a bar filters the transaction list to that hour.

For the [Rp105.500 transfer example](#transfer-or-top-up-example), the charts show Rp105.500 in and Rp102.500 out across the accounts, Rp3.000 in **Jasa transfer**, and one transaction for that hour.

## 6. Saya module

All logged-in users can open the Saya module without any special permission.

- Show the username, email, address, phone number, mobile number, and NPWP of the logged-in user.
- The user can change all profile data except the username. Apply the applicable validation rules.
- Provide the **Ubah Password** (Change Password) action separately from the profile form.

## 7. Pengguna module

The Pengguna module covers the management of user accounts, roles, and the [permission list](#32-permission-list).

### 7.1 Account creation and passwords

- When adding a user, show the complete user data form. Keep the optional fields and apply the applicable validation.
- The application generates an initial password automatically and provides a button to copy it. After logging in, the user can change their own password through the Saya module.
- Users with the appropriate permission can perform **Reset Password** for other users. The application generates a random 12-character password, shows it once, and provides a copy button with an icon.

### 7.2 Account status and restrictions

- For the system owner account, show only the username. The account data cannot be changed through the Pengguna module.
- A user cannot deactivate their own account.
- A locked account cannot be used to log in.
- User accounts can only be deactivated and cannot be permanently deleted. Users with the appropriate permission can reactivate them.
- A username remains unique and cannot be reused, including when the account is deactivated or archived.

## 8. Pengaturan Sistem module

### 8.1 Cash transaction descriptions

In **Pengaturan Sistem → Kas → Keterangan Transaksi** (Kas → Transaction Description), the user can enable or disable description validation and set the number of characters for each transaction type. Default values follow the [cash transaction rules](#42-cash-transactions).

### 8.2 Activity log

Keep the activity log until a user with the appropriate permission deletes it. Each entry contains the module, entity, operation, actor, entity ID, notes, and time of occurrence.

The content of the notes depends on the entity and operation. For important changes, the notes can contain the full data before and after the change. For lightweight activities, the notes may be empty.

Show the activity log as a table with date filters. Do not display an activity chart. Place a small **Lokasi log kritis** (Critical log location) button on this page, without a global top-bar action.

### 8.3 Critical error log

- In `release` builds, log `panic` events and unexpected errors to a log file. During development, show the log in the terminal.
- Users with access to Log aktivitas can open the log file location dialog through **Lokasi log kritis**. Close the dialog after successful copying and restore focus to the trigger. If copying fails, keep the path visible, show an Indonesian error, and offer **Coba lagi** (Retry).
- Where possible, also record the incident in the activity log.

## 9. Audit and data archiving

- For important data, wherever possible record the time and actor of creation and modification through the columns `created_at`, `created_by`, `modified_at`, and `modified_by`.
- Permanent deletion is allowed only for certain entities that are not referenced by other tables. The special rules for roles and users still apply.
- If other tables still reference the data, archive it by filling in `archived_at` and `archived_by`. Distinguish the display of archived data from active data.

## 10. Money calculation and storage

### 10.1 Precision and data exchange

Use a single `Money` type in Rust for all rupiah values. Set the scale to six decimal digits, so **Rp1 = 1.000.000 units** and **Rp0,000001 = 1 unit**. Use the same scale for transaction amounts, fees, tariff limits, balances, discrepancies, and session results.

| Layer                                                                       | Rule                                                                                                                                                                                                                                                                               |
| --------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| UI                                                                          | Read the digits directly from the [money input](#25-money-input-and-display). Use integer `bigint` values in the units above to compute previews.                                                                                                                                  |
| Tauri IPC                                                                   | Send and receive rupiah amounts as decimal text in [JSON](https://www.rfc-editor.org/rfc/rfc8259.html#section-6) without currency symbols, thousands separators, or exponents. Use a period for the fraction, for example `"2600000.89765"`.                                       |
| Rust backend                                                                | Re-validate the format, number of fraction digits, sign, and amount limits. Pad the fraction with zeros on the right to six digits, then convert directly to `i64` in the units above. Check the tariff and the permission to change fees, then recompute the total before saving. |
| [SQLite](https://www.sqlite.org/floatingpoint.html)                         | Store the unit count as `INTEGER` in [`STRICT`](https://www.sqlite.org/stricttables.html) tables. Bind parameters as integers.                                                                                                                                                     |
| [PostgreSQL](https://www.postgresql.org/docs/current/datatype-numeric.html) | During migration, copy the unit count into `BIGINT` columns with the same scale.                                                                                                                                                                                                   |

For example, `2.600.000,89765` is stored as `2600000897650` units. When read back, the application must display `2.600.000,89765` on both databases.

Do not pass amounts through `Number`, `f32`, `f64`, `REAL`, or any other binary floating-point type. Use integer operations that check for overflow, including when summing transactions and computing balances. Use `i128` for intermediate results that may exceed the capacity of `i64`.

The storage range per value is `-9.223.372.036.854,775808` to `9.223.372.036.854,775807` rupiah. The business limits of each column still apply. If a value cannot be stored exactly, cancel the entire transaction and explain the cause without changing balances.

### 10.2 Migration and integrity checks

Separate money calculation from SQL and display formatting. Set the currency to `IDR` and the scale to six digits in a versioned data contract. A scale change requires an explicit migration so that old values keep the same meaning.

1. Test save and read-back with isolated data in both databases. Include the [money display examples](#25-money-input-and-display), zero, one unit, negative adjustments, capacity limits, and rejection of seven-digit fractions. Make sure `0,1 + 0,2` yields exactly `0,3`.
2. Temporarily stop writes to the source database and create a recoverable backup.
3. Copy the integer values along with IDs and relations to the target database. Keep the source database until verification is complete.
4. Match the row counts, each amount by ID, the total funds in and out per session, and the balance of each account. If there is any discrepancy, cancel the switch and continue using the source database.
