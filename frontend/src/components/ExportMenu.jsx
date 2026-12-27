import { useEffect, useRef, useState } from 'react'
import { exportCv } from '../cv/exportCv'

/**
 * "Exporter" button with a PDF / DOCX choice. `getCv` returns the full CV
 * (the dashboard only has summaries, so it fetches it on demand).
 */
export default function ExportMenu({ getCv, onError, className = '', buttonClass }) {
  const [open, setOpen] = useState(false)
  const [busy, setBusy] = useState(false)
  const ref = useRef(null)

  useEffect(() => {
    if (!open) return
    const close = (e) => !ref.current?.contains(e.target) && setOpen(false)
    document.addEventListener('mousedown', close)
    return () => document.removeEventListener('mousedown', close)
  }, [open])

  const run = async (format) => {
    setOpen(false)
    setBusy(true)
    try {
      await exportCv(await getCv(), format)
    } catch (e) {
      onError?.(`Export impossible : ${e.message}`)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div ref={ref} className={`relative ${className}`}>
      <button type="button" disabled={busy} onClick={() => setOpen((o) => !o)} className={buttonClass} aria-haspopup="menu" aria-expanded={open}>
        {busy ? 'Export…' : 'Exporter ▾'}
      </button>
      {open && (
        <div role="menu" className="absolute right-0 z-20 mt-1 w-36 overflow-hidden rounded-lg bg-white py-1 text-sm shadow-lg ring-1 ring-slate-200">
          <button role="menuitem" onClick={() => run('pdf')} className="block w-full px-3 py-1.5 text-left hover:bg-slate-50">PDF</button>
          <button role="menuitem" onClick={() => run('docx')} className="block w-full px-3 py-1.5 text-left hover:bg-slate-50">Word (DOCX)</button>
        </div>
      )}
    </div>
  )
}
