interface AlarmOverlayProps {
  visible: boolean
  message: string
  onDismiss: () => void
}

export function AlarmOverlay({ visible, message, onDismiss }: AlarmOverlayProps) {
  if (!visible) return null
  return (
    <div className="alarm-overlay" role="alertdialog" aria-live="assertive">
      <div className="alarm-card">
        <p className="eyebrow">Next drink</p>
        <h2>Time to sip</h2>
        <p>{message}</p>
        <button type="button" className="btn primary wide" onClick={onDismiss}>
          Got it
        </button>
      </div>
    </div>
  )
}
