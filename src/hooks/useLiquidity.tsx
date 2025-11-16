import { useState } from 'react'
import { useAccount, useWriteContract, useReadContract } from 'wagmi'
import { toast } from 'react-hot-toast'
import { SIMPLE_DEX_ABI, ERC20_ABI, CONTRACTS, TOKENS } from '../constants'
import { usePoolData } from './usePoolData'
import {
  parseTokenAmount,
  formatBigInt,
  calculateOptimalLiquidityAmounts,
  calculateLPTokens,
  calculateTokenAmountsFromLP,
  calculatePoolShare
} from '../utils'
import type { LiquidityData, UserPosition } from '../types/defi'
import { config } from '../App'

export const useLiquidity = () => {
  const { address } = useAccount()
  const { poolInfo } = usePoolData()
  const { writeContractAsync } = useWriteContract()
  const [isLoading, setIsLoading] = useState(false)

  // Get user's LP token balance
  const { data: lpBalance } = useReadContract({
    address: CONTRACTS.SIMPLE_DEX,
    abi: ERC20_ABI,
    functionName: 'balanceOf',
    args: address ? [address] : undefined,
    query: {
      enabled: !!address,
      refetchInterval: 30000
    }
  })

  /**
   * Calculate add liquidity details
   */
  const calculateAddLiquidity = (
    amountA: string,
    amountB: string
  ): LiquidityData | null => {
    if (!poolInfo || !amountA || !amountB) {
      return null
    }

    // Parse amounts
    const amountABigInt = parseTokenAmount(amountA, TOKENS.CAMP.decimals)
    const amountBBigInt = parseTokenAmount(amountB, TOKENS.USDC.decimals)

    // Calculate optimal amounts berdasarkan pool ratio
    const optimal = calculateOptimalLiquidityAmounts(
      amountABigInt,
      amountBBigInt,
      poolInfo.reserveA,
      poolInfo.reserveB
    )

    // Calculate LP tokens yang akan diterima
    const lpTokens = calculateLPTokens(
      optimal.amountA,
      optimal.amountB,
      poolInfo.reserveA,
      poolInfo.reserveB,
      poolInfo.totalLiquidity
    )

    // Calculate share of pool
    const shareOfPool = calculatePoolShare(
      lpTokens,
      poolInfo.totalLiquidity + lpTokens
    )

    return {
      tokenA: TOKENS.CAMP,
      tokenB: TOKENS.USDC,
      amountA: formatBigInt(optimal.amountA, TOKENS.CAMP.decimals, 6),
      amountB: formatBigInt(optimal.amountB, TOKENS.USDC.decimals, 6),
      lpTokens: formatBigInt(lpTokens, 18, 6),
      shareOfPool
    }
  }

  /**
   * Execute add liquidity
   */
  const executeAddLiquidity = async (liquidityData: LiquidityData): Promise<void> => {
    if (!address) {
      toast.error('Please connect your wallet')
      return
    }

    setIsLoading(true)

    try {
      const amountA = parseTokenAmount(liquidityData.amountA, TOKENS.CAMP.decimals)
      const amountB = parseTokenAmount(liquidityData.amountB, TOKENS.USDC.decimals)

      // Step 1: Approve both tokens
      toast.loading('Approving tokens...', { id: 'liquidity' })

      const approveA = writeContractAsync({
        address: TOKENS.CAMP.address,
        abi: ERC20_ABI,
        functionName: 'approve',
        args: [CONTRACTS.SIMPLE_DEX, amountA]
      })

      const approveB = writeContractAsync({
        address: TOKENS.USDC.address,
        abi: ERC20_ABI,
        functionName: 'approve',
        args: [CONTRACTS.SIMPLE_DEX, amountB]
      })

      await Promise.all([approveA, approveB])

      // Step 2: Add liquidity
      toast.loading('Adding liquidity...', { id: 'liquidity' })

      const hash = await writeContractAsync({
        address: CONTRACTS.SIMPLE_DEX,
        abi: SIMPLE_DEX_ABI,
        functionName: 'addLiquidity',
        args: [amountA, amountB]
      })

      // Step 3: Wait for confirmation
      toast.loading('Waiting for confirmation...', { id: 'liquidity' })

      await waitForTransactionReceipt(config, { hash })

      toast.success(
        `Added ${liquidityData.amountA} CAMP and ${liquidityData.amountB} USDC to pool!`,
        { id: 'liquidity', duration: 5000 }
      )
    } catch (error: any) {
      console.error('Add liquidity error:', error)
      toast.error(
        error.message.includes('rejected')
          ? 'Transaction rejected'
          : `Failed: ${error.shortMessage || error.message}`,
        { id: 'liquidity' }
      )
    } finally {
      setIsLoading(false)
    }
  }

  /**
   * Execute remove liquidity
   */
  const executeRemoveLiquidity = async (percentage: number): Promise<void> => {
    if (!address || !lpBalance) {
      toast.error('No liquidity position found')
      return
    }

    setIsLoading(true)

    try {
      // Calculate LP amount to remove
      const lpAmount = ((lpBalance as bigint) * BigInt(percentage)) / 100n

      toast.loading('Removing liquidity...', { id: 'liquidity' })

      const hash = await writeContractAsync({
        address: CONTRACTS.SIMPLE_DEX,
        abi: SIMPLE_DEX_ABI,
        functionName: 'removeLiquidity',
        args: [lpAmount]
      })

      toast.loading('Waiting for confirmation...', { id: 'liquidity' })

      await waitForTransactionReceipt(config, { hash })

      toast.success(
        `Removed ${percentage}% of your liquidity!`,
        { id: 'liquidity', duration: 5000 }
      )
    } catch (error: any) {
      console.error('Remove liquidity error:', error)
      toast.error(
        error.message.includes('rejected')
          ? 'Transaction rejected'
          : `Failed: ${error.shortMessage || error.message}`,
        { id: 'liquidity' }
      )
    } finally {
      setIsLoading(false)
    }
  }

  /**
   * Get user's liquidity position
   */
  const getUserPosition = (): UserPosition | null => {
    if (!poolInfo || !lpBalance || lpBalance === 0n) {
      return null
    }

    const lpTokenBalance = lpBalance as bigint

    // Calculate share of pool
    const shareOfPool = calculatePoolShare(lpTokenBalance, poolInfo.totalLiquidity)

    // Calculate token amounts
    const { amountA, amountB } = calculateTokenAmountsFromLP(
      lpTokenBalance,
      poolInfo.reserveA,
      poolInfo.reserveB,
      poolInfo.totalLiquidity
    )

    // Estimate USD value (simplified - assume 1 USDC = $1)
    const estimatedValue = Number(formatBigInt(amountB, TOKENS.USDC.decimals, 2)) * 2

    return {
      lpTokenBalance,
      shareOfPool,
      tokenAAmount: amountA,
      tokenBAmount: amountB,
      estimatedValue
    }
  }

  return {
    calculateAddLiquidity,
    executeAddLiquidity,
    executeRemoveLiquidity,
    getUserPosition,
    isLoading
  }
}

// Helper function
async function waitForTransactionReceipt(
  config: any,
  { hash }: { hash: `0x${string}` }
) {
  return new Promise((resolve, reject) => {
    const checkReceipt = async () => {
      try {
        const receipt = await config.publicClient.waitForTransactionReceipt({ hash })
        resolve(receipt)
      } catch (error) {
        reject(error)
      }
    }
    checkReceipt()
  })
}