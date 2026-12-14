import type { InputHTMLAttributes } from 'react'
import type { Delivery } from '@/lib/store-input'

export function Field({ label, error, id, ...props }: InputHTMLAttributes<HTMLInputElement> & { label: string; error?: string; id: string }) {
  return <div className="form-field"><label htmlFor={id}>{label}</label><input {...props} id={id} aria-invalid={!!error} aria-describedby={error ? `${id}-error` : undefined}/>{error && <p className="field-error" id={`${id}-error`}>{error}</p>}</div>
}
export const blankDelivery: Delivery = { name: '', phone: '', address: '', city: '', state: '', postcode: '' }
export function DeliveryFields({ value, onChange, errors, prefix = 'delivery' }: { value: Delivery; onChange: (v: Delivery) => void; errors: Record<string, string>; prefix?: string }) {
  return <div className="form-grid">{([
    ['name', 'Full name', 'name'], ['phone', 'Mobile number (10 digits)', 'tel-national'], ['address', 'Street address', 'street-address'], ['city', 'City', 'address-level2'], ['state', 'State', 'address-level1'], ['postcode', 'PIN code (6 digits)', 'postal-code'],
  ] as const).map(([key, label, autoComplete]) => <div key={key} className={key === 'address' ? 'col-span-full' : ''}><Field id={`${prefix}-${key}`} label={label} value={value[key]} onChange={e => onChange({ ...value, [key]: e.target.value })} error={errors[key]} required autoComplete={autoComplete} maxLength={key === 'address' ? 250 : key === 'phone' ? 10 : key === 'postcode' ? 6 : 80} inputMode={key === 'phone' || key === 'postcode' ? 'numeric' : 'text'}/></div>)}</div>
}
