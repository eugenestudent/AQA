# Wallet Transaction Validator — Unit Testing with Mocha & Chai

## Project Purpose

This project demonstrates how to set up a JavaScript (ES Modules) unit testing environment with **Mocha** and **Chai**, implement an isolated business-logic function, and verify its behavior with structured automated tests covering smoke testing, domain rules, boundary value analysis, lifecycle hooks, robustness checks, and data-driven (dynamic) test generation.

---

## Business Description

In a payment or digital wallet application, before debiting funds from a user's wallet, the system must validate that the transaction is legitimate and safe to execute.

The `validateWalletTransaction(wallet, userId, amount)` function acts as a pre-execution authorization check. It ensures that:
1. The target wallet actually exists and is active.
2. The user initiating the transaction is the rightful owner of the wallet.
3. The requested debit amount is valid and positive.
4. The wallet holds enough funds so that the balance never goes negative.

Because this logic is pure and does not mutate the input `wallet` object or depend on external databases, it can be tested independently and deterministically.

---

## Function Specification

### Signature

```js
validateWalletTransaction(wallet, userId, amount)
```

### Input Parameters

| Parameter | Type | Required | Description |
| :--- | :--- | :--- | :--- |
| `wallet` | `object` | Yes | Wallet entity (`id`, `ownerId`, `balance`, optional `isActive`). |
| `wallet.id` | `string` | Yes | Wallet identifier (3–36 non-whitespace characters). |
| `wallet.ownerId` | `string` | Yes | Owner's user identifier (3–36 non-whitespace characters). |
| `wallet.balance` | `number` | Yes | Current wallet balance (finite number `>= 0`). |
| `wallet.isActive` | `boolean` | No | Whether the wallet is active (`true` by default if omitted). |
| `userId` | `string` | Yes | ID of the user requesting the debit (3–36 non-whitespace characters). |
| `amount` | `number` | Yes | Amount to debit (finite number `>= 0.01`). |

### Expected Output

Returns a result object:

- **Approved transaction:**
  ```js
  {
    allowed: true,
    code: 'APPROVED',
    remainingBalance: 75 // wallet.balance - amount, rounded to 2 decimal places
  }
  ```
- **Rejected transaction:**
  ```js
  {
    allowed: false,
    code: 'INSUFFICIENT_FUNDS', // machine-readable rejection code
    reason: 'Insufficient wallet balance for this transaction.'
  }
  ```

### Business Rules

1. **Wallet Existence & Structure:** `wallet` must be a non-null plain object (not `null`, `undefined`, or an array) with valid `id`, `ownerId`, and non-negative finite `balance`.
2. **Wallet Status:** If `wallet.isActive` is explicitly `false`, the transaction is rejected (`WALLET_INACTIVE`).
3. **Identifier Validation:** `wallet.id`, `wallet.ownerId`, and `userId` must be non-empty strings with trimmed lengths between `3` and `36` characters.
4. **Ownership Check:** `userId` (trimmed) must match `wallet.ownerId` (`UNAUTHORIZED_OWNER` otherwise).
5. **Valid Amount:** `amount` must be a finite number `>= 0.01` (`INVALID_AMOUNT` otherwise).
6. **Non-Negative Balance:** `amount` must not exceed `wallet.balance` (`INSUFFICIENT_FUNDS` otherwise).
7. **Immutability & Precision:** The function does not mutate `wallet.balance` and rounds `remainingBalance` to 2 decimal places to prevent IEEE-754 floating-point drift.

---

## Test Suite Architecture & Scenarios

The test suite in [`test/walletTransaction.test.js`](test/walletTransaction.test.js) uses **Mocha** (`describe`, `it`, `before`, `beforeEach`, `afterEach`, `after`) and **Chai** (`expect`) and is organized into four logical layers:

1. **Smoke Tests**
   - *Positive:* Approves a valid debit transaction for the wallet owner.
   - *Negative:* Rejects a transaction when `wallet` is `null`.

2. **Domain & Business Logic Tests**
   - *Positive:* Approves when `isActive` is omitted (defaults to active); accurately computes floating-point subtraction (`0.3 - 0.1 === 0.2`); preserves immutability of `wallet.balance`.
   - *Negative:* Rejects when `wallet` is `undefined`, when `userId` does not match `wallet.ownerId`, when `wallet.isActive === false`, when `amount > wallet.balance`, or when `wallet.balance < 0`.

3. **Boundary Value Analysis (Numeric & String Lengths)**
   - *Numeric boundaries (dynamically generated):* `-0.01`, `0`, `0.009` (rejected), `0.01` (min valid), `amount === balance` (approved with `remainingBalance: 0`), `balance + 0.01` (rejected), and `balance = 0` with `amount = 0.01` (rejected).
   - *String & length boundaries (dynamically generated):* Empty string `""`, whitespace-only `"   "`, length `2` (below min `3`), length `3` (exact min), length `36` (exact max), length `37` (above max `36`) for `userId` and `wallet.id`.

4. **Robustness Tests (Invalid Data Types)**
   - *Dynamically generated* test cases verifying safe rejection (`INVALID_DATA_TYPE`) without crashing when `amount`, `userId`, or `wallet` receive unexpected types (`string`, `NaN`, `Infinity`, `-Infinity`, `null`, `undefined`, `boolean`, `array`, empty/malformed `object`).

### Lifecycle Hooks

- `before` / `after`: Initialize and verify suite-level metadata.
- `beforeEach` / `afterEach`: Create a fresh `defaultWallet` fixture before every test and clear it afterward to guarantee test isolation.

---

## Installation & Running Tests

### Prerequisites

- [Node.js](https://nodejs.org/) (v20 or higher recommended)
- npm

### Install Dependencies

```bash
npm install
```

### Available npm Scripts

| Script | Command | Description |
| :--- | :--- | :--- |
| `npm test` | `mocha --require @babel/register --reporter mochawesome` | Runs unit tests via Babel ES Modules transpilation and generates a Mochawesome HTML report in `mochawesome-report/`. |
| `npm run lint` | `eslint .` | Checks code quality and style across `src/` and `test/` using ESLint Flat Config. |
| `npm run lint:fix` | `eslint . --fix` | Automatically fixes fixable ESLint issues. |
| `npm run coverage` | `c8 --reporter=text --reporter=html npm test` | Runs tests with `c8` and outputs text + HTML coverage reports in `coverage/`. |
| `npm run coverage:check` | `c8 --check-coverage --lines 80 --functions 80 --branches 80 npm test` | Verifies that line, function, and branch coverage each meet the **80%** minimum threshold. |

---

## Testing Infrastructure & Tooling

- **ES Modules & Babel (`babel.config.js`):** `@babel/core`, `@babel/register`, and `@babel/preset-env` transpile ES Module (`import`/`export`) syntax on the fly when running Mocha.
- **HTML Reporting (`mochawesome`):** Every `npm test` run produces an interactive HTML report at `mochawesome-report/mochawesome.html`.
- **ESLint Flat Config (`eslint.config.js`):** Configured with `@eslint/js` recommended rules, Node.js globals, and Mocha globals (`describe`, `it`, `before`, `beforeEach`, `afterEach`, `after`).
- **Code Coverage (`c8`):** Measures V8 statement, branch, function, and line coverage and enforces an 80% threshold via `npm run coverage:check`.
- **Husky Pre-commit Hook (`.husky/pre-commit`):** Automatically runs `npm run lint && npm run test` before every commit, blocking commits if linting or tests fail.
- **GitLab CI/CD (`.gitlab-ci.yml`):** Two-stage pipeline (`lint` -> `test`) that runs `npm run lint` followed by `npm run coverage && npm run coverage:check` and archives `coverage/` and `mochawesome-report/` as artifacts.

---

## Code Coverage Results (`c8`)

All thresholds (>= 80%) pass:

| File | % Stmts | % Branch | % Funcs | % Lines |
| :--- | :---: | :---: | :---: | :---: |
| `walletTransaction.js` | **98.7%** | **97.56%** | **100%** | **98.7%** |
| **All files** | **98.7%** | **97.56%** | **100%** | **98.7%** |


