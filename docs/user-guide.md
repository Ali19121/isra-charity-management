# User guide (who does what)

| Role | Can do |
|---|---|
| **Admin** | Everything: users, settings, categories, backups, audit, reversals, reopen items, reopen a month |
| **Data Entry** | Register/edit beneficiaries, upload their documents, create and submit cases, upload vouchers |
| **Accounts** | Approve/reject cases, record payments, President's approvals, fund releases, advances, returns, verify entries and vouchers, reconcile and close months, reports |
| **Management** | Read-only: dashboard, funds, cash, reports, approvals, reconciliation (CNIC is masked) |

## The monthly routine
1. **President approves** the month's amount. Accounts: *Funds & Allocation > Record approval* (reference number is required).
2. **Accounts releases funds** to Peyar Ali: *Funds & Allocation > Release funds*. A second Accounts/Admin user verifies it in *Cash & Custodians*.
3. **Advance to Dr. Mehmood Mughal** when needed: *Cash & Custodians > Issue advance*.
4. **Beneficiaries and cases:** Data Entry registers the beneficiary (CNIC duplicate check) and creates a case, then submits it.
5. **Approval:** a *different* person in Accounts approves (or rejects with a reason).
6. **Payment:** Accounts records who paid (Peyar Ali, Dr. Mehmood Mughal or Accounts), the method and the date. A different person from the approver records it.
7. **Vouchers:** after paying, the voucher scan is uploaded (*Vouchers > Awaiting voucher > Add voucher*). Accounts (not the uploader) verifies. When verified vouchers cover the full payment the case becomes **Closed**.
8. **Unused cash comes back:** *Cash & Custodians > Record cash return*.
9. **Month end:** *Reconciliation*: count the real cash, enter it, explain any difference, Save. A different person approves and the month is **closed**.
10. **Reports:** *Reports > choose a report > Run > Print / Save as PDF or Excel*.

## Corrections
Nothing is deleted. A wrong cash entry or payment is **Reversed** by the Admin with a reason; a wrong approval is **Reopened**. A closed month must first be reopened by the Admin.

## Backups and restore
- A backup copy of the whole database is made every night (and on demand in *Settings*) into the private Drive folder `ISRA_CHARITY_BACKUPS_PRIVATE`.
- To restore: open the backup sheet in Drive, check the data, then copy the needed sheet tabs back (right-click tab > Copy to > the live spreadsheet) or ask the system owner to re-point the script to the backup copy. Test a restore once, before you need it.
