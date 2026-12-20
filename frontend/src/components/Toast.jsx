import { AlertIcon, CheckIcon, InfoIcon } from './Icons'

export default function Toast({ toasts }) {
  if (!toasts || toasts.length === 0) return null

  return (
    <div className="toast-container" aria-live="polite">
      {toasts.map((t) => (
        <div key={t.id} className={`toast ${t.type || 'info'}`}>
          {t.type === 'success' && <CheckIcon size={15} style={{ color: 'var(--success)' }} />}
          {t.type === 'error' && <AlertIcon size={15} style={{ color: 'var(--danger)' }} />}
          {t.type !== 'success' && t.type !== 'error' && (
            <InfoIcon size={15} style={{ color: 'var(--accent)' }} />
          )}
          <span>{t.message}</span>
        </div>
      ))}
    </div>
  )
}
