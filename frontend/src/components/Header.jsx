import {
  BookIcon,
  CodeIcon,
  CpuIcon,
  LayersIcon,
  MoonIcon,
  SparkIcon,
  SunIcon,
} from './Icons'

export default function Header({
  activeTab,
  onSelectTab,
  apiOnline,
  isTrained,
  mergesCount,
  vocabSize,
  theme,
  onToggleTheme,
  onRefreshStatus,
}) {
  const tabs = [
    { id: 'playground', label: 'Playground', icon: SparkIcon },
    { id: 'merges', label: 'Merges', icon: LayersIcon, badge: isTrained ? mergesCount : null },
    { id: 'vocab', label: 'Vocabulary', icon: BookIcon, badge: isTrained ? vocabSize : null },
    { id: 'decode', label: 'Decode Lab', icon: CodeIcon },
    { id: 'train', label: 'Train & Load', icon: CpuIcon },
  ]

  const statusClass = !apiOnline ? 'offline' : isTrained ? 'ready' : 'untrained'
  const statusLabel = !apiOnline
    ? 'API Offline'
    : isTrained
      ? 'Model Ready'
      : 'Not Trained'

  return (
    <header className="app-header">
      <div className="header-inner">
        <div className="brand">
          <div className="brand-mark">BP</div>
          <div className="brand-text">
            <h1>MiniBPE</h1>
            <p>Byte Pair Encoding Visualizer</p>
          </div>
        </div>

        <nav className="nav-tabs" aria-label="Workspace sections">
          {tabs.map((tab) => {
            const TabIcon = tab.icon
            const isActive = activeTab === tab.id
            return (
              <button
                key={tab.id}
                type="button"
                className={`nav-tab ${isActive ? 'active' : ''}`}
                onClick={() => onSelectTab(tab.id)}
              >
                <TabIcon size={15} />
                <span>{tab.label}</span>
                {tab.badge !== null && tab.badge !== undefined && (
                  <span className="nav-badge">{tab.badge}</span>
                )}
              </button>
            )
          })}
        </nav>

        <div className="header-right">
          <button
            type="button"
            className={`status-pill ${statusClass}`}
            onClick={onRefreshStatus}
            title="Click to re-check backend status"
          >
            <span className="status-dot" />
            <span>{statusLabel}</span>
          </button>

          <button
            type="button"
            className="icon-btn"
            onClick={onToggleTheme}
            title={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
            aria-label="Toggle color theme"
          >
            {theme === 'dark' ? <SunIcon size={16} /> : <MoonIcon size={16} />}
          </button>
        </div>
      </div>
    </header>
  )
}
