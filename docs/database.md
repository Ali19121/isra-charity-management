# Database (Google Sheets)

The database is one **private** Google Sheet. Only the Apps Script web app should read or write it. Never share the sheet publicly; keep the number of editors very small (editors can bypass every rule in the app).

## Sheets and columns

The 12 sheets and their headers follow the original specification exactly. Columns marked **(added)** and the extra sheet were added later and are explained below.

### Users

`User_ID`, `Full_Name`, `Email`, `Role`, `Status`, `Created_At`, `Updated_At`, **`Password_Hash`** (added), **`Password_Salt`** (added), **`Failed_Attempts`** (added), **`Locked_Until`** (added), **`Last_Login_At`** (added)

### Settings

`Setting_Key`, `Setting_Value`, `Description`, `Updated_At`

### Categories

`Category_ID`, `Category_Name`, `Description`, `Status`, `Created_At`

### Fund_Allocations

`Allocation_ID`, `Financial_Month`, `Allocation_Date`, `Approved_Amount`, `Approved_By`, `Approval_Reference`, `Approval_Status`, `Remarks`, `Created_By`, `Created_At`

### Beneficiaries

`Beneficiary_ID`, `Full_Name`, `Father_Husband_Name`, `CNIC`, `Contact_Number`, `Province`, `District`, `City`, `Address`, `Family_Size`, `Occupation`, `Monthly_Income`, `Registration_Date`, `Registration_Source`, `Status`, `Document_Folder_ID`, `Remarks`, `Created_By`, `Created_At`, `Updated_At`

### Assistance_Records

`Assistance_ID`, `Application_Date`, `Beneficiary_ID`, `Category_ID`, `Assistance_Description`, `Requested_Amount`, `Approved_Amount`, `Disbursed_Amount`, `Payment_Date`, `Paid_By_Custodian`, `Payment_Method`, `Case_Status`, `Verification_Status`, `Verified_By`, `Verified_At`, `Remarks`, `Created_By`, `Created_At`, **`Reverses_Assistance_ID (reserved, not used)`** (added)

### Cash_Transactions

`Transaction_ID`, `Transaction_Date`, `Transaction_Type`, `From_Custodian`, `To_Custodian`, `Amount`, `Allocation_ID`, `Assistance_ID`, `Reference_Number`, `Description`, `Transaction_Status`, `Entered_By`, `Verified_By`, `Created_At`, **`Reverses_Transaction_ID`** (added), **`Idempotency_Key`** (added)

### Vouchers

`Voucher_ID`, `Assistance_ID`, `Transaction_ID`, `Voucher_Number`, `Voucher_Date`, `Voucher_Amount`, `Submitted_By`, `Document_Name`, `Drive_File_ID`, `Drive_File_URL`, `Verification_Status`, `Verified_By`, `Verified_At`, `Remarks`, `Created_At`, **`Uploaded_By`** (added), **`File_Hash`** (added)

### Approvals

`Approval_ID`, `Reference_Type`, `Reference_ID`, `Approval_Type`, `Approval_Status`, `Approved_By`, `Approval_Date`, `Approval_Reference`, `Remarks`, `Created_At`

### Audit_Logs

`Log_ID`, `User_ID`, `Action`, `Module`, `Record_ID`, `Old_Value`, `New_Value`, `IP_Information`, `Timestamp`

### Reports_Config

`Report_ID`, `Report_Name`, `Report_Type`, `Date_From`, `Date_To`, `Generated_By`, `Generated_At`, `Status`

### System_Logs

`Error_ID`, `Function_Name`, `Error_Message`, `Error_Stack`, `User_ID`, `Timestamp`

### Reconciliations (13th sheet, added in Phase 9)

`Reconciliation_ID`, `Financial_Month`, `Custodian`, `Opening_Balance`, `Receipts`, `Sent_On`, `Expenditure`, `Expected_Closing`, `Counted_Cash`, `Difference`, `Status` (Draft, Approved, Superseded, Reopened), `Notes`, `Prepared_By`, `Approved_By`, `Approved_At`, `Created_At`

## Why columns / a sheet were added

- **Users**: login security (hashed password, lockout)
- **Cash_Transactions**: links a reversal to the original; stops double-saving the same entry
- **Vouchers**: who uploaded (so they cannot verify their own) and duplicate-file detection
- **Assistance_Records**: reserved
- **Reconciliations**: the specification had nowhere to store the cash that is physically counted at month end, or to lock a month.

## Accounting rules (one ledger, used by every screen)

| Item | Rule |
|---|---|
| Advance | Cash moved Peyar Ali to Dr. Mehmood Mughal. **Not an expense.** |
| Expenditure | An assistance case that has been **paid** (`Disbursed_Amount`, status Disbursed or Closed). |
| Custodian cash | cash received - cash sent on - assistance paid by that custodian |
| Accounts balance | approved allocations - funds released (+ cash returned to Accounts) |
| Outstanding advances | advances issued - cash returned by Dr. Mehmood - assistance he paid |
| Direct Payment rows | Only a link between a payment and the cash book. **Never counted twice.** |
| Corrections | Never a delete. The original is marked `Reversed` and a linked `Reversal` row is added. Both are ignored by the ledger. |
| Month close | An approved reconciliation closes the month: nothing can be dated in it or reversed in it until the Admin reopens it. |
| Overspending | A custodian cannot pay or send more than the cash held (unless the setting is switched on, which is not recommended). |

## Status flows

- **Assistance case:** Draft -> Submitted -> Approved or Rejected -> Disbursed (paid) -> Closed (fully covered by verified vouchers). Admin can Reopen an Approved/Rejected case if nothing was paid.
- **Cash entry:** Pending -> Verified (by a second person) or Reversed.
- **Voucher:** Pending -> Verified or Rejected (Admin can reopen).
- **Month:** Open -> Draft -> Closed (Admin can reopen).

## IDs

`BEN-000001`, `AST-000001`, `ALC-000001`, `TXN-000001`, `VCH-000001`, `APR-000001`, `USR-0001` ... Each is the highest existing number plus one, assigned inside a lock so two people cannot get the same number.
