import { CircleHelp } from 'lucide-react'
import { useId, useRef, useState } from 'react'

/** Native top-layer help: mouse, keyboard, touch, Escape and outside dismissal. */
export default function Help({ label, children }: { label: string; children: string }) {
  const id = useId()
  const panel = useRef<HTMLSpanElement>(null)
  const trigger = useRef<HTMLButtonElement>(null)
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const [open, setOpen] = useState(false)
  function show() {
    clearTimeout(timer.current)
    const box = trigger.current?.getBoundingClientRect()
    if (!box || !panel.current) return
    const width = Math.min(300, window.innerWidth - 32)
    panel.current.style.left = `${Math.max(16, Math.min(box.left, window.innerWidth - width - 16))}px`
    panel.current.style.top = `${Math.max(16, Math.min(box.bottom + 8, window.innerHeight - 190))}px`
    panel.current.showPopover()
  }
  function leave() {
    timer.current = setTimeout(() => {
      if (document.activeElement !== trigger.current) panel.current?.hidePopover()
    }, 180)
  }
  return (
    <span className="context-help" onMouseLeave={leave}>
      <button
        ref={trigger}
        type="button"
        className="help-trigger"
        aria-label={`About ${label}`}
        aria-expanded={open}
        aria-describedby={id}
        onBlur={leave}
        onMouseEnter={() => {
          if (window.matchMedia('(hover: hover)').matches) show()
        }}
        onFocus={(event) => {
          if (event.currentTarget.matches(':focus-visible')) show()
        }}
        onClick={() => {
          if (open) panel.current?.hidePopover()
          else show()
        }}
      >
        <CircleHelp aria-hidden="true" />
      </button>
      <span
        id={id}
        ref={panel}
        popover="auto"
        role="tooltip"
        className="help-panel"
        onToggle={(event) => setOpen(event.newState === 'open')}
        onMouseEnter={() => clearTimeout(timer.current)}
        onMouseLeave={leave}
      >
        <strong>{label}</strong>
        {children}
      </span>
    </span>
  )
}
