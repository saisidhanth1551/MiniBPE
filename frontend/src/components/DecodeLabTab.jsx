import { useMemo, useState } from 'react'
import {
  buildReverseSpecialMap,
  buildReverseVocabMap,
  decodeHexInfo,
  formatCompactLabel,
  getSpecialTokensMap,
  parseTokenIdInput,
} from '../utils/bytes'
import { AlertIcon, CodeIcon, CopyIcon, TrashIcon } from './Icons'

export default function DecodeLabTab({
  rawIdInput,
  onRawIdInputChange,
  onDecodeIds,
  decodeLabOutput,
  vocabSize,
  vocabulary,
  isTrained,
  apiOnline,
  loading,
  encoded,
  onCopy,
}) {
  const [errorMsg, setErrorMsg] = useState('')

  const reverseVocab = useMemo(() => buildReverseVocabMap(vocabulary), [vocabulary])
  const reverseSpecial = useMemo(() => buildReverseSpecialMap(vocabSize), [vocabSize])
  const specialMap = useMemo(() => getSpecialTokensMap(vocabSize), [vocabSize])

  const parsed = useMemo(() => parseTokenIdInput(rawIdInput), [rawIdInput])

  const idDetails = useMemo(() => {
    return parsed.ids.map((id, idx) => {
      if (reverseSpecial[id]) {
        return {
          idx,
          id,
          category: 'special',
          label: reverseSpecial[id],
          hex: null,
          unknown: false,
        }
      }
      if (reverseVocab[id]) {
        const hex = reverseVocab[id]
        const info = decodeHexInfo(hex)
        return {
          idx,
          id,
          category: id >= 256 ? 'merged' : 'base',
          label: formatCompactLabel(info.rawDisplay),
          hex,
          unknown: false,
          isValidUtf8: info.isValidUtf8,
        }
      }
      return {
        idx,
        id,
        category: 'unknown',
        label: '?',
        hex: null,
        unknown: true,
      }
    })
  }, [parsed.ids, reverseVocab, reverseSpecial])

  const hasUnknown = idDetails.some((d) => d.unknown)

  function appendId(id) {
    const trimmed = rawIdInput.trim()
    onRawIdInputChange(trimmed ? `${trimmed}, ${id}` : String(id))
    setErrorMsg('')
  }

  async function handleDecode() {
    setErrorMsg('')
    if (parsed.invalid.length > 0) {
      setErrorMsg(`Invalid token values: ${parsed.invalid.join(', ')}`)
      return
    }
    if (parsed.ids.length === 0) {
      setErrorMsg('Enter at least one integer token ID.')
      return
    }
    if (hasUnknown) {
      const unknowns = idDetails.filter((d) => d.unknown).map((d) => d.id)
      setErrorMsg(`Unknown token ID(s) outside vocab range: ${unknowns.join(', ')}`)
      return
    }

    try {
      await onDecodeIds(parsed.ids)
    } catch (err) {
      setErrorMsg(err.message || 'Decoding failed')
    }
  }

  return (
    <div className="stack">
      <div className="toolbar">
        <div>
          <h2 className="section-heading">Decode Lab</h2>
          <p className="section-desc">
            Paste or compose any sequence of integer token IDs to inspect how MiniBPE decodes them back to UTF-8 text
          </p>
        </div>
      </div>

      <div className="workspace-grid">
        {/* Left: Token ID composer */}
        <section className="card">
          <div className="card-header">
            <div>
              <div className="card-title">Token ID Sequence</div>
              <div className="card-subtitle">Comma, space, or JSON array format supported</div>
            </div>
            {encoded && encoded.ids.length > 0 && (
              <button
                type="button"
                className="btn btn-sm"
                onClick={() => {
                  onRawIdInputChange(encoded.ids.join(', '))
                  setErrorMsg('')
                }}
              >
                Use last encoded IDs
              </button>
            )}
          </div>

          <div className="card-body">
            {isTrained && (
              <div className="chip-row" style={{ marginBottom: 12 }}>
                <span className="chip-label">Append Special</span>
                {Object.entries(specialMap).map(([name, id]) => (
                  <button
                    key={name}
                    type="button"
                    className="chip"
                    onClick={() => appendId(id)}
                  >
                    {name} ({id})
                  </button>
                ))}
              </div>
            )}

            <textarea
              className="textarea"
              style={{ minHeight: 150 }}
              placeholder="e.g. 267, 259, 32, 260, 268"
              value={rawIdInput}
              onChange={(e) => {
                onRawIdInputChange(e.target.value)
                setErrorMsg('')
              }}
            />

            {parsed.invalid.length > 0 && (
              <div
                style={{
                  marginTop: 10,
                  display: 'flex',
                  alignItems: 'center',
                  gap: 6,
                  color: 'var(--danger)',
                  fontSize: 12.5,
                }}
              >
                <AlertIcon size={14} />
                Non-integer entries ignored: {parsed.invalid.join(', ')}
              </div>
            )}

            {errorMsg && (
              <div
                style={{
                  marginTop: 10,
                  display: 'flex',
                  alignItems: 'center',
                  gap: 6,
                  color: 'var(--danger)',
                  fontSize: 12.5,
                }}
              >
                <AlertIcon size={14} />
                {errorMsg}
              </div>
            )}

            <div className="input-footer">
              <div className="meta-counts">
                <span>{parsed.ids.length} IDs parsed</span>
                {isTrained && <span>valid range: 0–{vocabSize + 2}</span>}
              </div>

              <div className="actions-row">
                <button
                  type="button"
                  className="btn btn-sm btn-ghost"
                  onClick={() => {
                    onRawIdInputChange('')
                    setErrorMsg('')
                  }}
                  disabled={!rawIdInput}
                >
                  <TrashIcon size={14} />
                  Clear
                </button>
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={handleDecode}
                  disabled={!apiOnline || !isTrained || loading}
                >
                  <CodeIcon size={15} />
                  {loading ? 'Decoding...' : 'Decode IDs'}
                </button>
              </div>
            </div>
          </div>
        </section>

        {/* Right: Per-ID preview & output */}
        <div className="stack">
          <section className="card">
            <div className="card-header">
              <div>
                <div className="card-title">Live ID Preview</div>
                <div className="card-subtitle">
                  Client-side vocabulary lookup (special tokens are skipped by POST /decode)
                </div>
              </div>
            </div>

            <div className="card-body">
              {idDetails.length === 0 ? (
                <div className="empty-state" style={{ padding: '24px 12px' }}>
                  <p>Enter token IDs on the left to preview each byte mapping.</p>
                </div>
              ) : (
                <div className="token-pills-grid" style={{ maxHeight: 220 }}>
                  {idDetails.map((d) => (
                    <div
                      key={d.idx}
                      className={`token-pill ${
                        d.unknown
                          ? 'tok-c-3'
                          : d.category === 'special'
                            ? 'tok-c-special'
                            : d.category === 'merged'
                              ? 'tok-c-4'
                              : 'tok-c-0'
                      }`}
                      style={{ cursor: 'default' }}
                    >
                      <span className="token-pill-text">{d.label}</span>
                      <span className="token-pill-meta">
                        <span>#{d.id}</span>
                        <span>{d.unknown ? 'unknown' : d.hex || 'skip'}</span>
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </section>

          <section className="card">
            <div className="card-header">
              <div>
                <div className="card-title">Decoded UTF-8 Result</div>
                <div className="card-subtitle">Returned directly from FastAPI POST /decode</div>
              </div>
              {decodeLabOutput && (
                <button
                  type="button"
                  className="btn btn-sm"
                  onClick={() => onCopy(decodeLabOutput.message, 'Copied decoded text')}
                >
                  <CopyIcon size={13} />
                  Copy
                </button>
              )}
            </div>

            <div className="card-body">
              {decodeLabOutput ? (
                <div className="stack" style={{ gap: 10 }}>
                  <div className="compare-box">
                    <div className="compare-label">Decoded String</div>
                    <pre className="compare-pre" style={{ fontSize: 14 }}>
                      {decodeLabOutput.message || '(empty string)'}
                    </pre>
                  </div>
                  <div className="compare-box">
                    <div className="compare-label">JSON Escaped</div>
                    <pre className="compare-pre" style={{ color: 'var(--text-secondary)' }}>
                      {JSON.stringify(decodeLabOutput.message)}
                    </pre>
                  </div>
                </div>
              ) : (
                <div className="empty-state" style={{ padding: '24px 12px' }}>
                  <p>Click &ldquo;Decode IDs&rdquo; to decode via the backend API.</p>
                </div>
              )}
            </div>
          </section>
        </div>
      </div>
    </div>
  )
}
