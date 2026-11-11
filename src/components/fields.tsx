import { useId, type ReactNode } from 'react'

// Small labelled inputs for the shipment forms. Each one shows its own error
// under the input and can be disabled (with the reason shown by the caller).

const inputClass = (error?: string) =>
  `w-full rounded-md border px-2.5 py-1.5 text-sm text-slate-900 outline-none focus:ring-2 focus:ring-blue-200 disabled:bg-slate-100 disabled:text-slate-500 ${
    error ? 'border-red-400' : 'border-slate-300 focus:border-blue-500'
  }`

interface BaseProps {
  label: string
  error?: string
  required?: boolean
  disabled?: boolean
  hint?: ReactNode
  className?: string
}

function Wrapper({ id, label, error, required, hint, className, children }: BaseProps & { id: string; children: ReactNode }) {
  return (
    <div className={className}>
      <label htmlFor={id} className="mb-1 block text-xs font-medium text-slate-600">
        {label}
        {required && <span className="ml-0.5 text-red-500">*</span>}
      </label>
      {children}
      {error ? (
        <p id={`${id}-error`} className="mt-1 text-xs text-red-600">
          {error}
        </p>
      ) : (
        hint && <p className="mt-1 text-xs text-slate-500">{hint}</p>
      )}
    </div>
  )
}

interface TextFieldProps extends BaseProps {
  value: string
  onChange: (value: string) => void
  type?: 'text' | 'number' | 'date' | 'email'
  placeholder?: string
}

export function TextField({ value, onChange, type = 'text', placeholder, ...base }: TextFieldProps) {
  const id = useId()
  return (
    <Wrapper id={id} {...base}>
      <input
        id={id}
        type={type}
        inputMode={type === 'number' ? 'decimal' : undefined}
        step={type === 'number' ? 'any' : undefined}
        min={type === 'number' ? 0 : undefined}
        value={value}
        placeholder={placeholder}
        disabled={base.disabled}
        aria-invalid={base.error ? true : undefined}
        aria-describedby={base.error ? `${id}-error` : undefined}
        className={inputClass(base.error)}
        onChange={(e) => onChange(e.target.value)}
      />
    </Wrapper>
  )
}

export function TextAreaField({ value, onChange, placeholder, ...base }: Omit<TextFieldProps, 'type'>) {
  const id = useId()
  return (
    <Wrapper id={id} {...base}>
      <textarea
        id={id}
        rows={2}
        value={value}
        placeholder={placeholder}
        disabled={base.disabled}
        aria-invalid={base.error ? true : undefined}
        className={inputClass(base.error)}
        onChange={(e) => onChange(e.target.value)}
      />
    </Wrapper>
  )
}

interface SelectFieldProps extends BaseProps {
  value: string
  onChange: (value: string) => void
  options: { value: string; label: string; disabled?: boolean }[]
  placeholder?: string
}

export function SelectField({ value, onChange, options, placeholder, ...base }: SelectFieldProps) {
  const id = useId()
  return (
    <Wrapper id={id} {...base}>
      <select
        id={id}
        value={value}
        disabled={base.disabled}
        aria-invalid={base.error ? true : undefined}
        className={inputClass(base.error)}
        onChange={(e) => onChange(e.target.value)}
      >
        {placeholder !== undefined && <option value="">{placeholder}</option>}
        {options.map((option) => (
          <option key={option.value} value={option.value} disabled={option.disabled}>
            {option.label}
          </option>
        ))}
      </select>
    </Wrapper>
  )
}

interface ChoiceChipsProps {
  label: string
  options: { value: string; label: string }[]
  selected: readonly string[]
  onChange: (selected: string[]) => void
  disabled?: boolean
}

/** Multi-select as toggle buttons (transport modes, required documents). */
export function ChoiceChips({ label, options, selected, onChange, disabled }: ChoiceChipsProps) {
  return (
    <fieldset disabled={disabled}>
      <legend className="mb-1 block text-xs font-medium text-slate-600">{label}</legend>
      <div className="flex flex-wrap gap-1.5">
        {options.map((option) => {
          const on = selected.includes(option.value)
          return (
            <button
              key={option.value}
              type="button"
              aria-pressed={on}
              onClick={() => onChange(on ? selected.filter((v) => v !== option.value) : [...selected, option.value])}
              className={`rounded-full border px-2.5 py-0.5 text-xs disabled:opacity-60 ${
                on ? 'border-blue-500 bg-blue-50 text-blue-700' : 'border-slate-300 bg-white text-slate-600 hover:bg-slate-50'
              }`}
            >
              {option.label}
            </button>
          )
        })}
      </div>
    </fieldset>
  )
}
