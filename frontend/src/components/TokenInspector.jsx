import {
  decodeHexInfo,
  formatBinary,
  formatCompactLabel,
  formatHexSpaced,
  getTokenCategory,
} from '../utils/bytes'
import { ArrowRightIcon, CopyIcon } from './Icons'

export default function TokenInspector({
  token,
  id,
  index,
  mergeRecipeMap,
  onCopy,
  onJumpToMerge,
}) {
  if (token === null || token === undefined) return null

  const info = decodeHexInfo(token)
  const category = getTokenCategory(token, id)
  const recipe = !info.isSpecial && mergeRecipeMap ? mergeRecipeMap.get(info.hex) : null

  const categoryLabel =
    category === 'special'
      ? 'Special Token'
      : category === 'merged'
        ? 'Learned Merge'
        : 'Base Byte'

  const badgeClass =
    category === 'special'
      ? 'badge-special'
      : category === 'merged'
        ? 'badge-merged'
        : ''

  const decimalBytes = info.isSpecial ? '—' : Array.from(info.bytes).join(', ')
  const binaryBytes = info.isSpecial ? '—' : formatBinary(info.bytes)
  const hexDisplay = info.isSpecial ? 'Special' : `0x${formatHexSpaced(info.hex)}`

  const firstInfo = recipe ? decodeHexInfo(recipe.first) : null
  const secondInfo = recipe ? decodeHexInfo(recipe.second) : null

  return (
    <div className="inspector">
      <div className="inspector-top">
        <div className="inspector-token-preview">
          <span className="inspector-glyph">
            {info.isSpecial ? token : formatCompactLabel(info.rawDisplay) || '(empty)'}
          </span>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
              <span className={`badge ${badgeClass}`}>{categoryLabel}</span>
              {typeof index === 'number' && (
                <span className="badge">Position #{index}</span>
              )}
              {!info.isSpecial && !info.isValidUtf8 && (
                <span className="badge badge-warning">Partial UTF-8</span>
              )}
            </div>
          </div>
        </div>

        <div className="actions-row">
          <button
            type="button"
            className="btn btn-sm"
            onClick={() => onCopy(String(id), `Copied token ID ${id}`)}
          >
            <CopyIcon size={13} />
            Copy ID
          </button>
          {!info.isSpecial && (
            <button
              type="button"
              className="btn btn-sm"
              onClick={() => onCopy(info.hex, `Copied hex ${info.hex}`)}
            >
              <CopyIcon size={13} />
              Copy Hex
            </button>
          )}
        </div>
      </div>

      <div className="inspector-grid">
        <div className="inspector-field">
          <div className="inspector-field-label">Token ID</div>
          <div className="inspector-field-value">{id !== undefined ? id : '—'}</div>
        </div>

        <div className="inspector-field">
          <div className="inspector-field-label">Hex Bytes</div>
          <div className="inspector-field-value">{hexDisplay}</div>
        </div>

        <div className="inspector-field">
          <div className="inspector-field-label">Decimal Bytes</div>
          <div className="inspector-field-value">{decimalBytes}</div>
        </div>

        <div className="inspector-field">
          <div className="inspector-field-label">Byte Length</div>
          <div className="inspector-field-value">
            {info.isSpecial ? '0 (virtual)' : `${info.byteLength} ${info.byteLength === 1 ? 'byte' : 'bytes'}`}
          </div>
        </div>
      </div>

      {!info.isSpecial && info.byteLength <= 6 && (
        <div className="inspector-field" style={{ marginTop: 10 }}>
          <div className="inspector-field-label">Binary (UTF-8)</div>
          <div className="inspector-field-value">{binaryBytes}</div>
        </div>
      )}

      {recipe && firstInfo && secondInfo && (
        <div className="recipe-bar">
          <span className="badge badge-merged">Merge #{recipe.step}</span>
          <span className="recipe-token">{formatCompactLabel(firstInfo.rawDisplay)}</span>
          <span className="eq-op">+</span>
          <span className="recipe-token">{formatCompactLabel(secondInfo.rawDisplay)}</span>
          <ArrowRightIcon size={13} />
          <span className="recipe-token">{formatCompactLabel(info.rawDisplay)}</span>
          <span style={{ color: 'var(--text-muted)', fontFamily: 'var(--font-mono)', fontSize: 11 }}>
            ({recipe.first} + {recipe.second})
          </span>
          {onJumpToMerge && (
            <button
              type="button"
              className="btn btn-sm btn-ghost"
              style={{ marginLeft: 'auto' }}
              onClick={() => onJumpToMerge(recipe.step)}
            >
              View rule
            </button>
          )}
        </div>
      )}
    </div>
  )
}
