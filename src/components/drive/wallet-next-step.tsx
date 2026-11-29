import { ArrowRight, Check, Loader2, TriangleAlert } from 'lucide-react'
import { useBrowserWallet } from '../../context/browser-wallet-provider.tsx'
import { useFilecoinPinContext } from '../../hooks/use-filecoin-pin-context.ts'
import { LOW_STORAGE_RUNWAY_DAYS } from '../../lib/filecoin-pin/config.ts'
import { ButtonBase as Button } from '../ui/button/button-base.tsx'

export type { SetupTarget } from '../../utils/upload/upload-readiness.ts'

import { useUploadReadiness } from '../../hooks/use-upload-readiness.ts'
import type { SetupTarget } from '../../utils/upload/upload-readiness.ts'

export function WalletNextStep({
  onReview,
  onContinue,
  pendingFunding = false,
}: {
  onReview: (target: SetupTarget) => void
  onContinue: () => void
  pendingFunding?: boolean
}) {
  const readiness = useUploadReadiness()
  const blocker = readiness.blockers[0]
  const connection = useBrowserWallet()
  const { storageSetup, refreshWallet, encryption } = useFilecoinPinContext()
  const encryptionReady = encryption.ready
  const fundsLow = storageSetup?.fundsStatus === 'low'
  const disabled =
    connection.busy || connection.uploading || connection.deleting || Boolean(connection.pendingTransaction)
  let title: string
  let description: string
  let target: SetupTarget | undefined
  let action: string | undefined
  let ready = false
  let checking = false
  let retry = false
  if (connection.pendingTransaction) {
    title = readiness.message
    description = 'Your transaction has not been confirmed yet. Check its status before submitting again.'
    checking = true
  } else if (connection.busy) {
    title = 'Complete the request in your wallet'
    description = 'Confirm or cancel the open wallet request to continue.'
    checking = true
  } else if (readiness.checkFailed) {
    title = 'Unable to check storage setup'
    description = 'Your balances or payment approval could not be verified. Retry the checks before continuing.'
    action = 'Retry checks'
    retry = true
  } else if (readiness.checking) {
    title = 'Checking storage setup…'
    description = 'Checking your session, balances and payment approval.'
    checking = true
  } else if (blocker) {
    const guidance = {
      session: {
        title: 'Authorize this browser',
        description: 'Review the session permissions and choose how long this browser can upload and delete files.',
        action: 'Review session authorization',
      },
      encryption: connection.session?.encryption
        ? {
            title: 'Restore encryption access',
            description: 'Restore encryption access to continue uploading.',
            action: 'Restore encryption access',
          }
        : {
            title: 'Add your encryption key',
            description: 'Set up your encryption key to upload files securely.',
            action: 'Review encryption key',
          },
      unsupported_wallet: { title: 'Use a supported wallet', description: blocker.message, action: 'Review wallet' },
      gas: {
        title: 'Add FIL for transaction fees',
        description: 'Send FIL to your connected wallet, then refresh balances. FIL pays gas; USDFC pays for storage.',
        action: 'Review gas balance',
      },
      deposit: {
        title: 'Add funds to resume uploads',
        description: `New uploads pause when available storage funds cover less than ${LOW_STORAGE_RUNWAY_DAYS} days. The deposit estimate below defaults to 30 days. Each upload checks that at least ${LOW_STORAGE_RUNWAY_DAYS} days remain after adding the selected files.`,
        action: 'Go to deposit',
      },
      approval: {
        title: 'Approve storage payments',
        description: 'Your storage account has funds. Review the approval so storage services can charge this balance.',
        action: 'Review payment approval',
      },
      unknown: { title: 'Confirm storage setup', description: blocker.message, action: 'Refresh balances' },
    }[blocker.code]
    title = guidance.title
    description = guidance.description
    action = guidance.action
    target = blocker.target
    retry = blocker.code === 'unknown'
  } else if (pendingFunding) {
    title = 'An upload is waiting for funding'
    description =
      'Review the waiting upload below. After depositing or approving payments, recheck funding to continue.'
    action = 'Review waiting upload'
    target = 'deposit'
  } else if (readiness.canUpload) {
    title = 'Ready to upload'
    description = `Each upload checks its actual costs and keeps at least ${LOW_STORAGE_RUNWAY_DAYS} days of storage funds available after uploading.`
    action = 'Continue to upload'
    ready = true
  } else {
    title = 'Confirm storage setup'
    description = 'Refresh balances to confirm your setup before uploading.'
    action = 'Refresh balances'
    retry = true
  }
  const steps = [
    {
      key: 'gas',
      label: 'Gas',
      complete: storageSetup?.gasReady,
      status: storageSetup?.gasError
        ? 'Unable to verify gas balance'
        : storageSetup?.gasReady
          ? 'Gas balance sufficient'
          : 'Gas balance insufficient',
    },
    {
      key: 'session',
      label: 'Session',
      complete: connection.sessionStatus === 'active',
      status:
        connection.sessionStatus === 'checking'
          ? 'Checking session authorization'
          : connection.sessionStatus === 'active'
            ? 'Session authorized'
            : 'Session not authorized',
    },
    {
      key: 'encryption',
      label: 'Encryption',
      complete: encryptionReady,
      status: encryptionReady ? 'Encryption key added' : 'Encryption key needed',
    },
    {
      key: 'deposit',
      label: 'Funds',
      complete: storageSetup?.depositReady,
      warning: fundsLow,
      status: fundsLow
        ? 'Storage funds running low'
        : storageSetup?.depositReady
          ? 'Storage funds available'
          : 'Storage funds needed',
    },
    {
      key: 'approval',
      label: 'Payments',
      complete: storageSetup?.approvalReady,
      status: storageSetup?.approvalReady ? 'Storage payments approved' : 'Storage payments not approved',
    },
  ]
  return (
    <section aria-label="Next step" className="border-b border-border pb-5">
      <div className="flex items-center justify-between text-xs">
        <p className="font-medium text-foreground">Upload setup</p>
        <p className="tabular-nums text-muted">
          {steps.filter((step) => step.complete).length} of {steps.length} ready
        </p>
      </div>
      <ol aria-label="Storage setup checklist" className="mt-4 grid grid-cols-5">
        {steps.map((step, index) => (
          <li aria-label={step.status} className="relative flex flex-col items-center gap-1.5" key={step.key}>
            {index < steps.length - 1 && (
              <span
                aria-hidden="true"
                className="absolute left-[calc(50%+14px)] top-2.5 h-px w-[calc(100%-28px)] bg-border"
              />
            )}
            <span
              aria-hidden="true"
              className={`relative flex h-5 w-5 items-center justify-center rounded-full text-[10px] font-medium ${step.warning ? 'bg-warning-surface text-warning' : step.complete ? 'bg-emerald-500/10 text-success' : target === step.key ? 'bg-brand-800/15 text-accent' : 'bg-surface-raised text-muted'}`}
            >
              {step.warning ? <TriangleAlert size={12} /> : step.complete ? <Check size={12} /> : index + 1}
            </span>
            <span className={`text-[11px] ${target === step.key ? 'font-medium text-accent' : 'text-muted'}`}>
              {step.label}
            </span>
          </li>
        ))}
      </ol>
      <div className="mt-5" role="status">
        <h3 className="flex items-center gap-2 text-sm font-semibold text-foreground">
          {checking && (
            <Loader2 aria-hidden="true" className="animate-spin motion-reduce:animate-none text-muted" size={14} />
          )}
          {title}
        </h3>
        <p className="mt-1 text-xs leading-5 text-muted">{description}</p>
      </div>
      {action && (
        <div className="mt-3 flex flex-wrap gap-2">
          <Button
            className="min-h-8 w-auto gap-1.5 px-3 py-1.5 text-xs"
            disabled={disabled}
            onClick={() => {
              if (ready && readiness.canUpload) onContinue()
              else if (retry) void refreshWallet()
              else if (target) onReview(target)
            }}
            size="sm"
            variant={ready ? 'primary' : 'secondary'}
          >
            {action}
            {!retry && <ArrowRight aria-hidden="true" size={13} />}
          </Button>
          {target === 'gas' && (
            <Button
              className="min-h-8 w-auto px-3 py-1.5 text-xs"
              disabled={disabled}
              onClick={() => void refreshWallet()}
              size="sm"
              variant="secondary"
            >
              Refresh balances
            </Button>
          )}
        </div>
      )}
    </section>
  )
}
