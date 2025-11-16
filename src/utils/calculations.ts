/**
 * Calculate output amount untuk swap menggunakan constant product formula
 * Formula: amountOut = (amountIn * reserveOut) / (reserveIn + amountIn)
 * Dengan fee: amountInWithFee = amountIn * (1000 - fee) / 1000
 */
export const calculateSwapOutput = (
  amountIn: bigint,
  reserveIn: bigint,
  reserveOut: bigint,
  feePercent: number = 3 // 0.3% = 3/1000
): bigint => {
  if (amountIn === 0n || reserveIn === 0n || reserveOut === 0n) {
    return 0n
  }

  // Apply fee: 0.3% fee means user gets 99.7% of input
  const FEE_DENOMINATOR = 1000n
  const fee = BigInt(feePercent)
  const amountInWithFee = (amountIn * (FEE_DENOMINATOR - fee)) / FEE_DENOMINATOR

  // Constant product formula
  const numerator = amountInWithFee * reserveOut
  const denominator = reserveIn + amountInWithFee

  return numerator / denominator
}

/**
 * Calculate price impact dari swap
 * Price impact = |newPrice - oldPrice| / oldPrice * 100
 */
export const calculatePriceImpact = (
  amountIn: bigint,
  reserveIn: bigint,
  reserveOut: bigint
): number => {
  if (reserveIn === 0n || reserveOut === 0n) return 0

  // Old price (reserveOut / reserveIn)
  const oldPrice = Number(reserveOut * 10000n / reserveIn) / 10000

  // New reserves after swap
  const newReserveIn = reserveIn + amountIn
  const amountOut = calculateSwapOutput(amountIn, reserveIn, reserveOut)
  const newReserveOut = reserveOut - amountOut

  // New price
  const newPrice = Number(newReserveOut * 10000n / newReserveIn) / 10000

  // Price impact percentage
  const impact = Math.abs((newPrice - oldPrice) / oldPrice) * 100

  return impact
}

/**
 * Calculate minimum amount out dengan slippage tolerance
 */
export const calculateMinAmountOut = (
  amountOut: bigint,
  slippageTolerance: number // e.g., 0.5 for 0.5%
): bigint => {
  const slippage = BigInt(Math.floor(slippageTolerance * 100))
  return (amountOut * (10000n - slippage)) / 10000n
}

/**
 * Calculate optimal liquidity amounts berdasarkan pool ratio
 */
export const calculateOptimalLiquidityAmounts = (
  amountADesired: bigint,
  amountBDesired: bigint,
  reserveA: bigint,
  reserveB: bigint
): { amountA: bigint; amountB: bigint } => {
  // Jika pool kosong, gunakan amounts yang diinginkan
  if (reserveA === 0n || reserveB === 0n) {
    return { amountA: amountADesired, amountB: amountBDesired }
  }

  // Calculate optimal amountB berdasarkan amountA
  const optimalAmountB = (amountADesired * reserveB) / reserveA

  if (optimalAmountB <= amountBDesired) {
    return { amountA: amountADesired, amountB: optimalAmountB }
  } else {
    // Calculate optimal amountA berdasarkan amountB
    const optimalAmountA = (amountBDesired * reserveA) / reserveB
    return { amountA: optimalAmountA, amountB: amountBDesired }
  }
}

/**
 * Calculate LP tokens yang akan di-mint
 * First liquidity: sqrt(amountA * amountB)
 * Subsequent: min(amountA * totalSupply / reserveA, amountB * totalSupply / reserveB)
 */
export const calculateLPTokens = (
  amountA: bigint,
  amountB: bigint,
  reserveA: bigint,
  reserveB: bigint,
  totalSupply: bigint
): bigint => {
  if (totalSupply === 0n) {
    // First liquidity provider
    return sqrt(amountA * amountB)
  }

  // Subsequent liquidity providers
  const liquidityA = (amountA * totalSupply) / reserveA
  const liquidityB = (amountB * totalSupply) / reserveB

  return liquidityA < liquidityB ? liquidityA : liquidityB
}

/**
 * Calculate token amounts dari LP tokens saat remove liquidity
 */
export const calculateTokenAmountsFromLP = (
  lpTokens: bigint,
  reserveA: bigint,
  reserveB: bigint,
  totalSupply: bigint
): { amountA: bigint; amountB: bigint } => {
  if (totalSupply === 0n) {
    return { amountA: 0n, amountB: 0n }
  }

  const amountA = (lpTokens * reserveA) / totalSupply
  const amountB = (lpTokens * reserveB) / totalSupply

  return { amountA, amountB }
}

/**
 * Calculate share of pool dari LP tokens
 */
export const calculatePoolShare = (
  lpTokens: bigint,
  totalSupply: bigint
): number => {
  if (totalSupply === 0n) return 0
  return Number((lpTokens * 10000n) / totalSupply) / 100
}

/**
 * Calculate APR dari trading fees
 * APR = (dailyVolume * feePercent * 365) / totalLiquidity * 100
 */
export const calculateAPR = (
  totalLiquidity: number,
  dailyVolume: number,
  feePercent: number = 0.3
): number => {
  if (totalLiquidity === 0) return 0

  const dailyFees = dailyVolume * (feePercent / 100)
  const annualFees = dailyFees * 365

  return (annualFees / totalLiquidity) * 100
}

/**
 * Integer square root untuk BigInt (untuk LP token calculation)
 */
export const sqrt = (value: bigint): bigint => {
  if (value < 0n) {
    throw new Error('Square root of negative numbers is not supported')
  }

  if (value < 2n) {
    return value
  }

  // Newton's method
  let x = value
  let y = (x + 1n) / 2n

  while (y < x) {
    x = y
    y = (x + value / x) / 2n
  }

  return x
}

/**
 * Calculate USD value dari token amount
 */
export const calculateUSDValue = (
  tokenAmount: bigint,
  tokenDecimals: number,
  pricePerToken: number
): number => {
  const amount = Number(tokenAmount) / Math.pow(10, tokenDecimals)
  return amount * pricePerToken
}