import {
  activeEqPresetId,
  activeEqPresetLabel,
  applyEqPreset,
  EQ_GAIN_MAX,
  EQ_GAIN_MIN,
  eqEnabled,
  equalizerBands,
  equalizerPresets,
  getEqualizerGains,
  preamp,
  resetEqBandGains,
  setEqBandGain,
  toggleEq,
} from '../equalizer'

const Fader = ({
  label,
  value,
  change,
}: {
  label: string
  value: () => number
  change: (gain: number) => void
}) => (
  <label class="fader">
    <input
      type="range"
      min={EQ_GAIN_MIN}
      max={EQ_GAIN_MAX}
      step={0.5}
      value={value}
      on:input={(event) => change(event.currentTarget.valueAsNumber)}
      on:dblclick={() => change(0)}
      aria-label={label}
      aria-valuetext={() => `${value()} dB`}
      title={() => `${label} · ${value()} dB`}
    />
    <span data-compact={label === 'PREAMP' ? 'PRE' : label.replace('Hz', '')}>
      {label}
    </span>
  </label>
)

export const Equalizer = () => (
  <section class="equalizer" aria-label="Equalizer">
    <Fader label="PREAMP" value={preamp} change={(gain) => preamp.set(gain)} />
    <div class="eq-options">
      <button
        title="Enable equalizer"
        aria-pressed={eqEnabled}
        on:click={() => toggleEq()}
      >
        EQ
      </button>
      <button title="Reset equalizer" on:click={() => resetEqBandGains()}>
        FLAT
      </button>
      <label title={() => `Preset · ${activeEqPresetLabel()}`}>
        SET
        <select
          aria-label="Equalizer presets"
          value={activeEqPresetId}
          on:change={(event) => applyEqPreset(event.currentTarget.value)}
        >
          <option value="custom" disabled>
            Custom
          </option>
          {equalizerPresets.map(({ id, label }) => (
            <option value={id}>{label}</option>
          ))}
        </select>
      </label>
    </div>
    {equalizerBands.map((band, index) => (
      <Fader
        label={
          band.frequency < 1000
            ? band.frequency + 'Hz'
            : band.frequency / 1000 + 'kHz'
        }
        value={() => getEqualizerGains()[index]}
        change={(gain) => setEqBandGain({ index, gain })}
      />
    ))}
  </section>
)
