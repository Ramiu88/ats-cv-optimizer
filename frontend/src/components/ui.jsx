import { useCallback, useEffect, useRef, useState } from 'react'

const cx = (...c) => c.filter(Boolean).join(' ')

const BUTTON_VARIANTS = {
  primary: 'bg-brand-600 text-white hover:bg-brand-700 disabled:bg-brand-600/50',
  secondary: 'bg-white text-slate-700 ring-1 ring-slate-300 hover:bg-slate-50',
  ghost: 'text-slate-600 hover:bg-slate-100',
  danger: 'text-red-600 hover:bg-red-50',
}

export function Button({ variant = 'primary', className, ...props }) {
  return (
    <button
      className={cx(
        'inline-flex items-center justify-center gap-2 rounded-lg px-3.5 py-2 text-sm font-medium transition disabled:cursor-not-allowed',
        BUTTON_VARIANTS[variant],
        className,
      )}
      {...props}
    />
  )
}

export function Card({ className, children }) {
  return <div className={cx('rounded-xl bg-white p-5 shadow-sm ring-1 ring-slate-200', className)}>{children}</div>
}

export function PageHeader({ title, subtitle, actions }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="text-2xl font-semibold text-slate-900">{title}</h1>
        {subtitle && <p className="mt-1 text-sm text-slate-500">{subtitle}</p>}
      </div>
      {actions && <div className="flex gap-2">{actions}</div>}
    </div>
  )
}

const inputCls =
  'w-full rounded-lg border-0 bg-white px-3 py-2 text-sm ring-1 ring-slate-300 placeholder:text-slate-400 focus:ring-2 focus:ring-brand-500 focus:outline-none'

export function Field({ label, hint, textarea, className, ...props }) {
  const Tag = textarea ? 'textarea' : 'input'
  return (
    <label className={cx('block', className)}>
      {label && <span className="mb-1 block text-xs font-medium text-slate-600">{label}</span>}
      <Tag className={cx(inputCls, textarea && 'min-h-24 resize-y')} {...props} />
      {hint && <span className="mt-1 block text-xs text-slate-400">{hint}</span>}
    </label>
  )
}

export function Select({ label, children, className, ...props }) {
  return (
    <label className={cx('block', className)}>
      {label && <span className="mb-1 block text-xs font-medium text-slate-600">{label}</span>}
      <select className={inputCls} {...props}>{children}</select>
    </label>
  )
}

export function Alert({ kind = 'error', children }) {
  if (!children) return null
  const styles = {
    error: 'bg-red-50 text-red-700 ring-red-200',
    info: 'bg-brand-50 text-brand-700 ring-brand-100',
    success: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
  }
  return <div className={cx('rounded-lg px-3 py-2 text-sm ring-1', styles[kind])}>{children}</div>
}

export function Spinner({ label = 'Chargement…' }) {
  return (
    <div className="flex items-center gap-2 py-10 text-sm text-slate-500" role="status">
      <span className="size-4 animate-spin rounded-full border-2 border-slate-300 border-t-brand-600" />
      {label}
    </div>
  )
}

export function Empty({ title, children }) {
  return (
    <div className="rounded-xl border border-dashed border-slate-300 px-6 py-10 text-center">
      <p className="font-medium text-slate-700">{title}</p>
      {children && <div className="mt-2 text-sm text-slate-500">{children}</div>}
    </div>
  )
}

export const pct = (x) => (x == null ? '—' : `${Math.round(x * 100)} %`)

export function scoreColor(x) {
  if (x == null) return 'text-slate-400'
  if (x >= 0.7) return 'text-emerald-600'
  if (x >= 0.45) return 'text-amber-600'
  return 'text-red-600'
}

export function ScoreRing({ value, size = 96, label }) {
  const r = 40
  const c = 2 * Math.PI * r
  const v = Math.max(0, Math.min(1, value ?? 0))
  return (
    <div className="flex flex-col items-center">
      <svg width={size} height={size} viewBox="0 0 100 100" className={scoreColor(value)}>
        <circle cx="50" cy="50" r={r} fill="none" stroke="currentColor" strokeOpacity=".15" strokeWidth="10" />
        <circle
          cx="50" cy="50" r={r} fill="none" stroke="currentColor" strokeWidth="10" strokeLinecap="round"
          strokeDasharray={`${v * c} ${c}`} transform="rotate(-90 50 50)"
        />
        <text x="50" y="56" textAnchor="middle" className="fill-slate-800 text-[20px] font-semibold">
          {Math.round(v * 100)}
        </text>
      </svg>
      {label && <span className="mt-1 text-xs font-medium text-slate-500">{label}</span>}
    </div>
  )
}

export function Bar({ value, className }) {
  return (
    <div className={cx('h-2 w-full overflow-hidden rounded-full bg-slate-100', className)}>
      <div className="h-full rounded-full bg-brand-500" style={{ width: `${Math.round((value ?? 0) * 100)}%` }} />
    </div>
  )
}

export function Chip({ tone = 'slate', children }) {
  const tones = {
    slate: 'bg-slate-100 text-slate-700',
    green: 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200',
    red: 'bg-red-50 text-red-700 ring-1 ring-red-200',
    amber: 'bg-amber-50 text-amber-800 ring-1 ring-amber-200',
  }
  return <span className={cx('inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium', tones[tone])}>{children}</span>
}

/**
 * Runs an async loader, exposing data / error / loading and a reload().
 * Runs once per deps change, even under StrictMode's double effect in dev,
 * because some loaders (comparison, readability) record an analysis.
 */
export function useAsync(fn, deps = []) {
  const [state, setState] = useState({ data: null, error: null, loading: true })
  const lastRun = useRef(null)
  const run = useCallback(fn, deps)
  const reload = useCallback(() => {
    setState((s) => ({ ...s, loading: true, error: null }))
    return run()
      .then((data) => setState({ data, error: null, loading: false }))
      .catch((error) => setState({ data: null, error, loading: false }))
  }, [run])
  useEffect(() => {
    if (lastRun.current === reload) return
    lastRun.current = reload
    reload()
  }, [reload])
  return { ...state, reload, setData: (data) => setState((s) => ({ ...s, data })) }
}
