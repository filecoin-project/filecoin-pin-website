import { TIME_CONSTANTS } from '@filoz/synapse-core/utils'
import { calibration, TOKENS } from '@filoz/synapse-sdk'
import { getDepositedBalance, type PaymentStatus, validateGasRequirement } from 'filecoin-pin/core/payments'
import { getClientAddress } from 'filecoin-pin/core/synapse'
import { formatFIL, formatUSDFC } from 'filecoin-pin/core/utils'
import { UploadSetupError } from '../../utils/upload/upload-readiness.ts'
import { LOW_STORAGE_RUNWAY_DAYS } from './config.ts'
import type { Synapse } from './synapse.ts'

export function storageFundsStatus(account: {
  availableFunds: bigint
  debt: bigint
  lockupRatePerEpoch: bigint
  runwayInEpochs: bigint
}) {
  if (account.availableFunds <= 0n || account.debt > 0n) return 'needed'
  if (
    account.lockupRatePerEpoch > 0n &&
    account.runwayInEpochs < BigInt(LOW_STORAGE_RUNWAY_DAYS) * TIME_CONSTANTS.EPOCHS_PER_DAY
  )
    return 'low'
  return 'available'
}

export const shortenAddress = (address: string, visibleChars = 4) => {
  if (address.length <= visibleChars * 2) return address
  const prefix = address.slice(0, visibleChars + 2) // include 0x
  const suffix = address.slice(-visibleChars)
  return `${prefix}...${suffix}`
}

export interface WalletSnapshot {
  address: string
  network: string
  filBalance?: bigint
  filError?: string
  walletUsdfcBalance?: bigint
  formatted: { fil: string; usdfc: string }
  raw: Omit<PaymentStatus, 'filBalance' | 'walletUsdfcBalance'> & {
    filBalance?: bigint
    walletUsdfcBalance?: bigint
  }
}

async function readWalletFilBalance(synapse: Synapse): Promise<bigint> {
  try {
    return await synapse.payments.walletBalance({ token: TOKENS.FIL })
  } catch (cause) {
    throw new Error('Unable to check available FIL. Please try again.', { cause })
  }
}

export async function requireUploadGas(synapse: Synapse): Promise<void> {
  const balance = await readWalletFilBalance(synapse)
  const gas = validateGasRequirement(balance, synapse.chain.id === calibration.id)
  if (!gas.isValid) throw new UploadSetupError('gas', gas.errorMessage ?? 'Insufficient FIL for transaction fees.')
}

export async function fetchWalletSnapshot(synapse: Synapse): Promise<WalletSnapshot> {
  const { chain } = synapse
  const address = getClientAddress(synapse)
  const [fil, walletUsdfcBalance, filecoinPayBalance, currentAllowances] = await Promise.all([
    // Keep usable payment data when only the FIL read fails.
    readWalletFilBalance(synapse).then(
      (balance) => ({ balance, error: undefined }),
      (error: Error) => ({ balance: undefined, error: error.message })
    ),
    synapse.payments.walletBalance({ token: TOKENS.USDFC }).catch(() => undefined),
    getDepositedBalance(synapse),
    synapse.payments.serviceApproval({ service: chain.contracts.fwss.address }),
  ])
  const isCalibration = chain.id === calibration.id
  const usdfcLabel = isCalibration ? 'tUSDFC' : 'USDFC'
  return {
    address,
    network: isCalibration ? 'calibration' : 'mainnet',
    filBalance: fil.balance,
    filError: fil.error,
    walletUsdfcBalance,
    formatted: {
      fil: fil.balance === undefined ? 'Unavailable' : formatFIL(fil.balance, isCalibration, 2),
      usdfc: walletUsdfcBalance === undefined ? 'Unavailable' : `${formatUSDFC(walletUsdfcBalance, 2)} ${usdfcLabel}`,
    },
    raw: {
      address,
      network: chain.name,
      chainId: chain.id,
      filBalance: fil.balance,
      walletUsdfcBalance,
      filecoinPayBalance,
      currentAllowances,
    },
  }
}
