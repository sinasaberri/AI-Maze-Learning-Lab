import { BookOpen, Settings2, X } from 'lucide-react'
import { useRef, useState } from 'react'
import type { ReactNode } from 'react'

export default function Modal({
  title,
  trigger,
  onOpen,
  children,
}: {
  title: string
  trigger: string
  onOpen?: () => void
  children: (close: () => void) => ReactNode
}) {
  const ref = useRef<HTMLDialogElement>(null)
  const [open, setOpen] = useState(false)
  return (
    <>
      <button
        className="button secondary"
        onClick={() => {
          onOpen?.()
          setOpen(true)
          ref.current?.showModal()
        }}
      >
        {trigger === 'Settings' ? (
          <Settings2 aria-hidden="true" />
        ) : (
          <BookOpen aria-hidden="true" />
        )}
        <span>{trigger}</span>
      </button>
      <dialog ref={ref} className="dialog" aria-label={title} onClose={() => setOpen(false)}>
        <div className="dialog-heading">
          <h2>{title}</h2>
          <button
            className="button icon-button"
            aria-label="Close dialog"
            onClick={() => ref.current?.close()}
          >
            <X aria-hidden="true" />
          </button>
        </div>
        {open && children(() => ref.current?.close())}
      </dialog>
    </>
  )
}
