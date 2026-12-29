import { useState, type FormEvent } from 'react'
import { DRINK_PRESETS } from '../lib/drinks'
import { alcoholGrams } from '../lib/bac'

interface DrinkLoggerProps {
  onLog: (name: string, volumeMl: number, abvPercent: number) => void
}

export function DrinkLogger({ onLog }: DrinkLoggerProps) {
  const [volumeMl, setVolumeMl] = useState('330')
  const [abv, setAbv] = useState('4.7')
  const [customName, setCustomName] = useState('Custom drink')

  const grams = alcoholGrams(Number(volumeMl) || 0, Number(abv) || 0)

  const handleCustom = (event: FormEvent) => {
    event.preventDefault()
    const volume = Number(volumeMl)
    const abvPercent = Number(abv)
    if (!Number.isFinite(volume) || volume <= 0 || !Number.isFinite(abvPercent) || abvPercent <= 0) {
      return
    }
    onLog(customName.trim() || 'Custom drink', volume, abvPercent)
  }

  return (
    <section className="panel">
      <h2>Log drink</h2>
      <div className="preset-grid">
        {DRINK_PRESETS.map((preset) => (
          <button
            key={preset.id}
            type="button"
            className="btn secondary"
            onClick={() => onLog(preset.name, preset.volumeMl, preset.abvPercent)}
          >
            {preset.name}
          </button>
        ))}
      </div>

      <form className="custom-drink" onSubmit={handleCustom}>
        <label className="field">
          <span>Custom name</span>
          <input value={customName} onChange={(e) => setCustomName(e.target.value)} />
        </label>
        <div className="grid-2">
          <label className="field">
            <span>Volume (ml)</span>
            <input inputMode="decimal" value={volumeMl} onChange={(e) => setVolumeMl(e.target.value)} />
          </label>
          <label className="field">
            <span>ABV %</span>
            <input inputMode="decimal" value={abv} onChange={(e) => setAbv(e.target.value)} />
          </label>
        </div>
        <p className="muted">≈ {grams.toFixed(1)} g alcohol</p>
        <button type="submit" className="btn primary wide">
          Log custom drink
        </button>
      </form>
    </section>
  )
}
