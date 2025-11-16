import { useReadContract } from 'wagmi'
import { SIMPLE_DEX_ABI, CONTRACTS } from '../constants'
import type { PoolInfo } from '../types/defi'

export const usePoolData = () => {
  // Get pool info dari SimpleDEX contract
  const {
    data: poolData,
    isLoading,
    refetch
  } = useReadContract({
    address: CONTRACTS.SIMPLE_DEX,
    abi: SIMPLE_DEX_ABI,
    functionName: 'getPoolInfo',
    query: {
      refetchInterval: 15000, // Refetch setiap 15 detik untuk real-time data
    }
  })

  // Parse data menjadi PoolInfo object
  const poolInfo: PoolInfo | null = poolData ? {
    reserveA: (poolData as any)[0] as bigint,
    reserveB: (poolData as any)[1] as bigint,
    totalLiquidity: (poolData as any)[2] as bigint,
    price: (poolData as any)[3] as bigint,
  } : null

  // Calculate current price (USDC per CAMP)
  const currentPrice = poolInfo && poolInfo.reserveA > 0n
    ? Number(poolInfo.reserveB * 1000000n / poolInfo.reserveA) / 1000000
    : 0

  return {
    poolInfo,
    currentPrice,
    isLoading,
    refetch
  }
}