import { useAccount } from 'wagmi'

export default function DEXContainer() {
  const { isConnected } = useAccount()

  if (!isConnected) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <div className="text-center">
          <div className="text-6xl mb-4">👛</div>
          <h2 className="text-2xl font-bold mb-2">Connect Your Wallet</h2>
          <p className="text-slate-400">
            Connect your wallet to start trading on SimpleDEX
          </p>
        </div>
      </div>
    )
  }

  return (
    <div className="glass rounded-2xl p-6 max-w-2xl mx-auto">
      <h2 className="text-xl font-bold mb-4">Swap Interface</h2>
      <p className="text-slate-400">
        Swap interface akan ditambahkan di sini...
      </p>
    </div>
  )
}