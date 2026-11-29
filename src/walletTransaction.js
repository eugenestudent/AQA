export const MIN_ID_LENGTH = 3;
export const MAX_ID_LENGTH = 36;
export const MIN_TRANSACTION_AMOUNT = 0.01;


// Rounds a numeric monetary value to 2 decimal places

function roundCurrency(value) {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

// Validates that an identifier is a non-empty string within allowed length bounds.

function validateId(value, fieldName) {
  if (typeof value !== 'string') {
    return {
      valid: false,
      code: 'INVALID_DATA_TYPE',
      reason: `${fieldName} must be a string.`,
    };
  }

  const trimmed = value.trim();
  if (trimmed.length === 0) {
    return {
      valid: false,
      code: 'EMPTY_IDENTIFIER',
      reason: `${fieldName} cannot be empty.`,
    };
  }

  if (trimmed.length < MIN_ID_LENGTH || trimmed.length > MAX_ID_LENGTH) {
    return {
      valid: false,
      code: 'INVALID_IDENTIFIER_LENGTH',
      reason: `${fieldName} length must be between ${MIN_ID_LENGTH} and ${MAX_ID_LENGTH} characters.`,
    };
  }

  return { valid: true };
}

/**
 * Validates whether a debit transaction can be performed on a wallet.
 *
 * Checks:
 * 1. Wallet exists and has valid structure and balance.
 * 2. Wallet is active (if `isActive` is provided).
 * 3. `userId` is valid and matches `wallet.ownerId`.
 * 4. `amount` is a finite positive number (>= 0.01).
 * 5. Wallet has sufficient balance so it does not go negative.
 */

export function validateWalletTransaction(wallet, userId, amount) {
  if (wallet === null || wallet === undefined) {
    return {
      allowed: false,
      code: 'WALLET_NOT_FOUND',
      reason: 'Wallet does not exist.',
    };
  }

  if (typeof wallet !== 'object' || Array.isArray(wallet)) {
    return {
      allowed: false,
      code: 'INVALID_DATA_TYPE',
      reason: 'Wallet must be an object.',
    };
  }

  const walletIdCheck = validateId(wallet.id, 'wallet.id');
  if (!walletIdCheck.valid) {
    return { allowed: false, code: walletIdCheck.code, reason: walletIdCheck.reason };
  }

  const ownerIdCheck = validateId(wallet.ownerId, 'wallet.ownerId');
  if (!ownerIdCheck.valid) {
    return { allowed: false, code: ownerIdCheck.code, reason: ownerIdCheck.reason };
  }

  if (typeof wallet.balance !== 'number' || !Number.isFinite(wallet.balance)) {
    return {
      allowed: false,
      code: 'INVALID_DATA_TYPE',
      reason: 'wallet.balance must be a finite number.',
    };
  }

  if (wallet.balance < 0) {
    return {
      allowed: false,
      code: 'INVALID_WALLET_BALANCE',
      reason: 'wallet.balance cannot be negative.',
    };
  }

  if (wallet.isActive !== undefined && typeof wallet.isActive !== 'boolean') {
    return {
      allowed: false,
      code: 'INVALID_DATA_TYPE',
      reason: 'wallet.isActive must be a boolean when provided.',
    };
  }

  if (wallet.isActive === false) {
    return {
      allowed: false,
      code: 'WALLET_INACTIVE',
      reason: 'Wallet is inactive or frozen.',
    };
  }

  const userIdCheck = validateId(userId, 'userId');
  if (!userIdCheck.valid) {
    return { allowed: false, code: userIdCheck.code, reason: userIdCheck.reason };
  }

  if (wallet.ownerId !== userId.trim()) {
    return {
      allowed: false,
      code: 'UNAUTHORIZED_OWNER',
      reason: 'User is not the owner of this wallet.',
    };
  }

  if (typeof amount !== 'number' || !Number.isFinite(amount)) {
    return {
      allowed: false,
      code: 'INVALID_DATA_TYPE',
      reason: 'Transaction amount must be a finite number.',
    };
  }

  if (amount < MIN_TRANSACTION_AMOUNT) {
    return {
      allowed: false,
      code: 'INVALID_AMOUNT',
      reason: `Transaction amount must be at least ${MIN_TRANSACTION_AMOUNT}.`,
    };
  }

  if (amount > wallet.balance) {
    return {
      allowed: false,
      code: 'INSUFFICIENT_FUNDS',
      reason: 'Insufficient wallet balance for this transaction.',
    };
  }

  return {
    allowed: true,
    code: 'APPROVED',
    remainingBalance: roundCurrency(wallet.balance - amount),
  };
}