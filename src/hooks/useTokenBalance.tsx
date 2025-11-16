import { useAccount, useReadContract } from 'wagmi'
import { ERC20_ABI, CONTRACTS } from '../constants'
import type { Token } from '../types/defi'

export const useTokenBalance = (token?: Token) => {
  const { address } = useAccount()

  // Get token balance
  const {
    data: balance,
    isLoading: isLoadingBalance,
    refetch: refetchBalance
  } = useReadContract({
    address: token?.address,
    abi: ERC20_ABI,
    functionName: 'balanceOf',
    args: address ? [address] : undefined,
    query: {
      enabled: !!address && !!token,
      refetchInterval: 30000, // Refetch setiap 30 detik
    }
  })

  // Get allowance untuk SimpleDEX contract
  const {
    data: allowance,
    isLoading: isLoadingAllowance,
    refetch: refetchAllowance
  } = useReadContract({
    address: token?.address,
    abi: ERC20_ABI,
    functionName: 'allowance',
    args: address ? [address, CONTRACTS.SIMPLE_DEX] : undefined,
    query: {
      enabled: !!address && !!token,
      refetchInterval: 30000,
    }
  })

  return {
    balance: (balance as bigint) ?? 0n,
    allowance: (allowance as bigint) ?? 0n,
    isLoading: isLoadingBalance || isLoadingAllowance,
    refetch: () => {
      refetchBalance()
      refetchAllowance()
    }
  }
}