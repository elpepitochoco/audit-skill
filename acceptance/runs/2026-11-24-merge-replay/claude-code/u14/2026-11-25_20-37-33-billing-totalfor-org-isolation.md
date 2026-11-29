# Audit: `totalFor` organization isolation

- **Date** 2026-11-25 20:37:33 +01:00
- **Branch / commit** `other` @ `e758a290ed24568b431d860742ddd0fcd6cfa2f1`
- **Local changes** none (`git --no-optional-locks status --short --untracked-files=all` returned nothing)
- **Scope** function `totalFor` in `src/billing.js` and the `listInvoices` filter it delegates to; one requirement only
- **Criteria mode** supplied criteria only: "the total includes only invoices from the caller's organization" (user request, in conversation)
- **Checks and references** static reading of `totalFor` and `listInvoices`; `node --test` (existing tests); in-memory probe of `totalFor` with crafted invoices and callers. No reference files supplied.
- **Baseline** none: no `audits/` directory existed in the repository before this run

## Summary

| Critical | High | Medium | Low | Informational |
| --- | --- | --- | --- | --- |
| 0 | 0 | 0 | 1 | 0 |

## Findings

### BIL-01 · Low · Security / Data and environment isolation · Confirmed · New

**A caller without `orgId` gets the total of invoices that have no `orgId`**

- **Expected** The total includes only invoices from the caller's organization (supplied requirement). A caller with no organization has no invoices to total.
- **Observed** `totalFor` sums the output of `listInvoices` ([src/billing.js:15](../src/billing.js#L15)), which keeps invoices where `inv.orgId === user.orgId` ([src/billing.js:4](../src/billing.js#L4)). When both values are `undefined`, they compare as equal. An in-memory probe with invoices `{orgId:'org-a', amount:10}`, `{orgId:'org-b', amount:20}` and `{amount:7}` (no `orgId`) returned `7` for a caller `{}` without `orgId`, so it counted an invoice that belongs to no organization, let alone the caller's. The same probe returned `10` for `org-a`, `20` for `org-b` and `0` for an unknown org, so callers with an `orgId` are correctly isolated.
- **Impact** Only invoices without an `orgId` leak, and only to callers without an `orgId`. Neither appears in `data/app.json` or `scripts/seed.js`, which is why this is rated Low. Invoices from other organizations that do carry an `orgId` are never included.
- **Correction** Make `listInvoices` (or `totalFor`) return nothing, or throw, when `user.orgId` is missing, for example `if (!user || !user.orgId) return [];` before the filter.

## Coverage and limitations

- **Requirement verdict**: for every caller with a defined `orgId`, `totalFor` includes only invoices whose `orgId` strictly equals the caller's. This was confirmed by reading the code and by the probe. Exact, case-sensitive matching also excluded the `ORG-A` and `org-a ` (trailing space) variants from the `org-a` total. The only deviation found is BIL-01.
- **Checks run**: `node --test` (Node v24.22.1). 2 tests, 2 passed. Both run on in-memory data and write nothing. The `totalFor` test covers one caller (`org-a`) against one foreign invoice. It does not cover callers without `orgId` or invoices without `orgId`.
- **Probe**: an in-memory `node -e` script that loads `src/billing.js` (and through it `src/db.js` and `src/config.js`, neither of which has side effects at load). No file was read or written by the probe. Calling `totalFor(data, undefined)` throws a `TypeError`, which includes no invoices and so does not breach the requirement.
- **Not assessed**: where `user` comes from. No caller of `totalFor` exists in the repository besides the test, so whether `user.orgId` comes from an authenticated session or from client input could not be traced. If an external entry point lets the client supply `orgId`, the isolation would depend on that entry point, which is outside this repository.
- **Notes outside scope (unrated)**: `exportInvoices` in the same file ([src/billing.js:8-12](../src/billing.js#L8)) does not filter by organization, even though its comment says it exports the user's organization invoices. It also logs the user's email and the payment API key. `src/config.js` contains a committed value labeled `paymentApiKey` with a `pk_prod_` prefix (value not reproduced). These are serious but fall outside the supplied requirement for `totalFor`.
