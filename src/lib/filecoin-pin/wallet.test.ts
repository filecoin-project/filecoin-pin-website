import { TIME_CONSTANTS } from '@filoz/synapse-core/utils'
import { calibration, mainnet, TOKENS } from '@filoz/synapse-sdk'
import { describe, expect, it, vi } from 'vitest'
import { LOW_STORAGE_RUNWAY_DAYS } from './config.ts'
import type { Synapse } from './synapse.ts'
import { fetchWalletSnapshot, storageFundsStatus } from './wallet.ts'

function walletFixture(chain: typeof mainnet) {
  const filBalance = vi.fn<() => Promise<bigint>>().mockResolvedValue(1_234_000_000_000_000_000n)
  const usdfcBalance = vi.fn<() => Promise<bigint>>().mockResolvedValue(5_678_000_000_000_000_000n)
  const synapse = {
    chain,
    client: { account: { address: '0xabc' } },
    payments: {
      walletBalance: ({ token }: { token: string }) => (token === TOKENS.FIL ? filBalance() : usdfcBalance()),
      accountInfo: vi.fn().mockResolvedValue({ funds: 10n ** 18n }),
      serviceApproval: vi.fn().mockResolvedValue({}),
    },
  } as unknown as Synapse
  return { synapse, filBalance, usdfcBalance }
}

it.each([
  ['needed', 0n, 0n, 1n, 0n],
  ['needed', 1n, 1n, 1n, 0n],
  ['low', 100n, 0n, 1n, 100n],
  ['available', 1n, 0n, 0n, 0n],
  ['available', 100n, 0n, 1n, BigInt(LOW_STORAGE_RUNWAY_DAYS) * TIME_CONSTANTS.EPOCHS_PER_DAY],
] as const)(
  'classifies %s funds from unreserved balance and current charges',
  (status, availableFunds, debt, lockupRatePerEpoch, runwayInEpochs) => {
    expect(storageFundsStatus({ availableFunds, debt, lockupRatePerEpoch, runwayInEpochs })).toBe(status)
  }
)

describe('fetchWalletSnapshot', () => {
  it('formats calibration balances', async () => {
    const { synapse } = walletFixture(calibration)
    const snapshot = await fetchWalletSnapshot(synapse)

    expect(snapshot.formatted).toEqual({ fil: '1.23 tFIL', usdfc: '5.68 tUSDFC' })
  })

  it('formats mainnet balances', async () => {
    const { synapse } = walletFixture(mainnet)
    const snapshot = await fetchWalletSnapshot(synapse)

    expect(snapshot.formatted).toEqual({ fil: '1.23 FIL', usdfc: '5.68 USDFC' })
  })

  it('keeps payment balances visible and distinguishes a failed FIL read from zero', async () => {
    const { synapse, filBalance } = walletFixture(mainnet)
    filBalance.mockRejectedValueOnce(new Error('HTTP 429 Too Many Requests'))
    await expect(fetchWalletSnapshot(synapse)).resolves.toMatchObject({
      filBalance: undefined,
      filError: 'Unable to check available FIL. Please try again.',
      formatted: { fil: 'Unavailable', usdfc: '5.68 USDFC' },
    })

    filBalance.mockResolvedValueOnce(0n)
    await expect(fetchWalletSnapshot(synapse)).resolves.toMatchObject({ filBalance: 0n, filError: undefined })
  })

  it('distinguishes a failed wallet USDFC read from zero while keeping the storage deposit', async () => {
    const { synapse, usdfcBalance } = walletFixture(mainnet)
    usdfcBalance.mockRejectedValueOnce(new Error('HTTP 429 Too Many Requests'))
    await expect(fetchWalletSnapshot(synapse)).resolves.toMatchObject({
      walletUsdfcBalance: undefined,
      formatted: { fil: '1.23 FIL', usdfc: 'Unavailable' },
      raw: { filecoinPayBalance: 10n ** 18n },
    })

    usdfcBalance.mockResolvedValueOnce(0n)
    await expect(fetchWalletSnapshot(synapse)).resolves.toMatchObject({
      walletUsdfcBalance: 0n,
      formatted: { usdfc: '0.00 USDFC' },
    })
  })
})
