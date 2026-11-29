import { expect } from 'chai';
import {
  validateWalletTransaction,
  MIN_ID_LENGTH,
  MAX_ID_LENGTH,
  MIN_TRANSACTION_AMOUNT,
} from '../src/walletTransaction.js';

describe('validateWalletTransaction()', () => {
  let defaultWallet;
  let suiteStartedAt;

  before(() => {
    suiteStartedAt = Date.now();
  });

  beforeEach(() => {
    defaultWallet = {
      id: 'wlt-001',
      ownerId: 'usr-001',
      balance: 100,
      isActive: true,
    };
  });

  afterEach(() => {
    defaultWallet = null;
  });

  after(() => {
    expect(suiteStartedAt).to.be.a('number');
  });

  describe('Smoke Tests', () => {
    it('approves a valid debit transaction for the wallet owner', () => {
      const result = validateWalletTransaction(defaultWallet, 'usr-001', 25);

      expect(result).to.deep.equal({
        allowed: true,
        code: 'APPROVED',
        remainingBalance: 75,
      });
    });

    it('rejects a transaction when the wallet does not exist', () => {
      const result = validateWalletTransaction(null, 'usr-001', 25);

      expect(result.allowed).to.be.false;
      expect(result.code).to.equal('WALLET_NOT_FOUND');
      expect(result.reason).to.be.a('string').and.not.be.empty;
    });
  });

  describe('Domain & Business Logic Tests', () => {
    it('rejects when wallet is undefined', () => {
      const result = validateWalletTransaction(undefined, 'usr-001', 10);

      expect(result.allowed).to.be.false;
      expect(result.code).to.equal('WALLET_NOT_FOUND');
    });

    it('rejects when the user is not the wallet owner', () => {
      const result = validateWalletTransaction(defaultWallet, 'usr-999', 10);

      expect(result.allowed).to.be.false;
      expect(result.code).to.equal('UNAUTHORIZED_OWNER');
    });

    it('rejects when the wallet is inactive/frozen', () => {
      defaultWallet.isActive = false;
      const result = validateWalletTransaction(defaultWallet, 'usr-001', 10);

      expect(result.allowed).to.be.false;
      expect(result.code).to.equal('WALLET_INACTIVE');
    });

    it('approves when isActive property is omitted (defaults to active)', () => {
      const walletWithoutFlag = {
        id: 'wlt-002',
        ownerId: 'usr-001',
        balance: 50,
      };
      const result = validateWalletTransaction(walletWithoutFlag, 'usr-001', 20);

      expect(result).to.deep.equal({
        allowed: true,
        code: 'APPROVED',
        remainingBalance: 30,
      });
    });

    it('rejects when requested amount exceeds wallet balance (prevents negative balance)', () => {
      const result = validateWalletTransaction(defaultWallet, 'usr-001', 150);

      expect(result.allowed).to.be.false;
      expect(result.code).to.equal('INSUFFICIENT_FUNDS');
    });

    it('rejects if wallet itself already has a negative balance', () => {
      defaultWallet.balance = -5;
      const result = validateWalletTransaction(defaultWallet, 'usr-001', 1);

      expect(result.allowed).to.be.false;
      expect(result.code).to.equal('INVALID_WALLET_BALANCE');
    });

    it('handles floating-point currency subtraction without precision drift', () => {
      defaultWallet.balance = 0.3;
      const result = validateWalletTransaction(defaultWallet, 'usr-001', 0.1);

      expect(result.allowed).to.be.true;
      expect(result.remainingBalance).to.equal(0.2);
    });

    it('does not mutate the input wallet balance during validation', () => {
      validateWalletTransaction(defaultWallet, 'usr-001', 40);

      expect(defaultWallet.balance).to.equal(100);
    });
  });

  describe('Boundary Value Analysis (Numeric & String Lengths)', () => {
    const amountBoundaryCases = [
      {
        label: 'negative amount (-0.01)',
        balance: 100,
        amount: -0.01,
        expectedAllowed: false,
        expectedCode: 'INVALID_AMOUNT',
      },
      {
        label: 'zero amount (0)',
        balance: 100,
        amount: 0,
        expectedAllowed: false,
        expectedCode: 'INVALID_AMOUNT',
      },
      {
        label: 'just below minimum amount (0.009)',
        balance: 100,
        amount: 0.009,
        expectedAllowed: false,
        expectedCode: 'INVALID_AMOUNT',
      },
      {
        label: `exact minimum amount (${MIN_TRANSACTION_AMOUNT})`,
        balance: 100,
        amount: MIN_TRANSACTION_AMOUNT,
        expectedAllowed: true,
        expectedCode: 'APPROVED',
        expectedRemaining: 99.99,
      },
      {
        label: 'exact full balance (100 out of 100 -> 0 remaining)',
        balance: 100,
        amount: 100,
        expectedAllowed: true,
        expectedCode: 'APPROVED',
        expectedRemaining: 0,
      },
      {
        label: 'just above balance (100.01 out of 100)',
        balance: 100,
        amount: 100.01,
        expectedAllowed: false,
        expectedCode: 'INSUFFICIENT_FUNDS',
      },
      {
        label: 'zero balance with minimum positive amount (0.01)',
        balance: 0,
        amount: MIN_TRANSACTION_AMOUNT,
        expectedAllowed: false,
        expectedCode: 'INSUFFICIENT_FUNDS',
      },
    ];

    amountBoundaryCases.forEach(
      ({ label, balance, amount, expectedAllowed, expectedCode, expectedRemaining }) => {
        it(`handles ${label}`, () => {
          defaultWallet.balance = balance;
          const result = validateWalletTransaction(defaultWallet, 'usr-001', amount);

          expect(result.allowed).to.equal(expectedAllowed);
          expect(result.code).to.equal(expectedCode);
          if (expectedAllowed) {
            expect(result.remainingBalance).to.equal(expectedRemaining);
          }
        });
      }
    );

    const idBoundaryCases = [
      {
        label: 'empty userId string ("")',
        id: '',
        expectedAllowed: false,
        expectedCode: 'EMPTY_IDENTIFIER',
      },
      {
        label: 'whitespace-only userId ("   ")',
        id: '   ',
        expectedAllowed: false,
        expectedCode: 'EMPTY_IDENTIFIER',
      },
      {
        label: `userId shorter than min length (${MIN_ID_LENGTH - 1} chars)`,
        id: 'a'.repeat(MIN_ID_LENGTH - 1),
        expectedAllowed: false,
        expectedCode: 'INVALID_IDENTIFIER_LENGTH',
      },
      {
        label: `userId at exact min length (${MIN_ID_LENGTH} chars)`,
        id: 'a'.repeat(MIN_ID_LENGTH),
        expectedAllowed: true,
        expectedCode: 'APPROVED',
      },
      {
        label: `userId at exact max length (${MAX_ID_LENGTH} chars)`,
        id: 'u'.repeat(MAX_ID_LENGTH),
        expectedAllowed: true,
        expectedCode: 'APPROVED',
      },
      {
        label: `userId exceeding max length (${MAX_ID_LENGTH + 1} chars)`,
        id: 'u'.repeat(MAX_ID_LENGTH + 1),
        expectedAllowed: false,
        expectedCode: 'INVALID_IDENTIFIER_LENGTH',
      },
    ];

    idBoundaryCases.forEach(({ label, id, expectedAllowed, expectedCode }) => {
      it(`handles ${label}`, () => {
        if (expectedAllowed) {
          defaultWallet.ownerId = id;
        }
        const result = validateWalletTransaction(defaultWallet, id, 10);

        expect(result.allowed).to.equal(expectedAllowed);
        expect(result.code).to.equal(expectedCode);
      });
    });

    it('rejects empty wallet.id string', () => {
      defaultWallet.id = '';
      const result = validateWalletTransaction(defaultWallet, 'usr-001', 10);

      expect(result.allowed).to.be.false;
      expect(result.code).to.equal('EMPTY_IDENTIFIER');
    });

    it(`rejects wallet.id exceeding ${MAX_ID_LENGTH} characters`, () => {
      defaultWallet.id = 'w'.repeat(MAX_ID_LENGTH + 1);
      const result = validateWalletTransaction(defaultWallet, 'usr-001', 10);

      expect(result.allowed).to.be.false;
      expect(result.code).to.equal('INVALID_IDENTIFIER_LENGTH');
    });
  });

  describe('Robustness Tests (Invalid Data Types)', () => {
    const invalidAmountValues = [
      { label: 'numeric string ("50")', value: '50' },
      { label: 'non-numeric string ("abc")', value: 'abc' },
      { label: 'NaN', value: NaN },
      { label: 'Infinity', value: Infinity },
      { label: '-Infinity', value: -Infinity },
      { label: 'null', value: null },
      { label: 'undefined', value: undefined },
      { label: 'boolean (true)', value: true },
      { label: 'object ({})', value: {} },
      { label: 'array ([10])', value: [10] },
    ];

    invalidAmountValues.forEach(({ label, value }) => {
      it(`rejects invalid amount type: ${label}`, () => {
        const result = validateWalletTransaction(defaultWallet, 'usr-001', value);

        expect(result.allowed).to.be.false;
        expect(result.code).to.equal('INVALID_DATA_TYPE');
      });
    });

    const invalidUserIdValues = [
      { label: 'number (12345)', value: 12345 },
      { label: 'null', value: null },
      { label: 'undefined', value: undefined },
      { label: 'boolean (false)', value: false },
      { label: 'object ({})', value: {} },
      { label: 'array (["usr-001"])', value: ['usr-001'] },
    ];

    invalidUserIdValues.forEach(({ label, value }) => {
      it(`rejects invalid userId type: ${label}`, () => {
        const result = validateWalletTransaction(defaultWallet, value, 10);

        expect(result.allowed).to.be.false;
        expect(result.code).to.equal('INVALID_DATA_TYPE');
      });
    });

    const invalidWalletValues = [
      { label: 'string ("wallet")', value: 'wallet' },
      { label: 'number (100)', value: 100 },
      { label: 'boolean (true)', value: true },
      { label: 'array ([])', value: [] },
      { label: 'empty object ({})', value: {} },
      {
        label: 'wallet with non-numeric balance ("100")',
        value: { id: 'wlt-001', ownerId: 'usr-001', balance: '100' },
      },
      {
        label: 'wallet with NaN balance',
        value: { id: 'wlt-001', ownerId: 'usr-001', balance: NaN },
      },
      {
        label: 'wallet with non-boolean isActive ("yes")',
        value: { id: 'wlt-001', ownerId: 'usr-001', balance: 100, isActive: 'yes' },
      },
    ];

    invalidWalletValues.forEach(({ label, value }) => {
      it(`rejects invalid wallet input: ${label}`, () => {
        const result = validateWalletTransaction(value, 'usr-001', 10);

        expect(result.allowed).to.be.false;
        expect(result.code).to.equal('INVALID_DATA_TYPE');
      });
    });
  });
});

