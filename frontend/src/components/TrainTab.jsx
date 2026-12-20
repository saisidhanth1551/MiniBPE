import { useMemo, useRef } from 'react'
import { analyzeCorpus, decodeHexInfo, formatCompactLabel } from '../utils/bytes'
import { SAMPLE_CORPORA } from '../utils/samples'
import {
  ArrowRightIcon,
  CheckIcon,
  LayersIcon,
  SparkIcon,
  TrashIcon,
  UploadIcon,
} from './Icons'

export default function TrainTab({
  corpusText,
  onCorpusChange,
  onTrain,
  onLoadSaved,
  onOpenPlayground,
  onOpenMerges,
  loading,
  apiOnline,
  isTrained,
  vocabSize,
  mergesCount,
  lastTrainedInfo,
  onNotify,
}) {
  const fileInputRef = useRef(null)

  const analysis = useMemo(() => analyzeCorpus(corpusText, 8), [corpusText])
  const maxPairCount = useMemo(() => {
    if (analysis.topPairs.length === 0) return 1
    return Math.max(...analysis.topPairs.map((p) => p.count), 1)
  }, [analysis.topPairs])

  function handleFileUpload(event) {
    const file = event.target.files?.[0]
    if (!file) return
    const reader = new FileReader()
    reader.onload = () => {
      const content = typeof reader.result === 'string' ? reader.result : ''
      if (!content.trim()) {
        onNotify(`"${file.name}" is empty.`, 'error')
        return
      }
      onCorpusChange(content)
      onNotify(`Loaded corpus from "${file.name}" (${content.length} chars). Click Train & Save.`, 'info')
    }
    reader.onerror = () => {
      onNotify(`Could not read "${file.name}".`, 'error')
    }
    reader.readAsText(file, 'utf-8')
    event.target.value = ''
  }

  return (
    <div className="stack">
      <div className="toolbar">
        <div>
          <h2 className="section-heading">Train &amp; Load Tokenizer</h2>
          <p className="section-desc">
            Train MiniBPE on a custom corpus (saves to <code>tokenizer.json</code>) or load an existing saved model
          </p>
        </div>
        <button
          type="button"
          className="btn"
          onClick={onLoadSaved}
          disabled={!apiOnline || loading}
        >
          <UploadIcon size={15} />
          Load tokenizer.json
        </button>
      </div>

      {/* Preset corpora */}
      <section className="card">
        <div className="card-header">
          <div>
            <div className="card-title">Sample Corpora</div>
            <div className="card-subtitle">Click a preset to load it into the training editor</div>
          </div>
        </div>
        <div className="card-body">
          <div className="sample-grid">
            {SAMPLE_CORPORA.map((sample) => (
              <button
                key={sample.id}
                type="button"
                className="sample-card"
                onClick={() => onCorpusChange(sample.text)}
              >
                <span className="sample-card-title">{sample.label}</span>
                <span className="sample-card-desc">{sample.description}</span>
              </button>
            ))}
          </div>
        </div>
      </section>

      <div className="workspace-grid">
        {/* Left: Training Editor */}
        <section className="card">
          <div className="card-header">
            <div>
              <div className="card-title">Training Corpus</div>
              <div className="card-subtitle">
                Paste text or upload a <code>.txt</code> file — trains with <code>num_merges = 10</code> and saves <code>tokenizer.json</code>
              </div>
            </div>
            <div className="actions-row">
              <input
                ref={fileInputRef}
                type="file"
                accept=".txt,text/plain"
                style={{ display: 'none' }}
                onChange={handleFileUpload}
              />
              <button
                type="button"
                className="btn btn-sm"
                onClick={() => fileInputRef.current?.click()}
              >
                <UploadIcon size={13} />
                Upload .txt
              </button>
              <button
                type="button"
                className="btn btn-sm btn-ghost"
                onClick={() => onCorpusChange('')}
                disabled={!corpusText}
                title="Clear corpus editor"
              >
                <TrashIcon size={13} />
                New
              </button>
            </div>
          </div>
          <div className="card-body">
            <textarea
              className="textarea"
              style={{ minHeight: 220 }}
              placeholder="Paste training text here..."
              value={corpusText}
              onChange={(e) => onCorpusChange(e.target.value)}
            />

            <div className="input-footer">
              <div className="meta-counts">
                <span>{analysis.chars} chars</span>
                <span>{analysis.words} words</span>
                <span>{analysis.lines} lines</span>
                <span>{analysis.byteCount} bytes</span>
                <span>{analysis.uniqueBytes} unique bytes</span>
              </div>

              <div className="actions-row">
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={onTrain}
                  disabled={!apiOnline || loading || !corpusText.trim()}
                >
                  <SparkIcon size={15} />
                  {loading ? 'Training...' : 'Train & Save'}
                </button>
              </div>
            </div>

            {isTrained && (
              <div
                style={{
                  marginTop: 14,
                  padding: '12px 14px',
                  borderRadius: 'var(--radius-md)',
                  background: 'var(--success-soft)',
                  border: '1px solid var(--success-border)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 12,
                  flexWrap: 'wrap',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13 }}>
                  <CheckIcon size={15} style={{ color: 'var(--success)' }} />
                  <span>
                    <strong>Model ready:</strong> {vocabSize} vocab · {mergesCount} merges
                    {lastTrainedInfo
                      ? ` (trained on ${lastTrainedInfo.chars} chars at ${lastTrainedInfo.time})`
                      : ''}
                  </span>
                </div>
                <div className="actions-row">
                  <button type="button" className="btn btn-sm" onClick={onOpenMerges}>
                    <LayersIcon size={13} />
                    Inspect Merges
                  </button>
                  <button type="button" className="btn btn-sm" onClick={onOpenPlayground}>
                    <SparkIcon size={13} />
                    Open Playground
                  </button>
                </div>
              </div>
            )}
          </div>
        </section>

        {/* Right: Corpus Preview */}
        <section className="card">
          <div className="card-header">
            <div>
              <div className="card-title">Top Adjacent Byte Pairs (Pass 1 Preview)</div>
              <div className="card-subtitle">
                Most frequent adjacent byte pairs before the first merge step
              </div>
            </div>
          </div>
          <div className="card-body">
            {analysis.topPairs.length === 0 ? (
              <div className="empty-state" style={{ padding: '24px 12px' }}>
                <p>Enter training text to preview candidate byte pairs.</p>
              </div>
            ) : (
              <div className="stack" style={{ gap: 10 }}>
                {analysis.topPairs.map((pair, i) => {
                  const a = decodeHexInfo(pair.first)
                  const b = decodeHexInfo(pair.second)
                  const ab = decodeHexInfo(pair.result)
                  const pct = (pair.count / maxPairCount) * 100
                  return (
                    <div
                      key={`${pair.first}-${pair.second}`}
                      style={{ display: 'flex', flexDirection: 'column', gap: 4 }}
                    >
                      <div
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          fontSize: 12.5,
                        }}
                      >
                        <div className="merge-equation">
                          <span
                            className="mono"
                            style={{ fontSize: 11, color: 'var(--text-muted)', width: 18 }}
                          >
                            #{i + 1}
                          </span>
                          <span className="eq-chip" style={{ padding: '1px 6px', fontSize: 12 }}>
                            {formatCompactLabel(a.rawDisplay)}
                          </span>
                          <span className="eq-op">+</span>
                          <span className="eq-chip" style={{ padding: '1px 6px', fontSize: 12 }}>
                            {formatCompactLabel(b.rawDisplay)}
                          </span>
                          <ArrowRightIcon size={12} />
                          <span
                            className="eq-chip result"
                            style={{ padding: '1px 6px', fontSize: 12 }}
                          >
                            {formatCompactLabel(ab.rawDisplay)}
                          </span>
                        </div>
                        <span className="mono" style={{ fontSize: 12, fontWeight: 600 }}>
                          {pair.count}×
                        </span>
                      </div>
                      <div
                        style={{
                          height: 5,
                          borderRadius: 999,
                          background: 'var(--bg-subtle)',
                          overflow: 'hidden',
                        }}
                      >
                        <div
                          style={{
                            width: `${pct}%`,
                            height: '100%',
                            borderRadius: 999,
                            background: i === 0 ? 'var(--accent)' : 'var(--border-strong)',
                          }}
                        />
                      </div>
                    </div>
                  )
                })}
              </div>
            )}
          </div>
        </section>
      </div>
    </div>
  )
}
