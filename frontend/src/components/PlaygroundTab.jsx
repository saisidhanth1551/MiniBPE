import { useMemo, useState } from 'react'
import {
  computeEncodingStats,
  decodeHexInfo,
  formatCompactLabel,
  formatHexSpaced,
  getTokenCategory,
  textToUtf8Bytes,
} from '../utils/bytes'
import { QUICK_ENCODE_SAMPLES } from '../utils/samples'
import {
  BookIcon,
  CheckIcon,
  CodeIcon,
  CopyIcon,
  LayersIcon,
  PlayIcon,
  SparkIcon,
  TrashIcon,
} from './Icons'
import TokenInspector from './TokenInspector'

export default function PlaygroundTab({
  text,
  onTextChange,
  autoEncode,
  onToggleAutoEncode,
  onEncode,
  onTrainFromPlayground,
  onDecodeRoundTrip,
  onSendToDecodeLab,
  onOpenMergePlayback,
  onJumpToMerge,
  encoded,
  decodedResult,
  loading,
  isTrained,
  apiOnline,
  vocabSize,
  mergesCount,
  mergeRecipeMap,
  onCopy,
}) {
  const [viewMode, setViewMode] = useState('colored')
  const [showSpecial, setShowSpecial] = useState(true)
  const [showWhitespace, setShowWhitespace] = useState(false)
  const [activeIndex, setActiveIndex] = useState(null)

  const inputBytes = useMemo(() => textToUtf8Bytes(text).length, [text])
  const inputChars = useMemo(() => Array.from(text).length, [text])
  const inputWords = useMemo(
    () => (text.trim() ? text.trim().split(/\s+/).length : 0),
    [text],
  )

  const tokens = useMemo(() => (encoded ? encoded.tokens : []), [encoded])
  const ids = useMemo(() => (encoded ? encoded.ids : []), [encoded])

  const stats = useMemo(
    () => computeEncodingStats(encoded ? encoded.text : '', tokens, ids),
    [encoded, tokens, ids],
  )

  const displayItems = useMemo(() => {
    const items = []
    tokens.forEach((tok, idx) => {
      const id = ids[idx]
      const info = decodeHexInfo(tok)
      const category = getTokenCategory(tok, id)
      if (category === 'special' && !showSpecial) return
      items.push({
        originalIndex: idx,
        token: tok,
        id,
        info,
        category,
        colorIndex: idx % 8,
      })
    })
    return items
  }, [tokens, ids, showSpecial])

  const selectedItem =
    activeIndex !== null && activeIndex >= 0 && activeIndex < tokens.length
      ? { token: tokens[activeIndex], id: ids[activeIndex], index: activeIndex }
      : displayItems.length > 0
        ? {
            token: displayItems[0].token,
            id: displayItems[0].id,
            index: displayItems[0].originalIndex,
          }
        : null

  const maxDistCount = useMemo(() => {
    if (stats.lengthDistribution.length === 0) return 1
    return Math.max(...stats.lengthDistribution.map((d) => d.count), 1)
  }, [stats.lengthDistribution])

  const canEncode = apiOnline && isTrained && !loading
  const canTrain = apiOnline && !loading && Boolean(text.trim())
  const roundTripMatch =
    decodedResult && encoded ? decodedResult.message === encoded.text : null

  return (
    <div className="stack">
      {/* Showcase Hero Strip */}
      <section className="hero-strip">
        <div>
          <span className="hero-eyebrow">
            <SparkIcon size={12} /> Byte-Level BPE Studio
          </span>
          <h2 className="hero-title">
            Explore how text becomes <span className="hero-title-accent">tokens</span>.
          </h2>
          <p className="hero-desc">
            Inspect UTF-8 byte merges, color-coded token spans, compression efficiency, and lossless round-trip decoding in real time.
          </p>
        </div>

        <div className="hero-shortcuts">
          <span className="kbd-hint">
            <kbd className="kbd">Ctrl</kbd> + <kbd className="kbd">Enter</kbd> to encode
          </span>
          {isTrained && mergesCount > 0 && (
            <button
              type="button"
              className="btn btn-sm"
              onClick={onOpenMergePlayback}
            >
              <PlayIcon size={12} />
              Playback Merges
            </button>
          )}
        </div>
      </section>

      {/* KPI Strip */}
      <div className="kpi-grid">
        <div className="kpi-card accent-indigo">
          <div className="kpi-top">
            <span className="kpi-label">Vocabulary Size</span>
            <span className="kpi-icon indigo">
              <BookIcon size={15} />
            </span>
          </div>
          <div className="kpi-value">{isTrained ? vocabSize : '—'}</div>
          <div className="kpi-meta">
            {isTrained ? `256 bytes + ${Math.max(vocabSize - 256, 0)} merges · 3 special` : 'Load or train model'}
          </div>
        </div>

        <div className="kpi-card accent-violet">
          <div className="kpi-top">
            <span className="kpi-label">Merge Operations</span>
            <span className="kpi-icon violet">
              <LayersIcon size={15} />
            </span>
          </div>
          <div className="kpi-value">{isTrained ? mergesCount : '—'}</div>
          <div className="kpi-meta">
            {isTrained ? 'Learned BPE byte pairs' : 'No merges loaded'}
          </div>
        </div>

        <div className="kpi-card accent-sky">
          <div className="kpi-top">
            <span className="kpi-label">Token Count</span>
            <span className="kpi-icon sky">
              <CodeIcon size={15} />
            </span>
          </div>
          <div className="kpi-value">{encoded ? stats.contentTokens : '—'}</div>
          <div className="kpi-meta">
            {encoded
              ? `${stats.totalTokens} total incl. <BOS> & <EOS>`
              : 'Encode text to inspect'}
          </div>
        </div>

        <div className="kpi-card accent-emerald">
          <div className="kpi-top">
            <span className="kpi-label">Compression Ratio</span>
            <span className="kpi-icon emerald">
              <SparkIcon size={15} />
            </span>
          </div>
          <div className="kpi-value">
            {encoded && stats.rawBytes > 0 ? `${stats.compressionRatio.toFixed(2)}×` : '—'}
          </div>
          <div
            className={`kpi-meta ${encoded && stats.byteReductionPct > 0 ? 'positive' : ''}`}
          >
            {encoded && stats.rawBytes > 0
              ? `${stats.rawBytes}B → ${stats.contentTokens} tok (${stats.byteReductionPct >= 0 ? '-' : '+'}${Math.abs(stats.byteReductionPct).toFixed(1)}%)`
              : 'Bytes per content token'}
          </div>
          {encoded && stats.rawBytes > 0 && (
            <div className="kpi-meter" aria-hidden="true">
              <div
                className="kpi-meter-fill"
                style={{ width: `${Math.min(Math.max(stats.byteReductionPct, 0), 100)}%` }}
              />
            </div>
          )}
        </div>
      </div>

      {/* Main Two-Column Playground */}
      <div className="workspace-grid">
        {/* Left: Input Card */}
        <div className="stack">
          <section className="card">
            <div className="card-header">
              <div>
                <div className="card-title">Input Text</div>
                <div className="card-subtitle">
                  Enter any UTF-8 text — Unicode, emoji, whitespace, or code
                </div>
              </div>
              <label className="toggle-label">
                <input
                  type="checkbox"
                  checked={autoEncode}
                  onChange={(e) => onToggleAutoEncode(e.target.checked)}
                />
                Auto-encode
              </label>
            </div>

            <div className="card-body">
              <div className="chip-row" style={{ marginBottom: 12 }}>
                <span className="chip-label">Samples</span>
                {QUICK_ENCODE_SAMPLES.map((s) => (
                  <button
                    key={s.label}
                    type="button"
                    className="chip"
                    onClick={() => onTextChange(s.text)}
                  >
                    {s.label}
                  </button>
                ))}
              </div>

              <textarea
                className="textarea"
                placeholder="Type or paste text to tokenize with MiniBPE..."
                value={text}
                onChange={(e) => onTextChange(e.target.value)}
                onKeyDown={(e) => {
                  if ((e.metaKey || e.ctrlKey) && e.key === 'Enter' && canEncode) {
                    e.preventDefault()
                    onEncode()
                  }
                }}
              />

              <div className="input-footer">
                <div className="meta-counts">
                  <span>{inputChars} chars</span>
                  <span>{inputWords} words</span>
                  <span>{inputBytes} bytes</span>
                </div>

                <div className="actions-row">
                  <button
                    type="button"
                    className="btn btn-sm btn-ghost"
                    onClick={() => onTextChange('')}
                    disabled={!text}
                    title="Clear input text"
                  >
                    <TrashIcon size={14} />
                    Clear
                  </button>

                  <button
                    type="button"
                    className="btn"
                    onClick={onTrainFromPlayground}
                    disabled={!canTrain}
                    title="Train tokenizer on this text as a new corpus (saves tokenizer.json)"
                  >
                    <LayersIcon size={14} />
                    Train
                  </button>

                  <button
                    type="button"
                    className="btn btn-primary"
                    onClick={onEncode}
                    disabled={!canEncode}
                    title="Ctrl+Enter / Cmd+Enter to encode"
                  >
                    <SparkIcon size={15} />
                    {loading ? 'Working...' : 'Encode'}
                  </button>
                </div>
              </div>
            </div>
          </section>

          {/* Breakdown & Distribution Card */}
          {encoded && tokens.length > 0 && (
            <section className="card">
              <div className="card-header">
                <div>
                  <div className="card-title">Token Composition</div>
                  <div className="card-subtitle">
                    Breakdown by token type and UTF-8 byte length
                  </div>
                </div>
                <button
                  type="button"
                  className="btn btn-sm"
                  onClick={onOpenMergePlayback}
                  disabled={!isTrained || mergesCount === 0}
                >
                  <PlayIcon size={13} />
                  Animate Merges
                </button>
              </div>

              <div className="card-body">
                <div className="breakdown-bar" aria-label="Token type distribution">
                  {stats.mergedCount > 0 && (
                    <div
                      className="breakdown-seg-merged"
                      style={{ width: `${(stats.mergedCount / stats.totalTokens) * 100}%` }}
                      title={`Learned Merges: ${stats.mergedCount}`}
                    />
                  )}
                  {stats.baseCount > 0 && (
                    <div
                      className="breakdown-seg-base"
                      style={{ width: `${(stats.baseCount / stats.totalTokens) * 100}%` }}
                      title={`Base Bytes: ${stats.baseCount}`}
                    />
                  )}
                  {stats.specialCount > 0 && (
                    <div
                      className="breakdown-seg-special"
                      style={{ width: `${(stats.specialCount / stats.totalTokens) * 100}%` }}
                      title={`Special Tokens: ${stats.specialCount}`}
                    />
                  )}
                </div>

                <div className="breakdown-legend">
                  <span className="legend-item">
                    <span className="legend-dot" style={{ background: 'var(--accent)' }} />
                    Merged: <strong>{stats.mergedCount}</strong>
                  </span>
                  <span className="legend-item">
                    <span className="legend-dot" style={{ background: '#64748b' }} />
                    Base bytes: <strong>{stats.baseCount}</strong>
                  </span>
                  <span className="legend-item">
                    <span className="legend-dot" style={{ background: '#a855f7' }} />
                    Special: <strong>{stats.specialCount}</strong>
                  </span>
                </div>

                {stats.lengthDistribution.length > 0 && (
                  <div style={{ marginTop: 18 }}>
                    <div className="card-subtitle" style={{ marginBottom: 4 }}>
                      Content tokens by byte length
                    </div>
                    <div className="dist-bars">
                      {stats.lengthDistribution.map((d) => (
                        <div className="dist-col" key={d.byteLen}>
                          <span className="dist-count">{d.count}</span>
                          <div
                            className="dist-bar"
                            style={{
                              height: `${Math.max((d.count / maxDistCount) * 58, 4)}px`,
                            }}
                            title={`${d.count} token(s) of length ${d.byteLen} byte(s)`}
                          />
                          <span className="dist-label">{d.byteLen}B</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </section>
          )}
        </div>

        {/* Right: Output Visualizer */}
        <div className="stack">
          <section className="card">
            <div className="card-header">
              <div>
                <div className="card-title">Token Visualization</div>
                <div className="card-subtitle">
                  Hover or click any token to inspect its bytes, ID, and merge rule
                </div>
              </div>

              <div className="segmented" role="tablist" aria-label="Token view mode">
                <button
                  type="button"
                  className={viewMode === 'colored' ? 'active' : ''}
                  onClick={() => setViewMode('colored')}
                >
                  Text
                </button>
                <button
                  type="button"
                  className={viewMode === 'pills' ? 'active' : ''}
                  onClick={() => setViewMode('pills')}
                >
                  Pills
                </button>
                <button
                  type="button"
                  className={viewMode === 'ids' ? 'active' : ''}
                  onClick={() => setViewMode('ids')}
                >
                  IDs
                </button>
                <button
                  type="button"
                  className={viewMode === 'table' ? 'active' : ''}
                  onClick={() => setViewMode('table')}
                >
                  Table
                </button>
              </div>
            </div>

            <div className="card-body">
              {!encoded ? (
                <div className="empty-state">
                  <div className="empty-state-icon">
                    <LayersIcon size={20} />
                  </div>
                  <h3>No tokens yet</h3>
                  <p>
                    {isTrained
                      ? 'Type some text on the left and click Encode to visualize tokens and byte IDs.'
                      : 'Load tokenizer.json or train a new model first to start encoding text.'}
                  </p>
                </div>
              ) : (
                <>
                  {/* Display toggles + quick actions */}
                  <div className="toolbar" style={{ marginBottom: 12 }}>
                    <div className="actions-row">
                      <label className="toggle-label">
                        <input
                          type="checkbox"
                          checked={showSpecial}
                          onChange={(e) => setShowSpecial(e.target.checked)}
                        />
                        Show special tokens
                      </label>
                      <label className="toggle-label">
                        <input
                          type="checkbox"
                          checked={showWhitespace}
                          onChange={(e) => setShowWhitespace(e.target.checked)}
                        />
                        Whitespace markers
                      </label>
                    </div>

                    <div className="actions-row">
                      <button
                        type="button"
                        className="btn btn-sm"
                        onClick={() =>
                          onCopy(JSON.stringify(ids), `Copied ${ids.length} token IDs`)
                        }
                      >
                        <CopyIcon size={13} />
                        Copy IDs
                      </button>
                      <button
                        type="button"
                        className="btn btn-sm"
                        onClick={() => onSendToDecodeLab(ids)}
                      >
                        <CodeIcon size={13} />
                        Decode Lab
                      </button>
                    </div>
                  </div>

                  {/* View Mode: Colored Inline Text */}
                  {viewMode === 'colored' && (
                    <div className="token-stream" aria-label="Color-coded token stream">
                      {displayItems.length === 0 ? (
                        <span style={{ color: 'var(--text-muted)' }}>
                          (Empty input — only special tokens were hidden)
                        </span>
                      ) : (
                        displayItems.map((item) => {
                          const isActive = selectedItem && selectedItem.index === item.originalIndex
                          const colorClass =
                            item.category === 'special'
                              ? 'tok-c-special is-special'
                              : `tok-c-${item.colorIndex}`
                          const label = item.info.isSpecial
                            ? item.token
                            : showWhitespace
                              ? item.info.displayText
                              : item.info.rawDisplay
                          return (
                            <span
                              key={item.originalIndex}
                              className={`inline-token ${colorClass} ${!item.info.isValidUtf8 ? 'is-partial' : ''} ${isActive ? 'is-active' : ''}`}
                              onMouseEnter={() => setActiveIndex(item.originalIndex)}
                              onClick={() => setActiveIndex(item.originalIndex)}
                              title={`ID: ${item.id} | Hex: ${item.info.isSpecial ? 'special' : item.info.hex}`}
                            >
                              {label}
                            </span>
                          )
                        })
                      )}
                    </div>
                  )}

                  {/* View Mode: Detailed Token Pills */}
                  {viewMode === 'pills' && (
                    <div className="token-pills-grid">
                      {displayItems.map((item) => {
                        const isActive = selectedItem && selectedItem.index === item.originalIndex
                        const colorClass =
                          item.category === 'special'
                            ? 'tok-c-special'
                            : `tok-c-${item.colorIndex}`
                        const label = item.info.isSpecial
                          ? item.token
                          : formatCompactLabel(item.info.rawDisplay)
                        return (
                          <button
                            key={item.originalIndex}
                            type="button"
                            className={`token-pill ${colorClass} ${isActive ? 'is-active' : ''}`}
                            onMouseEnter={() => setActiveIndex(item.originalIndex)}
                            onClick={() => setActiveIndex(item.originalIndex)}
                          >
                            <span className="token-pill-text">{label || '∅'}</span>
                            <span className="token-pill-meta">
                              <span>#{item.id}</span>
                              {!item.info.isSpecial && <span>{item.info.hex}</span>}
                            </span>
                          </button>
                        )
                      })}
                    </div>
                  )}

                  {/* View Mode: IDs Array */}
                  {viewMode === 'ids' && (
                    <div className="ids-box" aria-label="Encoded token IDs">
                      <span style={{ color: 'var(--text-muted)', marginRight: 2 }}>[</span>
                      {displayItems.map((item, i) => {
                        const isActive = selectedItem && selectedItem.index === item.originalIndex
                        return (
                          <span key={item.originalIndex} style={{ display: 'inline-flex', alignItems: 'center' }}>
                            <button
                              type="button"
                              className={`id-chip ${item.category === 'special' ? 'is-special' : item.category === 'merged' ? 'is-merged' : ''} ${isActive ? 'is-active' : ''}`}
                              onMouseEnter={() => setActiveIndex(item.originalIndex)}
                              onClick={() => setActiveIndex(item.originalIndex)}
                            >
                              {item.id}
                            </button>
                            {i < displayItems.length - 1 && (
                              <span style={{ color: 'var(--text-muted)', marginLeft: 2, marginRight: 2 }}>
                                ,
                              </span>
                            )}
                          </span>
                        )
                      })}
                      <span style={{ color: 'var(--text-muted)', marginLeft: 2 }}>]</span>
                    </div>
                  )}

                  {/* View Mode: Structured Table */}
                  {viewMode === 'table' && (
                    <div className="table-wrap scrollable" style={{ maxHeight: 320 }}>
                      <table className="data-table">
                        <thead>
                          <tr>
                            <th>#</th>
                            <th>Token</th>
                            <th>ID</th>
                            <th>Category</th>
                            <th>Hex Bytes</th>
                            <th>Len</th>
                          </tr>
                        </thead>
                        <tbody>
                          {displayItems.map((item) => {
                            const isActive =
                              selectedItem && selectedItem.index === item.originalIndex
                            return (
                              <tr
                                key={item.originalIndex}
                                className={`clickable ${isActive ? 'is-active' : ''}`}
                                onClick={() => setActiveIndex(item.originalIndex)}
                              >
                                <td className="mono" style={{ color: 'var(--text-muted)' }}>
                                  {item.originalIndex}
                                </td>
                                <td className="mono" style={{ fontWeight: 600 }}>
                                  {item.info.isSpecial
                                    ? item.token
                                    : formatCompactLabel(item.info.rawDisplay)}
                                </td>
                                <td className="mono">{item.id}</td>
                                <td>
                                  <span
                                    className={`badge ${item.category === 'special' ? 'badge-special' : item.category === 'merged' ? 'badge-merged' : ''}`}
                                  >
                                    {item.category}
                                  </span>
                                </td>
                                <td className="mono" style={{ fontSize: 12 }}>
                                  {item.info.isSpecial ? '—' : formatHexSpaced(item.info.hex)}
                                </td>
                                <td className="mono">
                                  {item.info.isSpecial ? '0' : `${item.info.byteLength}B`}
                                </td>
                              </tr>
                            )
                          })}
                        </tbody>
                      </table>
                    </div>
                  )}

                  {/* Active Token Inspector */}
                  {selectedItem && (
                    <TokenInspector
                      token={selectedItem.token}
                      id={selectedItem.id}
                      index={selectedItem.index}
                      mergeRecipeMap={mergeRecipeMap}
                      onCopy={onCopy}
                      onJumpToMerge={onJumpToMerge}
                    />
                  )}
                </>
              )}
            </div>
          </section>

          {/* Round-Trip Decode Verification */}
          {encoded && (
            <section className="card">
              <div className="card-header">
                <div>
                  <div className="card-title">
                    Round-Trip Decode Check
                    {roundTripMatch === true && (
                      <span className="badge badge-success">
                        <CheckIcon size={12} /> Exact Match
                      </span>
                    )}
                    {roundTripMatch === false && (
                      <span className="badge badge-danger">Mismatch</span>
                    )}
                  </div>
                  <div className="card-subtitle">
                    Calls POST /decode with the token IDs (special tokens skipped)
                  </div>
                </div>

                <button
                  type="button"
                  className="btn btn-sm btn-success"
                  onClick={onDecodeRoundTrip}
                  disabled={!canEncode || ids.length === 0}
                >
                  Verify Decode
                </button>
              </div>

              {decodedResult && (
                <div className="card-body">
                  <div className="compare-grid">
                    <div className="compare-box">
                      <div className="compare-label">Original Text</div>
                      <pre className="compare-pre">
                        {encoded.text || '(empty string)'}
                      </pre>
                    </div>
                    <div className="compare-box">
                      <div className="compare-label">Decoded Output</div>
                      <pre className="compare-pre">
                        {decodedResult.message || '(empty string)'}
                      </pre>
                    </div>
                  </div>
                </div>
              )}
            </section>
          )}
        </div>
      </div>
    </div>
  )
}
