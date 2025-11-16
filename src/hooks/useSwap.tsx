import { useState } from 'react'
import { useAccount, useWriteContract, useWaitForTransactionReceipt } from 'wagmi'
import { toast } from 'react-hot-toast'
import { SIMPLE_DEX_ABI, ERC20_ABI, CONTRACTS, TOKENS, DEX_CONFIG } from '../constants'
import { usePoolData } from './usePoolData'
import {
  parseTokenAmount,
  formatBigInt,
  calculateSwapOutput,
  calculatePriceImpact,
  calculateMinAmountOut
} from '../utils'
import type { SwapData, Token } from '../types/defi'
import { config } from '../App'

export const useSwap = () => {
  const { address } = useAccount()
  const { poolInfo } = usePoolData()
  const { writeContractAsync } = useWriteContract()
  const [isSwapping, setIsSwapping] = useState(false)

  /**
   * Calculate swap details (output, price impact, fee)
   */
  const calculateSwap = (
    amountIn: string,
    tokenIn: Token,
    tokenOut: Token
  ): SwapData | null => {
    if (!poolInfo || !amountIn || parseFloat(amountIn) === 0) {
      return null
    }

    // Parse input amount
    const amountInBigInt = parseTokenAmount(amountIn, tokenIn.decimals)

    // Determine reserves berdasarkan swap direction
    const isTokenAToB = tokenIn.symbol === TOKENS.CAMP.symbol
    const reserveIn = isTokenAToB ? poolInfo.reserveA : poolInfo.reserveB
    const reserveOut = isTokenAToB ? poolInfo.reserveB : poolInfo.reserveA

    // Calculate output menggunakan AMM formula
    const amountOutBigInt = calculateSwapOutput(
      amountInBigInt,
      reserveIn,
      reserveOut,
      3 // 0.3% fee
    )

    const amountOut = formatBigInt(amountOutBigInt, tokenOut.decimals, 6)

    // Calculate price impact
    const priceImpact = calculatePriceImpact(amountInBigInt, reserveIn, reserveOut)

    // Calculate fee
    const fee = (parseFloat(amountIn) * DEX_CONFIG.FEE_PERCENT / 100).toFixed(6)

    return {
      tokenIn,
      tokenOut,
      amountIn,
      amountOut,
      priceImpact,
      fee: `${fee} ${tokenIn.symbol}`
    }
  }

  /**
   * Ensure token approval sebelum swap
   */
  const ensureTokenApproval = async (
    token: Token,
    amount: bigint
  ): Promise<void> => {
    try {
      const hash = await writeContractAsync({
        address: token.address,
        abi: ERC20_ABI,
        functionName: 'approve',
        args: [CONTRACTS.SIMPLE_DEX, amount]
      })

      toast.loading('Approving token...', { id: 'approve' })

      // Wait for approval confirmation
      await waitForTransactionReceipt(config, { hash })

      toast.success('Token approved!', { id: 'approve' })
    } catch (error: any) {
      toast.error(`Approval failed: ${error.message}`, { id: 'approve' })
      throw error
    }
  }

  /**
   * Execute swap transaction
   */
  const executeSwap = async (swapData: SwapData): Promise<void> => {
    if (!address) {
      toast.error('Please connect your wallet')
      return
    }

    setIsSwapping(true)

    try {
      // Parse amounts
      const amountIn = parseTokenAmount(swapData.amountIn, swapData.tokenIn.decimals)
      const amountOut = parseTokenAmount(swapData.amountOut, swapData.tokenOut.decimals)

      // Calculate minimum output dengan slippage protection
      const minAmountOut = calculateMinAmountOut(
        amountOut,
        DEX_CONFIG.SLIPPAGE_TOLERANCE
      )

      // Step 1: Ensure token approval
      toast.loading('Checking token approval...', { id: 'swap' })
      await ensureTokenApproval(swapData.tokenIn, amountIn)

      // Step 2: Execute swap
      const isTokenAToB = swapData.tokenIn.symbol === TOKENS.CAMP.symbol
      const functionName = isTokenAToB ? 'swapAforB' : 'swapBforA'

      toast.loading('Executing swap...', { id: 'swap' })

      const hash = await writeContractAsync({
        address: CONTRACTS.SIMPLE_DEX,
        abi: SIMPLE_DEX_ABI,
        functionName,
        args: [amountIn, minAmountOut]
      })

      // Step 3: Wait for confirmation
      toast.loading('Waiting for confirmation...', { id: 'swap' })

      await waitForTransactionReceipt(config, { hash })

      toast.success(
        `Swapped ${swapData.amountIn} ${swapData.tokenIn.symbol} for ${swapData.amountOut} ${swapData.tokenOut.symbol}!`,
        { id: 'swap', duration: 5000 }
      )
    } catch (error: any) {
      console.error('Swap error:', error)
      toast.error(
        error.message.includes('rejected')
          ? 'Transaction rejected'
          : `Swap failed: ${error.shortMessage || error.message}`,
        { id: 'swap' }
      )
    } finally {
      setIsSwapping(false)
    }
  }

  return {
    calculateSwap,
    executeSwap,
    isSwapping
  }
}

// Helper function (import dari wagmi/actions)
async function waitForTransactionReceipt(
  config: any,
  { hash }: { hash: `0x${string}` }
) {
  return new Promise((resolve, reject) => {
    const checkReceipt = async () => {
      try {
        // Implementasi sederhana - gunakan wagmi's waitForTransactionReceipt
        const receipt = await config.publicClient.waitForTransactionReceipt({ hash })
        resolve(receipt)
      } catch (error) {
        reject(error)
      }
    }
    checkReceipt()
  })
}