import React, { useState } from 'react';
import {
  History,
  KeyRound,
  Download,
  ChevronDown,
  X,
  ShieldCheck,
} from 'lucide-react';
import logoImg from './logo.jpeg';

const PROVIDERS = [
  { value: 'auto', label: 'Auto (Balanced)' },
  { value: 'gemini', label: 'Fast & Concise (Gemini)' },
  { value: 'chatgpt', label: 'Strict PM (ChatGPT)' },
  { value: 'claude', label: 'Client-Friendly (Claude)' },
];

const THEMES = [
  { value: 'blue', label: 'Theme: Blue' },
  { value: 'black', label: 'Theme: Black' },
  { value: 'pink', label: 'Theme: Pastel Pink' },
  { value: 'light', label: 'Theme: Light' },
];

export default function TopBar({
  provider,
  onProviderChange,
  theme,
  onThemeChange,
  byokKeys,
  onByokChange,
  health,
  canExport,
  onExportPdf,
  historyCount,
  onOpenHistory,
  onGoWelcome,
}) {
  const [vaultOpen, setVaultOpen] = useState(false);

  const online = health?.status === 'ok';
  const configured = Boolean(health?.ai_configured);
  const hasAnyKey = Boolean(byokKeys?.openai || byokKeys?.anthropic);

  const statusText = !online
    ? 'Backend Offline'
    : configured
    ? 'Gemini Ready'
    : hasAnyKey
    ? 'Key Vault Ready'
    : 'Demo Mode';

  const dotClass = !online
    ? 'dot-red'
    : configured || hasAnyKey
    ? 'dot-green'
    : 'dot-amber';

  return (
    <header className="topbar">
      <button
        type="button"
        className="brand brand-btn"
        onClick={onGoWelcome}
        title="Back to welcome screen"
      >
        <div className="brand-icon">
          <img
            src={logoImg}
            alt="BriefReady logo"
            className="brand-logo-img"
          />
        </div>
        <div>
          <div className="brand-title">BriefReady</div>
          <div className="brand-sub">
            Because every great project starts with the right questions.
          </div>
        </div>
      </button>

      <div className="topbar-controls">
        <div className="topbar-left-group">
          <div className="status-pill" title="Backend & AI status">
            <span className={`dot ${dotClass}`} />
            <span>{statusText}</span>
          </div>

          <button
            type="button"
            data-tour="history-btn"
            className="btn btn-ghost"
            onClick={onOpenHistory}
          >
            <History size={15} />
            <span>History</span>
            {historyCount > 0 && (
              <span className="pill-badge">{historyCount}</span>
            )}
          </button>
        </div>

        <div className="topbar-right-group">
          <div className="select-wrap" data-tour="theme-select">
            <select
              aria-label="Color theme"
              value={theme}
              onChange={(e) => onThemeChange(e.target.value)}
            >
              {THEMES.map((t) => (
                <option key={t.value} value={t.value}>
                  {t.label}
                </option>
              ))}
            </select>
            <ChevronDown size={14} className="select-arrow" />
          </div>

          <div className="select-wrap" data-tour="provider-select">
            <select
              aria-label="AI mode and scoping style"
              value={provider}
              onChange={(e) => onProviderChange(e.target.value)}
            >
              {PROVIDERS.map((p) => (
                <option key={p.value} value={p.value}>
                  {p.label}
                </option>
              ))}
            </select>
            <ChevronDown size={14} className="select-arrow" />
          </div>

          <button
            type="button"
            data-tour="key-vault"
            className={`btn btn-ghost ${hasAnyKey ? 'btn-active-key' : ''}`}
            onClick={() => setVaultOpen((v) => !v)}
          >
            <KeyRound size={15} />
            <span>Key Vault</span>
          </button>

          <button
            type="button"
            data-tour="export-pdf"
            className="btn btn-primary"
            disabled={!canExport}
            onClick={onExportPdf}
          >
            <Download size={15} />
            <span>Export PDF</span>
          </button>
        </div>
      </div>

      {vaultOpen && (
        <div className="byok-drawer">
          <div className="byok-header">
            <div className="byok-title" style={{ color: '#22c55e' }}>
              <ShieldCheck size={16} />
              <span>Key Vault</span>
            </div>
            <button
              type="button"
              className="icon-btn"
              onClick={() => setVaultOpen(false)}
              aria-label="Close Key Vault"
            >
              <X size={16} />
            </button>
          </div>
          <p className="byok-desc">
            Optional browser-only keys stored in your local storage and only sent
            when you choose OpenAI (ChatGPT) or Anthropic (Claude).
          </p>
          <div className="byok-grid">
            <label>
              OpenAI (ChatGPT) API Key
              <input
                type="password"
                placeholder="sk-..."
                value={byokKeys?.openai || ''}
                onChange={(e) => onByokChange('openai', e.target.value)}
              />
            </label>
            <label>
              Anthropic (Claude) API Key
              <input
                type="password"
                placeholder="sk-ant-..."
                value={byokKeys?.anthropic || ''}
                onChange={(e) => onByokChange('anthropic', e.target.value)}
              />
            </label>
          </div>
        </div>
      )}
    </header>
  );
}