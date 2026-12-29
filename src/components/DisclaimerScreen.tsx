interface DisclaimerScreenProps {
  onAccept: () => void
}

export function DisclaimerScreen({ onAccept }: DisclaimerScreenProps) {
  return (
    <main className="screen">
      <p className="eyebrow">Mummified</p>
      <h1>Pace the evening, roughly.</h1>
      <p className="lede">
        This app estimates a blood-alcohol curve from weight, sex, drinks, and time, then
        suggests when a next sip might keep you near a target promille.
      </p>

      <section className="notice" aria-labelledby="disclaimer-title">
        <h2 id="disclaimer-title">Estimates only</h2>
        <p>
          All BAC / promille values are <strong>rough educational pacing estimates</strong>.
          They are not medical advice, not a lab measurement, and not a measure of fitness
          to drive, work, or make safety decisions.
        </p>
        <ul>
          <li>Bodies absorb and eliminate alcohol differently.</li>
          <li>Never drive after drinking, regardless of what this app shows.</li>
          <li>If you feel unwell, stop drinking and seek help.</li>
        </ul>
      </section>

      <button type="button" className="btn primary wide" onClick={onAccept}>
        I understand — continue
      </button>
    </main>
  )
}
