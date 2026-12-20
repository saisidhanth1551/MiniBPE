import { useEffect, useMemo, useState } from 'react'
import {
  decodeHexInfo,
  formatCompactLabel,
  formatHexSpaced,
  simulateMergeSteps,
} from '../utils/bytes'
import {
  ArrowRightIcon,
  LayersIcon,
  PauseIcon,
  PlayIcon,
  StepBackIcon,
  StepForwardIcon,
} from './Icons'

export default function MergesTab({
  merges,
  vocabulary,
  isTrained,
  text,
  onTextChange,
  highlightedMergeStep,
  onSelectMergeStep,
}) {
  const [simStep, setSimStep] = useState(0)
  const [playing, setPlaying] = useState(false)
  const [subView, setSubView] = useState('playback')

  const steps = useMemo(
    () => simulateMergeSteps(text || '', merges || []),
    [text, merges],
  )

  const maxStep = Math.max(steps.length - 1, 0)
  const safeStep = Math.min(simStep, maxStep)
  const activeStepData = steps[safeStep] || steps[0]

  useEffect(() => {
    if (!playing) return undefined
    const timer = setInterval(() => {
      setSimStep((prev) => {
        if (prev >= maxStep) {
          setPlaying(false)
          return maxStep
        }
        return prev + 1
      })
    }, 850)
    return () => clearInterval(timer)
  }, [playing, maxStep])

  const mergeRows = useMemo(() => {
    return (merges || []).map((pair, idx) => {
      const first = (pair.first || '').toLowerCase()
      const second = (pair.second || '').toLowerCase()
      const result = first + second
      const firstInfo = decodeHexInfo(first)
      const secondInfo = decodeHexInfo(second)
      const resultInfo = decodeHexInfo(result)
      const tokenId = vocabulary ? vocabulary[result] : undefined
      const stepData = steps[idx + 1]
      return {
        step: idx + 1,
        first,
        second,
        result,
        firstInfo,
        secondInfo,
        resultInfo,
        tokenId,
        appliedCount: stepData ? stepData.mergesApplied : 0,
      }
    })
  }, [merges, vocabulary, steps])

  // SVG reduction chart geometry
  const chartWidth = 680
  const chartHeight = 170
  const padL = 42
  const padR = 18
  const padT = 18
  const padB = 30
  const plotW = chartWidth - padL - padR
  const plotH = chartHeight - padT - padB
  const maxTokens = Math.max(...steps.map((s) => s.tokenCount), 1)
  const minTokens = Math.min(...steps.map((s) => s.tokenCount), 0)
  const yMax = Math.max(maxTokens, 1)
  const yMin = Math.max(minTokens - 1, 0)
  const yRange = Math.max(yMax - yMin, 1)

  const pointX = (idx) =>
    steps.length <= 1 ? padL + plotW / 2 : padL + (idx / (steps.length - 1)) * plotW
  const pointY = (val) => padT + plotH - ((val - yMin) / yRange) * plotH

  const linePath = steps
    .map((s, i) => `${i === 0 ? 'M' : 'L'} ${pointX(i).toFixed(1)} ${pointY(s.tokenCount).toFixed(1)}`)
    .join(' ')

  const areaPath =
    steps.length > 0
      ? `${linePath} L ${pointX(steps.length - 1).toFixed(1)} ${(padT + plotH).toFixed(1)} L ${pointX(0).toFixed(1)} ${(padT + plotH).toFixed(1)} Z`
      : ''

  if (!isTrained) {
    return (
      <section className="card">
        <div className="empty-state">
          <div className="empty-state-icon">
            <LayersIcon size={20} />
          </div>
          <h3>No merge rules loaded</h3>
          <p>Load tokenizer.json or train the tokenizer to explore its BPE merge hierarchy and step-by-step playback.</p>
        </div>
      </section>
    )
  }

  return (
    <div className="stack">
      {/* Subview switcher */}
      <div className="toolbar">
        <div>
          <h2 className="section-heading">BPE Merge Rules &amp; Playback</h2>
          <p className="section-desc">
            Inspect all {merges.length} learned byte-pair merges and watch them apply sequentially to your text
          </p>
        </div>

        <div className="segmented">
          <button
            type="button"
            className={subView === 'playback' ? 'active' : ''}
            onClick={() => setSubView('playback')}
          >
            Step Playback
          </button>
          <button
            type="button"
            className={subView === 'graph' ? 'active' : ''}
            onClick={() => setSubView('graph')}
          >
            Merge Cards
          </button>
          <button
            type="button"
            className={subView === 'table' ? 'active' : ''}
            onClick={() => setSubView('table')}
          >
            Rule Table
          </button>
        </div>
      </div>

      {/* Step-by-Step Merge Playback */}
      {subView === 'playback' && (
        <>
          <section className="card">
            <div className="card-header">
              <div>
                <div className="card-title">Interactive Merge Simulator</div>
                <div className="card-subtitle">
                  Simulates MiniBPE&apos;s exact regex pre-tokenization (<code>\S+|\s+</code>) and merge order on the text below
                </div>
              </div>
              <span className="badge badge-merged">
                Step {safeStep} / {maxStep}
              </span>
            </div>

            <div className="card-body">
              <input
                type="text"
                className="input mono"
                value={text}
                onChange={(e) => {
                  onTextChange(e.target.value)
                  setPlaying(false)
                }}
                placeholder="Enter text to watch BPE merges step by step..."
                style={{ marginBottom: 14 }}
              />

              <div className="playback-controls">
                <button
                  type="button"
                  className="btn btn-sm"
                  onClick={() => {
                    setPlaying(false)
                    setSimStep(0)
                  }}
                  disabled={safeStep === 0}
                >
                  Reset
                </button>
                <button
                  type="button"
                  className="btn btn-sm"
                  onClick={() => {
                    setPlaying(false)
                    setSimStep(Math.max(safeStep - 1, 0))
                  }}
                  disabled={safeStep === 0}
                  aria-label="Previous merge step"
                >
                  <StepBackIcon size={14} />
                </button>
                <button
                  type="button"
                  className="btn btn-sm btn-primary"
                  onClick={() => {
                    if (playing) {
                      setPlaying(false)
                    } else {
                      if (safeStep >= maxStep) setSimStep(0)
                      setPlaying(true)
                    }
                  }}
                  disabled={maxStep === 0}
                >
                  {playing ? <PauseIcon size={14} /> : <PlayIcon size={14} />}
                  {playing ? 'Pause' : safeStep >= maxStep ? 'Replay' : 'Play'}
                </button>
                <button
                  type="button"
                  className="btn btn-sm"
                  onClick={() => {
                    setPlaying(false)
                    setSimStep(Math.min(safeStep + 1, maxStep))
                  }}
                  disabled={safeStep >= maxStep}
                  aria-label="Next merge step"
                >
                  <StepForwardIcon size={14} />
                </button>

                <input
                  type="range"
                  className="playback-slider"
                  min={0}
                  max={maxStep}
                  value={safeStep}
                  onChange={(e) => {
                    setPlaying(false)
                    setSimStep(Number(e.target.value))
                  }}
                  aria-label="Merge step slider"
                />

                <span className="mono" style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
                  {activeStepData.tokenCount} tokens
                </span>
              </div>

              <div className="merge-rule-banner">
                {activeStepData.rule ? (
                  <div className="merge-equation">
                    <span className="badge badge-merged">Rule #{activeStepData.rule.step}</span>
                    <span className="eq-chip">
                      {formatCompactLabel(decodeHexInfo(activeStepData.rule.first).rawDisplay)}
                    </span>
                    <span className="eq-op">+</span>
                    <span className="eq-chip">
                      {formatCompactLabel(decodeHexInfo(activeStepData.rule.second).rawDisplay)}
                    </span>
                    <ArrowRightIcon size={14} />
                    <span className="eq-chip result">
                      {formatCompactLabel(decodeHexInfo(activeStepData.rule.result).rawDisplay)}
                    </span>
                    <span style={{ fontSize: 12, color: 'var(--text-muted)', fontFamily: 'var(--font-mono)' }}>
                      ({activeStepData.rule.first} + {activeStepData.rule.second})
                    </span>
                  </div>
                ) : (
                  <span style={{ fontSize: 13, color: 'var(--text-secondary)' }}>
                    Initial state: raw UTF-8 single bytes before any merge rules are applied.
                  </span>
                )}

                <span
                  className={`badge ${activeStepData.mergesApplied > 0 ? 'badge-success' : ''}`}
                >
                  {safeStep === 0
                    ? `${activeStepData.tokenCount} raw bytes`
                    : activeStepData.mergesApplied > 0
                      ? `${activeStepData.mergesApplied} merge${activeStepData.mergesApplied === 1 ? '' : 's'} applied`
                      : 'No match in text'}
                </span>
              </div>

              <div className="sim-stream">
                {activeStepData.chunks.length === 0 ? (
                  <span style={{ color: 'var(--text-muted)', fontSize: 13 }}>
                    Enter some text above to simulate BPE merges.
                  </span>
                ) : (
                  activeStepData.chunks.flatMap((chunk, ci) =>
                    chunk.map((item, ti) => {
                      const info = decodeHexInfo(item.hex)
                      return (
                        <span
                          key={`${ci}-${ti}`}
                          className={`sim-token ${item.mergedNow ? 'is-merged-now' : info.byteLength > 1 ? 'is-multi' : ''}`}
                          title={`Hex: ${formatHexSpaced(item.hex)} (${info.byteLength}B)`}
                        >
                          {formatCompactLabel(info.rawDisplay)}
                        </span>
                      )
                    }),
                  )
                )}
              </div>
            </div>
          </section>

          {/* SVG Token Count Reduction Chart */}
          <section className="card">
            <div className="card-header">
              <div>
                <div className="card-title">Token Count Reduction Curve</div>
                <div className="card-subtitle">
                  Click any point on the chart to jump directly to that merge step
                </div>
              </div>
              {steps.length > 1 && steps[0].tokenCount > 0 && (
                <span className="badge badge-success">
                  {steps[0].tokenCount} → {steps[steps.length - 1].tokenCount} tokens (
                  {(((steps[0].tokenCount - steps[steps.length - 1].tokenCount) / steps[0].tokenCount) * 100).toFixed(1)}% saved)
                </span>
              )}
            </div>

            <div className="card-body">
              <div className="chart-box">
                <svg
                  viewBox={`0 0 ${chartWidth} ${chartHeight}`}
                  style={{ width: '100%', maxWidth: chartWidth, height: 'auto', display: 'block' }}
                  role="img"
                  aria-label="Token count across merge steps"
                >
                  <defs>
                    <linearGradient id="mergeAreaGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="var(--accent)" stopOpacity="0.28" />
                      <stop offset="100%" stopColor="var(--accent)" stopOpacity="0.01" />
                    </linearGradient>
                    <linearGradient id="mergeLineGrad" x1="0" y1="0" x2="1" y2="0">
                      <stop offset="0%" stopColor="#4f46e5" />
                      <stop offset="55%" stopColor="#7c3aed" />
                      <stop offset="100%" stopColor="#0ea5e9" />
                    </linearGradient>
                  </defs>

                  {/* Grid lines */}
                  {[0, 0.5, 1].map((frac) => {
                    const y = padT + plotH * frac
                    const val = Math.round(yMax - yRange * frac)
                    return (
                      <g key={frac}>
                        <line
                          x1={padL}
                          y1={y}
                          x2={chartWidth - padR}
                          y2={y}
                          stroke="var(--border)"
                          strokeDasharray="3 3"
                        />
                        <text
                          x={padL - 8}
                          y={y + 4}
                          textAnchor="end"
                          fontSize="10"
                          fill="var(--text-muted)"
                          fontFamily="var(--font-mono)"
                        >
                          {val}
                        </text>
                      </g>
                    )
                  })}

                  {/* Active step vertical guideline */}
                  {steps[safeStep] && (
                    <line
                      x1={pointX(safeStep)}
                      y1={padT}
                      x2={pointX(safeStep)}
                      y2={padT + plotH}
                      stroke="var(--accent)"
                      strokeOpacity="0.4"
                      strokeDasharray="3 3"
                    />
                  )}

                  {/* Area fill */}
                  <path d={areaPath} fill="url(#mergeAreaGrad)" />

                  {/* Line */}
                  <path
                    d={linePath}
                    fill="none"
                    stroke="url(#mergeLineGrad)"
                    strokeWidth="2.75"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />

                  {/* Points */}
                  {steps.map((s, i) => {
                    const cx = pointX(i)
                    const cy = pointY(s.tokenCount)
                    const isCurrent = i === safeStep
                    return (
                      <g
                        key={i}
                        style={{ cursor: 'pointer' }}
                        onClick={() => {
                          setPlaying(false)
                          setSimStep(i)
                        }}
                      >
                        {isCurrent && (
                          <circle
                            cx={cx}
                            cy={cy}
                            r={11}
                            fill="var(--accent)"
                            fillOpacity="0.16"
                          />
                        )}
                        <circle
                          cx={cx}
                          cy={cy}
                          r={isCurrent ? 6 : 4}
                          fill={isCurrent ? 'var(--accent)' : 'var(--bg-elevated)'}
                          stroke="var(--accent)"
                          strokeWidth="2.2"
                        />
                        <text
                          x={cx}
                          y={chartHeight - 10}
                          textAnchor="middle"
                          fontSize="10"
                          fill={isCurrent ? 'var(--accent)' : 'var(--text-muted)'}
                          fontWeight={isCurrent ? '700' : '500'}
                          fontFamily="var(--font-mono)"
                        >
                          {i}
                        </text>
                      </g>
                    )
                  })}
                </svg>
              </div>
            </div>
          </section>
        </>
      )}

      {/* Merge Cards Grid */}
      {subView === 'graph' && (
        <div className="merge-tree-grid">
          {mergeRows.map((row) => {
            const isHighlighted = highlightedMergeStep === row.step
            return (
              <div
                key={row.step}
                className={`merge-node-card ${isHighlighted ? 'is-highlighted' : ''}`}
                onClick={() => onSelectMergeStep(row.step)}
                style={{ cursor: 'pointer' }}
              >
                <div className="merge-node-head">
                  <span>STEP #{row.step}</span>
                  <span>{row.tokenId !== undefined ? `ID ${row.tokenId}` : '—'}</span>
                </div>

                <div className="merge-equation">
                  <span className="eq-chip">
                    {formatCompactLabel(row.firstInfo.rawDisplay)}
                  </span>
                  <span className="eq-op">+</span>
                  <span className="eq-chip">
                    {formatCompactLabel(row.secondInfo.rawDisplay)}
                  </span>
                  <ArrowRightIcon size={13} />
                  <span className="eq-chip result">
                    {formatCompactLabel(row.resultInfo.rawDisplay)}
                  </span>
                </div>

                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    fontSize: 11,
                    color: 'var(--text-muted)',
                    fontFamily: 'var(--font-mono)',
                  }}
                >
                  <span>
                    {row.first} + {row.second}
                  </span>
                  <span>{row.resultInfo.byteLength}B</span>
                </div>

                {text && (
                  <div style={{ marginTop: 2 }}>
                    <span
                      className={`badge ${row.appliedCount > 0 ? 'badge-success' : ''}`}
                    >
                      {row.appliedCount > 0
                        ? `Matched ${row.appliedCount}× in input`
                        : '0 matches in input'}
                    </span>
                  </div>
                )}
              </div>
            )
          })}
        </div>
      )}

      {/* Full Ordered Rule Table */}
      {subView === 'table' && (
        <section className="card">
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Step</th>
                  <th>Token ID</th>
                  <th>First</th>
                  <th>Second</th>
                  <th>Merged Result</th>
                  <th>Hex Rule</th>
                  <th>Matches in Input</th>
                  <th>Inspect</th>
                </tr>
              </thead>
              <tbody>
                {mergeRows.map((row) => (
                  <tr
                    key={row.step}
                    className={highlightedMergeStep === row.step ? 'is-active' : ''}
                  >
                    <td className="mono">#{row.step}</td>
                    <td className="mono">{row.tokenId !== undefined ? row.tokenId : '—'}</td>
                    <td className="mono">{formatCompactLabel(row.firstInfo.rawDisplay)}</td>
                    <td className="mono">{formatCompactLabel(row.secondInfo.rawDisplay)}</td>
                    <td>
                      <span className="eq-chip result">
                        {formatCompactLabel(row.resultInfo.rawDisplay)}
                      </span>
                    </td>
                    <td className="mono" style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
                      {row.first} + {row.second} → {row.result}
                    </td>
                    <td>
                      <span className={`badge ${row.appliedCount > 0 ? 'badge-success' : ''}`}>
                        {row.appliedCount}×
                      </span>
                    </td>
                    <td>
                      <button
                        type="button"
                        className="btn btn-sm"
                        onClick={() => {
                          setSimStep(row.step)
                          setPlaying(false)
                          setSubView('playback')
                        }}
                      >
                        Jump
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  )
}
