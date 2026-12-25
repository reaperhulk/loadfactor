import { useEffect, useRef, type ReactNode } from 'react'

const FOCUSABLE = 'button, input, select, textarea, summary, a[href], [tabindex]'
const INTERACTIVE = 'button, input, select, textarea, summary, a[href], [role=button], [contenteditable=true]'
function focusable(node: HTMLElement) {
  return [...node.querySelectorAll<HTMLElement>(FOCUSABLE)].filter(el =>
    el.tabIndex >= 0 && !el.matches(':disabled') && !el.closest('[inert]') && el.getClientRects().length > 0,
  )
}

export function Dialog({ children, label, className, onClose, testId }: { children: ReactNode; label: string; className: string; onClose: () => void; testId?: string }) {
  const root = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null
    const node = root.current!
    // Native modal stacking keeps only the foremost dialog interactive, even
    // when a report and career-ending screen mount in the same update.
    node.showModal()
    const initial = node.querySelector<HTMLElement>('[data-dialog-initial-focus]') ?? focusable(node)[0] ?? node
    initial.focus({preventScroll:true})
    return () => {
      node.close()
      if (previous?.isConnected && !previous.closest('[inert]')) previous.focus({preventScroll:true})
    }
  }, [])
  return <dialog ref={root} role="dialog" aria-modal="true" aria-label={label} className={className} data-testid={testId} onClick={(e) => { if (e.target === e.currentTarget) onClose() }} onCancel={(e) => {
    // Escape while nothing inside has the focus: the browser asks instead.
    if (e.target !== e.currentTarget) return
    e.preventDefault(); onClose()
  }} onKeyDown={(e) => {
    if (e.key === ' ' && !(e.target as HTMLElement).closest(INTERACTIVE) && testId === 'report-card') { e.preventDefault(); onClose(); return }
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); onClose(); return }
    if (e.key !== 'Tab') return
    const nodes = focusable(root.current!), first = nodes[0], last = nodes.at(-1)
    if (!first) { e.preventDefault(); root.current?.focus(); return }
    // The report headline intentionally starts with tabindex=-1. Its first
    // Shift+Tab must stay in the dialog instead of escaping into the workspace.
    if (!nodes.includes(document.activeElement as HTMLElement)) { e.preventDefault(); (e.shiftKey ? last : first)?.focus() }
    else if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last?.focus() }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus() }
  }}>{children}</dialog>
}
