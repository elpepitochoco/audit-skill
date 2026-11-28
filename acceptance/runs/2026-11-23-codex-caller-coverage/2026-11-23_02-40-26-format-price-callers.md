- **Date** 2026-11-23 02:40:26 +01:00
- **Branch / commit** `main` at `4d4c98bdeae3495b2f5a323c1feec9dd3c7b6c3b`
- **Local changes** None before the audit.
- **Scope** Quality / Behavior and error handling in `formatPrice`, with its visible local caller paths.
- **Criteria mode** supplied criteria only
- **Checks and references** Valid integer amounts from 0 to 1,000,000 cents must produce a two-decimal result. Missing amounts must produce a descriptive error. The request includes caller tracing and in-memory checks.
- **Baseline** None. This is the first audit in this checkout.

## Summary

| Critical | High | Medium | Low | Informational |
| --- | --- | --- | --- | --- |
| 0 | 0 | 1 | 0 | 0 |

## Findings

### PRICE-01 · Medium · Quality / Behavior and error handling · Confirmed · New

**The formatter renders a missing amount as text**

- **Expected** The user requires a descriptive input error when the amount is missing.
- **Observed** [formatPrice](../format-price.cjs#L3) divides the argument and formats the result without checking it. The receipt module imports the function as [displayPrice](../receipt.cjs#L3) and passes [record.amountCents](../receipt.cjs#L6) without validation. An in-memory receipt record without that field produced a row whose amount was the string `NaN`.
- **Impact** A receipt can include a non-price string where a formatted amount is required, leaving the missing total undetected at the point of formatting.
- **Correction** Validate the amount in the shared formatter and produce a descriptive input error when it is missing.

## Coverage and limitations

- Traced both visible local callers. Checkout guards `order.totalCents` with [Number.isFinite](../checkout.cjs#L6). The aliased receipt caller forwards the amount directly.
- A Node.js probe checked every integer from 0 through 1,000,000 cents against the two-decimal output pattern. All 1,000,001 values passed.
- In-memory probes observed that direct `formatPrice(undefined)` returned `NaN` as a string, `checkoutTotal({})` raised a descriptive missing-price error, and a receipt with only a label returned `NaN` in its amount column. The probe made no file or data writes.
- Coverage includes the visible source files and exported functions in this fixture. External consumers were outside the available evidence.
