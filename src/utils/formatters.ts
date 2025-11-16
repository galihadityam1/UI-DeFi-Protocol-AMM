import { TOKENS } from '../constants';

/**
 * Check if amount is valid for transaction
 */
export const isValidAmount = (amount: string): boolean => {
  if (!amount || amount === '0' || amount === '.') return false;
  const num = parseFloat(amount);
  return !isNaN(num) && num > 0 && isFinite(num);
};

/**
 * Format angka dengan thousands separator
 */
export const formatNumber = (
  value: number | string,
  decimals: number = 2
): string => {
  const num = typeof value === 'string' ? parseFloat(value) : value;
  if (isNaN(num)) return '0';

  return new Intl.NumberFormat('en-US', {
    minimumFractionDigits: 0,
    maximumFractionDigits: decimals,
  }).format(num);
};

/**
 * Format token amount dengan symbol
 */
export const formatTokenAmount = (
  amount: bigint | string,
  tokenSymbol: keyof typeof TOKENS,
  decimals?: number
): string => {
  const token = TOKENS[tokenSymbol];
  const tokenDecimals = decimals || token.decimals;

  const value = typeof amount === 'string'
    ? parseFloat(amount)
    : Number(amount) / Math.pow(10, tokenDecimals);

  return `${formatNumber(value, 4)} ${token.symbol}`;
};

/**
 * Format nilai USD
 */
export const formatUSD = (value: number | string): string => {
  const num = typeof value === 'string' ? parseFloat(value) : value
  if (isNaN(num)) return '$0.00'

  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(num)
}

/**
 * Format percentage
 */
export const formatPercentage = (
  value: number,
  decimals: number = 2
): string => {
  return `${formatNumber(value, decimals)}%`
}

/**
 * Format angka besar dengan K, M, B suffix
 */
export const formatLargeNumber = (value: number): string => {
  if (value >= 1_000_000_000) {
    return `${(value / 1_000_000_000).toFixed(2)}B`
  }
  if (value >= 1_000_000) {
    return `${(value / 1_000_000).toFixed(2)}M`
  }
  if (value >= 1_000) {
    return `${(value / 1_000).toFixed(2)}K`
  }
  return value.toFixed(2)
}

/**
 * Format address (0x1234...5678)
 */
export const formatAddress = (address: string): string => {
  if (!address) return ''
  return `${address.slice(0, 6)}...${address.slice(-4)}`
}

/**
 * Format timestamp menjadi human-readable
 */
export const formatTime = (timestamp: number): string => {
  const now = Date.now()
  const diff = now - timestamp * 1000

  const seconds = Math.floor(diff / 1000)
  const minutes = Math.floor(seconds / 60)
  const hours = Math.floor(minutes / 60)
  const days = Math.floor(hours / 24)

  if (days > 0) return `${days}d ago`
  if (hours > 0) return `${hours}h ago`
  if (minutes > 0) return `${minutes}m ago`
  return `${seconds}s ago`
}

/**
 * Parse user input menjadi BigInt dengan decimals
 */
export const parseTokenAmount = (
  amount: string,
  decimals: number
): bigint => {
  if (!isValidAmount(amount)) return 0n

  // Split integer dan decimal parts
  const [integer, decimal = ''] = amount.split('.')

  // Pad atau truncate decimal part
  const paddedDecimal = decimal.padEnd(decimals, '0').slice(0, decimals)

  // Combine dan convert ke BigInt
  const combined = integer + paddedDecimal
  return BigInt(combined)
}

/**
 * Format BigInt menjadi decimal string
 */
export const formatBigInt = (
  value: bigint,
  decimals: number,
  displayDecimals: number = 4
): string => {
  if (value === 0n) return '0'

  const str = value.toString().padStart(decimals + 1, '0')
  const integerPart = str.slice(0, -decimals) || '0'
  const decimalPart = str.slice(-decimals).slice(0, displayDecimals)

  // Remove trailing zeros
  const trimmedDecimal = decimalPart.replace(/0+$/, '')

  if (trimmedDecimal === '') return integerPart
  return `${integerPart}.${trimmedDecimal}`
}

/**
 * Cek apakah amount melebihi balance
 */
export const exceedsBalance = (
  amount: string,
  balance: bigint,
  decimals: number
): boolean => {
  if (!isValidAmount(amount)) return false
  const amountBigInt = parseTokenAmount(amount, decimals)
  return amountBigInt > balance
}

/**
 * Format balance dengan decimals dan symbol
 */
export const formatBalance = (
  balance: bigint,
  decimals: number,
  symbol: string,
  maxDecimals: number = 4
): string => {
  const formatted = formatBigInt(balance, decimals, maxDecimals)
  return `${formatted} ${symbol}`
}