import type { ReactNode } from 'react'

export function SectionCard({ title, actions, children }: { title: string; actions?: ReactNode; children: ReactNode }) {
  return (
    <section className="rounded-lg border border-slate-200 bg-white" aria-label={title}>
      <header className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-4 py-3">
        <h2 className="text-sm font-semibold text-slate-800">{title}</h2>
        <div className="flex flex-wrap items-center gap-2">{actions}</div>
      </header>
      <div className="p-4">{children}</div>
    </section>
  )
}

export function SmallButton({
  children,
  onClick,
  disabled,
  variant = 'secondary',
  label,
}: {
  children: ReactNode
  onClick: () => void
  disabled?: boolean
  variant?: 'primary' | 'secondary' | 'danger'
  label?: string
}) {
  const styles = {
    primary: 'bg-blue-600 text-white hover:bg-blue-700',
    secondary: 'border border-slate-300 text-slate-700 hover:bg-slate-50',
    danger: 'border border-red-200 text-red-700 hover:bg-red-50',
  }
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={label}
      title={label}
      className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-medium disabled:cursor-not-allowed disabled:opacity-40 ${styles[variant]}`}
    >
      {children}
    </button>
  )
}

export function Field({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="text-xs text-slate-500">{label}</dt>
      <dd className="text-sm break-words text-slate-800">{value || <span className="text-slate-400">trống</span>}</dd>
    </div>
  )
}

export function SaveCancel({ onSave, onCancel, busy, saveLabel = 'Lưu' }: { onSave: () => void; onCancel: () => void; busy?: boolean; saveLabel?: string }) {
  return (
    <div className="mt-3 flex justify-end gap-2">
      <SmallButton onClick={onCancel} disabled={busy}>
        Huỷ
      </SmallButton>
      <SmallButton onClick={onSave} disabled={busy} variant="primary">
        {busy ? 'Đang lưu...' : saveLabel}
      </SmallButton>
    </div>
  )
}
