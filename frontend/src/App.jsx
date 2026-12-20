import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import './App.css'
import DecodeLabTab from './components/DecodeLabTab'
import Header from './components/Header'
import { AlertIcon, RefreshIcon, SparkIcon, UploadIcon } from './components/Icons'
import MergesTab from './components/MergesTab'
import PlaygroundTab from './components/PlaygroundTab'
import Toast from './components/Toast'
import TrainTab from './components/TrainTab'
import VocabTab from './components/VocabTab'
import { api } from './utils/api'
import { buildMergeRecipeMap } from './utils/bytes'
import { SAMPLE_CORPORA } from './utils/samples'

const THEME_KEY = 'minibpe_theme'
const DEFAULT_CORPUS = SAMPLE_CORPORA[0].text
const DEFAULT_INPUT = 'low lower lowest newer newest wider'

function getInitialTheme() {
  try {
    const saved = localStorage.getItem(THEME_KEY)
    if (saved === 'light' || saved === 'dark') return saved
  } catch {
    // ignore storage errors
  }
  return 'light'
}

export default function App() {
  const [activeTab, setActiveTab] = useState('playground')
  const [theme, setTheme] = useState(getInitialTheme)

  // Backend & tokenizer state
  const [apiOnline, setApiOnline] = useState(false)
  const [isTrained, setIsTrained] = useState(false)
  const [vocabulary, setVocabulary] = useState({})
  const [vocabSize, setVocabSize] = useState(0)
  const [merges, setMerges] = useState([])
  const [loading, setLoading] = useState(false)

  // Workspace inputs & outputs
  const [text, setText] = useState(DEFAULT_INPUT)
  const [corpusText, setCorpusText] = useState(DEFAULT_CORPUS)
  const [autoEncode, setAutoEncode] = useState(true)
  const [encoded, setEncoded] = useState(null)
  const [decodedResult, setDecodedResult] = useState(null)
  const [rawIdInput, setRawIdInput] = useState('')
  const [decodeLabOutput, setDecodeLabOutput] = useState(null)
  const [highlightedMergeStep, setHighlightedMergeStep] = useState(null)
  const [lastTrainedInfo, setLastTrainedInfo] = useState(null)

  // Toast notifications
  const [toasts, setToasts] = useState([])
  const toastCounter = useRef(0)

  const notify = useCallback((message, type = 'info') => {
    toastCounter.current += 1
    const id = toastCounter.current
    setToasts((prev) => [...prev.slice(-2), { id, message, type }])
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id))
    }, 3200)
  }, [])

  const handleCopy = useCallback(
    async (value, label = 'Copied to clipboard') => {
      try {
        await navigator.clipboard.writeText(value)
        notify(label, 'success')
      } catch {
        notify('Clipboard permission denied', 'error')
      }
    },
    [notify],
  )

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme)
    try {
      localStorage.setItem(THEME_KEY, theme)
    } catch {
      // ignore storage errors
    }
  }, [theme])

  const mergeRecipeMap = useMemo(() => buildMergeRecipeMap(merges), [merges])

  const fetchModelMetadata = useCallback(async () => {
    const [vocabData, mergeData] = await Promise.all([api.getVocab(), api.getMerges()])
    setVocabulary(vocabData.vocabulary || {})
    setVocabSize(vocabData.vocab_size || 0)
    setMerges(Array.isArray(mergeData) ? mergeData : [])
    setIsTrained(true)
  }, [])

  const checkBackendStatus = useCallback(
    async (showToast = false) => {
      try {
        await api.health()
        setApiOnline(true)

        try {
          await fetchModelMetadata()
          if (showToast) notify('Backend connected and model ready.', 'success')
        } catch (err) {
          if (err.status === 400) {
            setIsTrained(false)
            setVocabulary({})
            setVocabSize(0)
            setMerges([])
            if (showToast) notify('Backend online (not trained yet).', 'info')
          } else {
            throw err
          }
        }
      } catch {
        setApiOnline(false)
        setIsTrained(false)
        if (showToast) notify('Cannot reach MiniBPE API.', 'error')
      }
    },
    [fetchModelMetadata, notify],
  )

  useEffect(() => {
    let cancelled = false
    async function init() {
      try {
        await api.health()
        if (cancelled) return
        setApiOnline(true)
        try {
          const [vocabData, mergeData] = await Promise.all([api.getVocab(), api.getMerges()])
          if (cancelled) return
          setVocabulary(vocabData.vocabulary || {})
          setVocabSize(vocabData.vocab_size || 0)
          setMerges(Array.isArray(mergeData) ? mergeData : [])
          setIsTrained(true)
        } catch (err) {
          if (cancelled) return
          if (err.status === 400) {
            setIsTrained(false)
          }
        }
      } catch {
        if (cancelled) return
        setApiOnline(false)
      }
    }
    init()
    return () => {
      cancelled = true
    }
  }, [])

  const runEncode = useCallback(
    async (inputText, { silent = false } = {}) => {
      if (!apiOnline || !isTrained) return
      try {
        const result = await api.encode(inputText)
        setEncoded(result)
        setDecodedResult(null)
        if (!silent) {
          notify(`Encoded into ${result.tokens.length} tokens`, 'success')
        }
      } catch (err) {
        if (!silent) {
          notify(err.message || 'Encoding failed', 'error')
        }
      }
    },
    [apiOnline, isTrained, notify],
  )

  // Debounced auto-encode when text changes and model is ready
  useEffect(() => {
    if (!autoEncode || !apiOnline || !isTrained) return undefined
    const timer = setTimeout(() => {
      runEncode(text, { silent: true })
    }, 220)
    return () => clearTimeout(timer)
  }, [text, autoEncode, apiOnline, isTrained, runEncode])

  async function handleEncodeClick() {
    setLoading(true)
    try {
      await runEncode(text, { silent: false })
    } finally {
      setLoading(false)
    }
  }

  async function handleTrain(sourceText = corpusText) {
    if (!sourceText || !sourceText.trim()) {
      notify('Enter some training text first.', 'error')
      return
    }
    setLoading(true)
    try {
      const res = await api.train(sourceText)
      await fetchModelMetadata()
      setCorpusText(sourceText)
      setLastTrainedInfo({
        chars: Array.from(sourceText).length,
        numMerges: res.num_merges,
        time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }),
      })
      setEncoded(null)
      setDecodedResult(null)
      setDecodeLabOutput(null)
      notify(`Trained & saved (${res.num_merges} merges)`, 'success')
      // Immediately encode current playground text to showcase the newly trained model
      try {
        const enc = await api.encode(text)
        setEncoded(enc)
      } catch {
        // ignore follow-up encode error
      }
    } catch (err) {
      notify(err.message || 'Training failed', 'error')
    } finally {
      setLoading(false)
    }
  }

  async function handleLoadSaved() {
    setLoading(true)
    try {
      const res = await api.load()
      await fetchModelMetadata()
      setDecodedResult(null)
      notify(`Loaded tokenizer.json (${res.num_merges} merges)`, 'success')
      try {
        const enc = await api.encode(text)
        setEncoded(enc)
      } catch {
        // ignore follow-up encode error
      }
    } catch (err) {
      notify(err.message || 'Failed to load tokenizer.json', 'error')
    } finally {
      setLoading(false)
    }
  }

  async function handleDecodeRoundTrip() {
    if (!encoded || encoded.ids.length === 0) return
    setLoading(true)
    try {
      const res = await api.decode(encoded.ids)
      setDecodedResult(res)
      const isMatch = res.message === encoded.text
      notify(
        isMatch ? 'Round-trip decode matches exactly!' : 'Decoded with differences.',
        isMatch ? 'success' : 'info',
      )
    } catch (err) {
      notify(err.message || 'Decoding failed', 'error')
    } finally {
      setLoading(false)
    }
  }

  async function handleDecodeIds(ids) {
    setLoading(true)
    try {
      const res = await api.decode(ids)
      setDecodeLabOutput(res)
      notify(`Decoded ${ids.length} token IDs`, 'success')
    } catch (err) {
      notify(err.message || 'Decoding failed', 'error')
      throw err
    } finally {
      setLoading(false)
    }
  }

  function handleSendToDecodeLab(ids) {
    setRawIdInput(ids.join(', '))
    setDecodeLabOutput(null)
    setActiveTab('decode')
  }

  function handleJumpToMerge(step) {
    setHighlightedMergeStep(step)
    setActiveTab('merges')
  }

  return (
    <div className="app-shell">
      <Header
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        apiOnline={apiOnline}
        isTrained={isTrained}
        mergesCount={merges.length}
        vocabSize={vocabSize}
        theme={theme}
        onToggleTheme={() => setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'))}
        onRefreshStatus={() => checkBackendStatus(true)}
      />

      <main className="app-main">
        {/* Global Status Banners */}
        {!apiOnline && (
          <div className="banner danger" role="alert">
            <div className="banner-content">
              <AlertIcon size={18} className="banner-icon" />
              <div>
                <div className="banner-title">FastAPI backend is not reachable</div>
                <div className="banner-desc">
                  Start the backend from the repository root with{' '}
                  <code className="mono">uvicorn api.main:app --reload</code>, then click Retry.
                </div>
              </div>
            </div>
            <div className="banner-actions">
              <button
                type="button"
                className="btn btn-sm"
                onClick={() => checkBackendStatus(true)}
              >
                <RefreshIcon size={14} />
                Retry Connection
              </button>
            </div>
          </div>
        )}

        {apiOnline && !isTrained && (
          <div className="banner warning" role="status">
            <div className="banner-content">
              <AlertIcon size={18} className="banner-icon" />
              <div>
                <div className="banner-title">Tokenizer is not trained in memory yet</div>
                <div className="banner-desc">
                  Load the existing <code>tokenizer.json</code> file or train on the default corpus to unlock encoding, vocabulary, and merge visualization.
                </div>
              </div>
            </div>
            <div className="banner-actions">
              <button
                type="button"
                className="btn btn-sm btn-primary"
                onClick={handleLoadSaved}
                disabled={loading}
              >
                <UploadIcon size={14} />
                Load tokenizer.json
              </button>
              <button
                type="button"
                className="btn btn-sm"
                onClick={() => handleTrain(DEFAULT_CORPUS)}
                disabled={loading}
              >
                <SparkIcon size={14} />
                Train on input.txt
              </button>
            </div>
          </div>
        )}

        {/* Active View */}
        <div key={activeTab} className="view-enter">
          {activeTab === 'playground' && (
            <PlaygroundTab
              text={text}
              onTextChange={setText}
              autoEncode={autoEncode}
              onToggleAutoEncode={setAutoEncode}
              onEncode={handleEncodeClick}
              onTrainFromPlayground={() => handleTrain(text)}
              onDecodeRoundTrip={handleDecodeRoundTrip}
              onSendToDecodeLab={handleSendToDecodeLab}
              onOpenMergePlayback={() => setActiveTab('merges')}
              onJumpToMerge={handleJumpToMerge}
              encoded={encoded}
              decodedResult={decodedResult}
              loading={loading}
              isTrained={isTrained}
              apiOnline={apiOnline}
              vocabSize={vocabSize}
              mergesCount={merges.length}
              mergeRecipeMap={mergeRecipeMap}
              onCopy={handleCopy}
            />
          )}

          {activeTab === 'merges' && (
            <MergesTab
              merges={merges}
              vocabulary={vocabulary}
              isTrained={isTrained}
              text={text}
              onTextChange={setText}
              highlightedMergeStep={highlightedMergeStep}
              onSelectMergeStep={setHighlightedMergeStep}
            />
          )}

          {activeTab === 'vocab' && (
            <VocabTab
              vocabulary={vocabulary}
              vocabSize={vocabSize}
              isTrained={isTrained}
              mergeRecipeMap={mergeRecipeMap}
              onCopy={handleCopy}
              onJumpToMerge={handleJumpToMerge}
            />
          )}

          {activeTab === 'decode' && (
            <DecodeLabTab
              rawIdInput={rawIdInput}
              onRawIdInputChange={setRawIdInput}
              onDecodeIds={handleDecodeIds}
              decodeLabOutput={decodeLabOutput}
              vocabSize={vocabSize}
              vocabulary={vocabulary}
              isTrained={isTrained}
              apiOnline={apiOnline}
              loading={loading}
              encoded={encoded}
              onCopy={handleCopy}
            />
          )}

          {activeTab === 'train' && (
            <TrainTab
              corpusText={corpusText}
              onCorpusChange={setCorpusText}
              onTrain={() => handleTrain(corpusText)}
              onLoadSaved={handleLoadSaved}
              onOpenPlayground={() => setActiveTab('playground')}
              onOpenMerges={() => setActiveTab('merges')}
              loading={loading}
              apiOnline={apiOnline}
              isTrained={isTrained}
              vocabSize={vocabSize}
              mergesCount={merges.length}
              lastTrainedInfo={lastTrainedInfo}
              onNotify={notify}
            />
          )}
        </div>
      </main>

      <footer className="app-footer">
        <div className="footer-inner">
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
            <strong style={{ color: 'var(--text)' }}>MiniBPE</strong>
            <span>Byte-Level BPE Tokenizer Visualizer</span>
          </div>
          <div className="footer-pills">
            {isTrained && (
              <span className="footer-pill">
                {vocabSize} vocab · {merges.length} merges
              </span>
            )}
            <span className="footer-pill">UTF-8</span>
            <span className="footer-pill">FastAPI</span>
            <span className="footer-pill">React 19</span>
          </div>
        </div>
      </footer>

      <Toast toasts={toasts} />
    </div>
  )
}
