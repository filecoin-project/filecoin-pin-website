import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { Landing } from './landing.tsx'

const theme = vi.hoisted(() => ({ theme: 'light', toggleTheme: vi.fn() }))
vi.mock('../../context/theme-provider.tsx', () => ({ useTheme: () => theme }))

const wallet = vi.hoisted(() => ({ busy: false }))
vi.mock('../../context/browser-wallet-provider.tsx', () => ({ useBrowserWallet: () => wallet }))
vi.mock('./wallet-controls.tsx', () => ({ WalletControls: () => <button type="button">WalletConnect</button> }))

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
  wallet.busy = false
  theme.theme = 'light'
  theme.toggleTheme.mockClear()
})

function launch(source: Window | null) {
  act(() => {
    window.dispatchEvent(new MessageEvent('message', { origin: location.origin, source, data: 'open-drive' }))
  })
}

describe('landing wallet chooser', () => {
  it('points returning users on drive.filecoin.io back to their original browser storage', () => {
    vi.stubGlobal('location', new URL('https://drive.filecoin.io/?utm_source=site#example'))
    const view = render(<Landing />)
    launch(view.container.querySelector('iframe')?.contentWindow ?? null)
    const link = screen.getByRole('link', { name: 'pin.filecoin.cloud' })
    expect(link.getAttribute('href')).toBe('https://pin.filecoin.cloud/')
    expect(screen.getByText(/pending uploads, deletions/)).toBeTruthy()
  })

  it.each(['https://pin.filecoin.cloud', 'https://preview.example.com'])('omits the migration note on %s', (origin) => {
    vi.stubGlobal('location', new URL(origin))
    const view = render(<Landing />)
    launch(view.container.querySelector('iframe')?.contentWindow ?? null)
    expect(screen.getByRole('dialog')).toBeTruthy()
    expect(screen.queryByRole('link', { name: 'pin.filecoin.cloud' })).toBeNull()
  })

  it('releases its modal while connecting and returns when the connection is cancelled', () => {
    const view = render(<Landing />)
    launch(view.container.querySelector('iframe')?.contentWindow ?? null)
    expect(screen.getByRole('dialog', { name: 'Your wallet. Your drive.' })).toBeTruthy()

    wallet.busy = true
    view.rerender(<Landing />)
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(document.body.style.pointerEvents).not.toBe('none')

    wallet.busy = false
    view.rerender(<Landing />)
    expect(screen.getByRole('button', { name: 'WalletConnect' })).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Close' }))
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('only accepts launch messages from the landing iframe', () => {
    render(<Landing />)
    launch(window)
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('syncs theme changes to the iframe and accepts its theme toggle', () => {
    const view = render(<Landing />)
    const iframe = view.container.querySelector('iframe')
    if (!iframe?.contentWindow) throw new Error('Missing landing iframe')
    const postMessage = vi.spyOn(iframe.contentWindow, 'postMessage')
    fireEvent.load(iframe)
    expect(postMessage).toHaveBeenLastCalledWith({ type: 'drive-theme', theme: 'light' }, location.origin)
    theme.theme = 'dark'
    view.rerender(<Landing />)
    expect(postMessage).toHaveBeenLastCalledWith({ type: 'drive-theme', theme: 'dark' }, location.origin)
    act(() => {
      window.dispatchEvent(
        new MessageEvent('message', {
          origin: location.origin,
          source: iframe.contentWindow,
          data: 'toggle-theme',
        })
      )
    })
    expect(theme.toggleTheme).toHaveBeenCalledOnce()
  })
})
