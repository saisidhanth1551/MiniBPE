const utf8Encoder = new TextEncoder()
const utf8DecoderStrict = new TextDecoder('utf-8', { fatal: true })
const utf8DecoderLoose = new TextDecoder('utf-8', { fatal: false })

export const SPECIAL_TOKEN_NAMES = new Set(['<PAD>', '<BOS>', '<EOS>'])

export function isSpecialToken(token) {
  return SPECIAL_TOKEN_NAMES.has(token)
}

export function isHexString(value) {
  return typeof value === 'string' && value.length > 0 && value.length % 2 === 0 && /^[0-9a-fA-F]+$/.test(value)
}

export function hexToBytes(hex) {
  if (!isHexString(hex)) return new Uint8Array(0)
  const out = new Uint8Array(hex.length / 2)
  for (let i = 0; i < hex.length; i += 2) {
    out[i / 2] = parseInt(hex.slice(i, i + 2), 16)
  }
  return out
}

export function bytesToHex(bytes) {
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('')
}

export function textToUtf8Bytes(text) {
  return utf8Encoder.encode(text || '')
}

export function formatHexSpaced(hex) {
  if (!hex) return ''
  const parts = []
  for (let i = 0; i < hex.length; i += 2) {
    parts.push(hex.slice(i, i + 2).toUpperCase())
  }
  return parts.join(' ')
}

export function formatBinary(bytes) {
  return Array.from(bytes, (b) => b.toString(2).padStart(8, '0')).join(' ')
}

/**
 * Decode a hex string representing raw bytes into UTF-8 info.
 * Marks partial / invalid UTF-8 sequences cleanly (common with emojis & CJK/Indic bytes).
 */
export function decodeHexInfo(hex) {
  if (isSpecialToken(hex)) {
    return {
      isSpecial: true,
      hex,
      bytes: new Uint8Array(0),
      byteLength: 0,
      text: hex,
      displayText: hex,
      rawDisplay: hex,
      isValidUtf8: true,
      isWhitespaceOnly: false,
      hasControl: false,
    }
  }

  const bytes = hexToBytes(hex)
  let text
  let isValidUtf8 = true

  try {
    text = utf8DecoderStrict.decode(bytes)
  } catch {
    isValidUtf8 = false
    text = utf8DecoderLoose.decode(bytes)
  }

  const hasControl = Array.from(bytes).some((b) => b < 0x20 || b === 0x7f)
  const isWhitespaceOnly = isValidUtf8 && text.length > 0 && /^\s+$/.test(text)

  const displayText = isValidUtf8
    ? formatVisibleWhitespace(text)
    : Array.from(bytes, (b) => `\\x${b.toString(16).padStart(2, '0')}`).join('')

  return {
    isSpecial: false,
    hex: hex.toLowerCase(),
    bytes,
    byteLength: bytes.length,
    text,
    displayText,
    rawDisplay: isValidUtf8 ? text : displayText,
    isValidUtf8,
    isWhitespaceOnly,
    hasControl,
  }
}

export function formatVisibleWhitespace(text) {
  let out = ''
  for (let i = 0; i < text.length; i++) {
    const ch = text[i]
    const code = ch.charCodeAt(0)
    if (ch === ' ') out += '·'
    else if (ch === '\n') out += '↵\n'
    else if (ch === '\r') out += '␍'
    else if (ch === '\t') out += '→'
    else if (code < 0x20 || code === 0x7f) out += `\\x${code.toString(16).padStart(2, '0')}`
    else out += ch
  }
  return out
}

export function formatCompactLabel(text) {
  let out = ''
  for (let i = 0; i < text.length; i++) {
    const ch = text[i]
    const code = ch.charCodeAt(0)
    if (ch === ' ') out += '␣'
    else if (ch === '\n') out += '\\n'
    else if (ch === '\r') out += '\\r'
    else if (ch === '\t') out += '\\t'
    else if (code < 0x20 || code === 0x7f) out += `\\x${code.toString(16).padStart(2, '0')}`
    else out += ch
  }
  return out
}

export function getSpecialTokensMap(vocabSize) {
  if (!vocabSize || vocabSize < 0) return {}
  return {
    '<PAD>': vocabSize,
    '<BOS>': vocabSize + 1,
    '<EOS>': vocabSize + 2,
  }
}

export function buildReverseSpecialMap(vocabSize) {
  const map = getSpecialTokensMap(vocabSize)
  const rev = {}
  for (const [label, id] of Object.entries(map)) {
    rev[id] = label
  }
  return rev
}

export function buildReverseVocabMap(vocabulary) {
  const rev = {}
  if (!vocabulary) return rev
  for (const [hex, id] of Object.entries(vocabulary)) {
    rev[id] = hex.toLowerCase()
  }
  return rev
}

/**
 * Returns a lookup map from merged hex token -> { step, first, second, result }
 */
export function buildMergeRecipeMap(merges) {
  const map = new Map()
  if (!Array.isArray(merges)) return map
  merges.forEach((pair, index) => {
    const first = (pair.first || '').toLowerCase()
    const second = (pair.second || '').toLowerCase()
    const result = first + second
    if (!map.has(result)) {
      map.set(result, {
        step: index + 1,
        first,
        second,
        result,
      })
    }
  })
  return map
}

export function getTokenCategory(token, id) {
  if (isSpecialToken(token)) return 'special'
  if (typeof id === 'number' && id >= 256) return 'merged'
  if (isHexString(token) && token.length > 2) return 'merged'
  return 'base'
}

/**
 * Exact client-side simulation of MiniBPE.encode's merge passes,
 * matching tokenizer/core.py: re.findall(r"\S+|\s+", text).
 * Returns step 0 (raw UTF-8 bytes) through step merges.length.
 */
export function simulateMergeSteps(text, merges) {
  if (!text) {
    return [
      {
        step: 0,
        rule: null,
        chunks: [],
        tokens: [],
        tokenCount: 0,
        mergesApplied: 0,
      },
    ]
  }

  const rawChunks = text.match(/\S+|\s+/g) || []
  let current = rawChunks.map((chunk) =>
    Array.from(utf8Encoder.encode(chunk), (b) => b.toString(16).padStart(2, '0')),
  )

  const flatten = (chunks) => chunks.flat()
  const steps = [
    {
      step: 0,
      rule: null,
      chunks: current.map((c) => c.map((hex) => ({ hex, mergedNow: false }))),
      tokens: flatten(current),
      tokenCount: flatten(current).length,
      mergesApplied: 0,
    },
  ]

  for (let m = 0; m < merges.length; m++) {
    const first = (merges[m].first || '').toLowerCase()
    const second = (merges[m].second || '').toLowerCase()
    const combined = first + second
    let mergesApplied = 0

    const nextChunks = []
    const annotatedChunks = []

    for (const word of current) {
      const nextWord = []
      const annotatedWord = []
      let i = 0
      while (i < word.length) {
        if (i < word.length - 1 && word[i] === first && word[i + 1] === second) {
          nextWord.push(combined)
          annotatedWord.push({ hex: combined, mergedNow: true })
          mergesApplied += 1
          i += 2
        } else {
          nextWord.push(word[i])
          annotatedWord.push({ hex: word[i], mergedNow: false })
          i += 1
        }
      }
      nextChunks.push(nextWord)
      annotatedChunks.push(annotatedWord)
    }

    current = nextChunks
    const flat = flatten(current)
    steps.push({
      step: m + 1,
      rule: { first, second, result: combined, step: m + 1 },
      chunks: annotatedChunks,
      tokens: flat,
      tokenCount: flat.length,
      mergesApplied,
    })
  }

  return steps
}

/**
 * Computes corpus-level analytics for the Train tab preview
 * (matching tokenizer/core.py's chunking and byte-pair counting).
 */
export function analyzeCorpus(text, maxPairs = 8) {
  const bytes = textToUtf8Bytes(text)
  const chars = Array.from(text || '').length
  const words = text && text.trim() ? text.trim().split(/\s+/).length : 0
  const lines = text ? text.split('\n').length : 0
  const uniqueBytes = new Set(bytes).size

  const chunks = text ? text.match(/\S+|\s+/g) || [] : []
  const pairCounts = new Map()
  for (const chunk of chunks) {
    const chunkBytes = Array.from(utf8Encoder.encode(chunk), (b) => b.toString(16).padStart(2, '0'))
    for (let i = 0; i < chunkBytes.length - 1; i++) {
      const key = `${chunkBytes[i]}|${chunkBytes[i + 1]}`
      pairCounts.set(key, (pairCounts.get(key) || 0) + 1)
    }
  }

  const topPairs = Array.from(pairCounts.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, maxPairs)
    .map(([key, count]) => {
      const [first, second] = key.split('|')
      return { first, second, result: first + second, count }
    })

  return {
    chars,
    words,
    lines,
    byteCount: bytes.length,
    uniqueBytes,
    chunkCount: chunks.length,
    topPairs,
  }
}

export function parseTokenIdInput(raw) {
  const trimmed = (raw || '').trim()
  if (!trimmed) return { ids: [], invalid: [] }
  const parts = trimmed.split(/[\s,;[\]]+/).filter(Boolean)
  const ids = []
  const invalid = []
  for (const part of parts) {
    if (/^\d+$/.test(part)) {
      ids.push(Number(part))
    } else {
      invalid.push(part)
    }
  }
  return { ids, invalid }
}

/**
 * Compute encoding statistics separating special tokens from content tokens.
 */
export function computeEncodingStats(text, tokens, ids) {
  const rawBytes = textToUtf8Bytes(text).length
  const totalTokens = tokens.length
  let specialCount = 0
  let mergedCount = 0
  let baseCount = 0
  const lengthCounts = new Map()

  tokens.forEach((tok, idx) => {
    const id = ids[idx]
    const cat = getTokenCategory(tok, id)
    if (cat === 'special') {
      specialCount += 1
    } else {
      const byteLen = tok.length / 2
      lengthCounts.set(byteLen, (lengthCounts.get(byteLen) || 0) + 1)
      if (cat === 'merged') mergedCount += 1
      else baseCount += 1
    }
  })

  const contentTokens = totalTokens - specialCount
  const compressionRatio = contentTokens > 0 ? rawBytes / contentTokens : 0
  const byteReductionPct = rawBytes > 0 ? ((rawBytes - contentTokens) / rawBytes) * 100 : 0

  const lengthDistribution = Array.from(lengthCounts.entries())
    .sort((a, b) => a[0] - b[0])
    .map(([byteLen, count]) => ({ byteLen, count }))

  return {
    rawBytes,
    totalTokens,
    contentTokens,
    specialCount,
    mergedCount,
    baseCount,
    compressionRatio,
    byteReductionPct,
    lengthDistribution,
  }
}
