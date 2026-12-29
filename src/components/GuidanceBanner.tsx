interface GuidanceBannerProps {
  onDismiss: () => void
}

export function GuidanceBanner({ onDismiss }: GuidanceBannerProps) {
  return (
    <aside className="banner">
      <p>
        Phones cannot reliably alarm while locked or asleep. Keep this tab open with Wake
        Lock on, disable auto-lock, or check back about every 5 minutes.
      </p>
      <button type="button" className="btn ghost compact" onClick={onDismiss}>
        Dismiss
      </button>
    </aside>
  )
}
