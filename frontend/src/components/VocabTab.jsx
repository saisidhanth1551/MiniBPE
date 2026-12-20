import { useMemo, useState } from 'react'
import {
  decodeHexInfo,
  formatCompactLabel,
  formatHexSpaced,
  getSpecialTokensMap,
} from '../utils/bytes'
import { BookIcon, SearchIcon } from './Icons'
import TokenInspector from './TokenInspector'

export default function VocabTab({
  vocabulary,
  vocabSize,
  isTrained,
  mergeRecipeMap,
  onCopy,
  onJumpToMerge,
}) {
  const [filter, setFilter] = useState('merged')
  const [query, setQuery] = useState('')
  const [selectedId, setSelectedId] = useState(null)

  const allEntries = useMemo(() => {
    if (!isTrained || !vocabulary) return []
    const list = Object.entries(vocabulary).map(([hex, id]) => {
      const info = decodeHexInfo(hex)
      const category = id >= 256 ? 'merged' : 'base'
      return {
        id,
        token: hex.toLowerCase(),
        info,
        category,
      }
    })

    const special = getSpecialTokensMap(vocabSize)
    Object.entries(special).forEach(([name, id]) => {
      list.push({
        id,
        token: name,
        info: decodeHexInfo(name),
        category: 'special',
      })
    })

    return list.sort((a, b) => a.id - b.id)
  }, [vocabulary, vocabSize, isTrained])

  const counts = useMemo(() => {
    let merged = 0
    let base = 0
    let special = 0
    allEntries.forEach((e) => {
      if (e.category === 'merged') merged++
      else if (e.category === 'base') base++
      else special++
    })
    return { all: allEntries.length, merged, base, special }
  }, [allEntries])

  const filteredEntries = useMemo(() => {
    const q = query.trim().toLowerCase()
    return allEntries.filter((e) => {
      if (filter !== 'all' && e.category !== filter) return false
      if (!q) return true
      if (String(e.id).includes(q)) return true
      if (e.token.toLowerCase().includes(q)) return true
      if (e.info.rawDisplay.toLowerCase().includes(q)) return true
      if (formatCompactLabel(e.info.rawDisplay).toLowerCase().includes(q)) return true
      return false
    })
  }, [allEntries, filter, query])

  const selectedEntry =
    selectedId !== null
      ? allEntries.find((e) => e.id === selectedId) || null
      : filteredEntries[0] || null

  if (!isTrained) {
    return (
      <section className="card">
        <div className="empty-state">
          <div className="empty-state-icon">
            <BookIcon size={20} />
          </div>
          <h3>Vocabulary unavailable</h3>
          <p>Load tokenizer.json or train the model to search and inspect all tokens.</p>
        </div>
      </section>
    )
  }

  return (
    <div className="stack">
      <div className="toolbar">
        <div>
          <h2 className="section-heading">Vocabulary Explorer</h2>
          <p className="section-desc">
            Browse {counts.all} total entries — 256 base bytes, {counts.merged} learned merges, and {counts.special} special tokens
          </p>
        </div>
      </div>

      <section className="card">
        <div className="card-header">
          <div className="segmented">
            <button
              type="button"
              className={filter === 'merged' ? 'active' : ''}
              onClick={() => setFilter('merged')}
            >
              Merged ({counts.merged})
            </button>
            <button
              type="button"
              className={filter === 'base' ? 'active' : ''}
              onClick={() => setFilter('base')}
            >
              Base Bytes ({counts.base})
            </button>
            <button
              type="button"
              className={filter === 'special' ? 'active' : ''}
              onClick={() => setFilter('special')}
            >
              Special ({counts.special})
            </button>
            <button
              type="button"
              className={filter === 'all' ? 'active' : ''}
              onClick={() => setFilter('all')}
            >
              All ({counts.all})
            </button>
          </div>

          <div className="search-wrap">
            <SearchIcon size={15} className="search-icon" />
            <input
              type="text"
              className="input input-sm search-input"
              placeholder="Search by ID, text, or hex..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>
        </div>

        <div className="card-body">
          <div className="table-wrap scrollable">
            <table className="data-table">
              <thead>
                <tr>
                  <th>ID</th>
                  <th>Token</th>
                  <th>Category</th>
                  <th>Hex Bytes</th>
                  <th>Byte Length</th>
                  <th>UTF-8 Status</th>
                </tr>
              </thead>
              <tbody>
                {filteredEntries.length === 0 ? (
                  <tr>
                    <td colSpan={6} style={{ textAlign: 'center', color: 'var(--text-muted)', padding: 28 }}>
                      No vocabulary entries match &ldquo;{query}&rdquo;.
                    </td>
                  </tr>
                ) : (
                  filteredEntries.map((entry) => {
                    const isActive = selectedEntry && selectedEntry.id === entry.id
                    return (
                      <tr
                        key={entry.id}
                        className={`clickable ${isActive ? 'is-active' : ''}`}
                        onClick={() => setSelectedId(entry.id)}
                      >
                        <td className="mono" style={{ fontWeight: 600 }}>
                          {entry.id}
                        </td>
                        <td className="mono" style={{ fontWeight: 600 }}>
                          {entry.info.isSpecial
                            ? entry.token
                            : formatCompactLabel(entry.info.rawDisplay)}
                        </td>
                        <td>
                          <span
                            className={`badge ${entry.category === 'special' ? 'badge-special' : entry.category === 'merged' ? 'badge-merged' : ''}`}
                          >
                            {entry.category === 'merged'
                              ? 'Merged'
                              : entry.category === 'special'
                                ? 'Special'
                                : 'Base'}
                          </span>
                        </td>
                        <td className="mono" style={{ fontSize: 12 }}>
                          {entry.info.isSpecial ? '—' : formatHexSpaced(entry.token)}
                        </td>
                        <td className="mono">
                          {entry.info.isSpecial ? '0B' : `${entry.info.byteLength}B`}
                        </td>
                        <td>
                          {entry.info.isSpecial ? (
                            <span className="badge badge-special">Control</span>
                          ) : entry.info.isValidUtf8 ? (
                            <span className="badge badge-success">Valid UTF-8</span>
                          ) : (
                            <span className="badge badge-warning">Partial byte</span>
                          )}
                        </td>
                      </tr>
                    )
                  })
                )}
              </tbody>
            </table>
          </div>

          {selectedEntry && (
            <TokenInspector
              token={selectedEntry.token}
              id={selectedEntry.id}
              mergeRecipeMap={mergeRecipeMap}
              onCopy={onCopy}
              onJumpToMerge={onJumpToMerge}
            />
          )}
        </div>
      </section>
    </div>
  )
}
