import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowLeft, Sparkles } from 'lucide-react';
import TopBar from './components/TopBar';
import Welcome from './components/Welcome';
import SourcePanel from './components/SourcePanel';
import AnalysisPanel from './components/AnalysisPanel';
import GuidedTour from './components/GuidedTour';
import HistoryModal from './components/HistoryModal';
import Doodles from './components/Doodles';
import { checkHealth, fetchLiveFx, analyzeBrief } from './api';
import { exportBriefToPdf } from './utils/pdfExport';
import {
  loadHistory,
  saveHistory,
  loadByokKeys,
  saveByokKeys,
  loadPricingPrefs,
  savePricingPrefs,
} from './utils/storage';
import { redactSensitive } from './utils/pii';
import { effectiveBuffer } from './utils/pricing';

const STORAGE_THEME = 'briefready_theme_v1';
const STORAGE_TOUR_DONE = 'briefready_tour_done_v1';
const STORAGE_CHOICE = 'briefready_welcome_choice_v1';

const DEFAULT_FX = {
  rate: 85.0,
  rates: {
    USD: 1,
    INR: 85.0,
    EUR: 0.92,
    GBP: 0.79,
    CAD: 1.39,
    AUD: 1.54,
    AED: 3.67,
  },
  cached: false,
  source: 'default',
};

function loadJson(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function extractReplyDraft(res) {
  if (!res || typeof res !== 'object') return '';
  const root = res.data || res.analysis || res;
  return (
    root.reply_draft ||
    root.client_reply_draft ||
    root.client_reply ||
    root.draft_reply ||
    root.reply ||
    res.reply_draft ||
    res.client_reply_draft ||
    ''
  );
}

function normalizeChecklistTiers(items) {
  return (items || []).map((item, idx) => ({
    id: item.id || `deliv-${idx + 1}`,
    ...item,
    scope_tier: item.scope_tier === 'v2' ? 'v2' : 'mvp',
  }));
}

export default function App() {
  const [stage, setStage] = useState('welcome'); // 'welcome' | 'paste' | 'results'
  const [welcomeChoice, setWelcomeChoice] = useState(() =>
    loadJson(STORAGE_CHOICE, null)
  );
  const [provider, setProvider] = useState('auto');
  const [theme, setTheme] = useState(() => {
    const saved = loadJson(STORAGE_THEME, 'blue');
    return ['blue', 'black', 'pink', 'light'].includes(saved) ? saved : 'blue';
  });
  const [byokKeys, setByokKeys] = useState(() => loadByokKeys());
  const [health, setHealth] = useState({ status: 'ok', ai_configured: true });
  const [fxInfo, setFxInfo] = useState(DEFAULT_FX);

  const [clientMode, setClientMode] = useState('guided'); // 'guided' | 'strict_stack'
  const [requestedProgram, setRequestedProgram] = useState('');
  const [scopeFilter, setScopeFilter] = useState('full'); // 'full' | 'mvp'
  const strictInputRef = useRef(null);

  const [rawText, setRawText] = useState('');
  const [viewMode, setViewMode] = useState('edit'); // 'edit' | 'highlight'
  const [analysis, setAnalysis] = useState(null);
  const [checklist, setChecklist] = useState([]);
  const [replyText, setReplyText] = useState('');
  const [loading, setLoading] = useState(false);
  const [activeTab, setActiveTab] = useState('brief');
  const [focusQuote, setFocusQuote] = useState('');

  const [pricing, setPricing] = useState(() => loadPricingPrefs());
  const [history, setHistory] = useState(() => loadHistory());
  const [historyModalOpen, setHistoryModalOpen] = useState(false);
  const [comparePair, setComparePair] = useState(null);

  const [toast, setToast] = useState(null);
  const toastTimerRef = useRef(0);

  const [tourOpen, setTourOpen] = useState(false);
  const [tourPhase, setTourPhase] = useState('paste');
  const [tourCompletedPhases, setTourCompletedPhases] = useState(() =>
    loadJson(STORAGE_TOUR_DONE, { paste: false, results: false })
  );
  const tourSessionRef = useRef(false);
  const pendingResultsTourRef = useRef(false);

  const notify = useCallback((msgOrObj, durationMs = 3200) => {
    window.clearTimeout(toastTimerRef.current);
    const payload =
      typeof msgOrObj === 'string' ? { message: msgOrObj } : msgOrObj;
    setToast(payload);
    toastTimerRef.current = window.setTimeout(() => {
      setToast(null);
    }, durationMs);
  }, []);

  useEffect(() => () => window.clearTimeout(toastTimerRef.current), []);

  useEffect(() => {
    checkHealth()
      .then((h) => h && setHealth(h))
      .catch(() => setHealth({ status: 'offline', ai_configured: false }));
    fetchLiveFx()
      .then((fx) => fx && setFxInfo(fx))
      .catch(() => {});
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_THEME, JSON.stringify(theme));
    } catch {}
  }, [theme]);

  useEffect(() => {
    savePricingPrefs(pricing);
  }, [pricing]);

  useEffect(() => {
    saveByokKeys(byokKeys);
  }, [byokKeys]);

  useEffect(() => {
    if (stage !== 'results' || !analysis || !pendingResultsTourRef.current) {
      return;
    }
    const timer = window.setTimeout(() => {
      pendingResultsTourRef.current = false;
      tourSessionRef.current = false;
      setTourPhase('results');
      setTourOpen(true);
    }, 150);
    return () => window.clearTimeout(timer);
  }, [stage, analysis]);

  const persistHistory = useCallback((next) => {
    const sliced = next.slice(0, 30);
    setHistory(sliced);
    saveHistory(sliced);
  }, []);

  const openHistoryWithPair = useCallback((baselineId, revisionId) => {
    if (baselineId && revisionId) {
      setComparePair({ baselineId, revisionId });
    } else {
      setComparePair(null);
    }
    setHistoryModalOpen(true);
  }, []);

  const handleByokChange = (field, value) => {
    setByokKeys((prev) => ({ ...prev, [field]: value }));
  };

  const handleRefreshFx = async () => {
    try {
      const fx = await fetchLiveFx();
      if (fx) {
        setFxInfo(fx);
        notify('Updated live FX rates');
      }
    } catch {
      notify('Could not refresh FX rates');
    }
  };

  const sensitiveCount = redactSensitive(rawText).count;

  const handleRedactSensitive = () => {
    setRawText(redactSensitive(rawText).text);
    notify('Redacted detected emails, phone numbers, API keys and PANs');
  };

  const saveSnapshotToHistory = useCallback(
    (nextAnalysis, nextChecklist, nextReply, sourceText) => {
      const id = `snap-${Date.now()}`;
      const snapshot = {
        id,
        label: nextAnalysis?.project_title || 'Untitled Brief',
        provider,
        clientMode,
        requestedProgram,
        rawText: sourceText,
        analysis: nextAnalysis,
        checklist: nextChecklist,
        replyText: nextReply,
        savedAt: Date.now(),
      };
      const prevTopId = history[0]?.id || null;
      persistHistory([snapshot, ...history]);
      return { snapshot, prevTopId };
    },
    [history, provider, clientMode, requestedProgram, persistHistory]
  );

  const runAnalysis = useCallback(
    async (textToAnalyze, { isRevision = false } = {}) => {
      const clean = (textToAnalyze || '').trim();
      if (!clean) {
        notify('Paste a client message first');
        return;
      }

      if (clientMode === 'strict_stack' && !requestedProgram.trim()) {
        notify('Enter the required program/stack first (e.g., C CLI, Flask, Excel)');
        strictInputRef.current?.focus();
        return;
      }

      const apiKey =
        provider === 'openai' || provider === 'chatgpt'
          ? byokKeys?.openai || byokKeys?.chatgpt || ''
          : provider === 'anthropic' || provider === 'claude'
          ? byokKeys?.anthropic || byokKeys?.claude || ''
          : byokKeys?.gemini || '';

      setLoading(true);
      setRawText(clean);
      try {
        const res = await analyzeBrief({
          rawText: clean,
          provider,
          apiKey,
          clientMode,
          requestedProgram,
        });
        const nextChecklist = normalizeChecklistTiers(
          res.deliverables_checklist || []
        );
        const nextReply = extractReplyDraft(res);
        setAnalysis(res);
        setChecklist(nextChecklist);
        setReplyText(nextReply);
        setScopeFilter('full');
        setActiveTab('brief');
        setStage('results');

        const { snapshot, prevTopId } = saveSnapshotToHistory(
          res,
          nextChecklist,
          nextReply,
          clean
        );

        if (isRevision && prevTopId) {
          const prevItem = history.find((h) => h.id === prevTopId);
          const beforeScore = prevItem?.analysis?.clarity_score ?? 0;
          const afterScore = res?.clarity_score ?? 0;
          const pair = { baselineId: prevTopId, revisionId: snapshot.id };
          setComparePair(pair);

          notify(
            {
              message: `Revision analyzed (${beforeScore} -> ${afterScore})`,
              actionLabel: 'Compare',
              onAction: () => {
                setToast(null);
                openHistoryWithPair(pair.baselineId, pair.revisionId);
              },
            },
            6500
          );
        } else {
          notify(`Analyzed — Clarity ${res.clarity_score ?? 0}/100`);
          if (tourSessionRef.current) {
            pendingResultsTourRef.current = true;
          }
        }
      } catch (err) {
        notify(err?.message || 'Analysis failed');
      } finally {
        setLoading(false);
      }
    },
    [
      provider,
      byokKeys,
      clientMode,
      requestedProgram,
      history,
      saveSnapshotToHistory,
      openHistoryWithPair,
      notify,
    ]
  );

  const handleAnalyzeRevision = useCallback(
    (combinedText) => runAnalysis(combinedText, { isRevision: true }),
    [runAnalysis]
  );

  const handleSaveSnapshot = () => {
    if (!analysis) return;
    saveSnapshotToHistory(analysis, checklist, replyText, rawText);
    notify('Saved version snapshot to History');
  };

  const handleLoadHistoryItem = (item) => {
    setRawText(item.rawText || '');
    setAnalysis(item.analysis || null);
    setChecklist(
      normalizeChecklistTiers(
        item.checklist || item.analysis?.deliverables_checklist || []
      )
    );
    setReplyText(item.replyText || extractReplyDraft(item.analysis));
    if (item.clientMode) setClientMode(item.clientMode);
    if (typeof item.requestedProgram === 'string') {
      setRequestedProgram(item.requestedProgram);
    }
    setScopeFilter('full');
    setActiveTab('brief');
    setStage('results');
    notify(`Restored "${item.label}"`);
  };

  const handleDeleteHistoryItem = (id) => {
    const next = history.filter((h) => h.id !== id);
    persistHistory(next);
    notify('Deleted snapshot');
  };

  const handleClearHistory = () => {
    if (!history.length) return;
    persistHistory([]);
    setComparePair(null);
    notify('Cleared all saved history');
  };

  const handleExportPdf = () => {
    if (!analysis) return;
    exportBriefToPdf({
      analysis,
      checklist,
      replyText,
      currency: pricing?.currency || 'INR',
      hourlyRateInr: pricing?.hourlyRateInr || 1200,
      fxRate: fxInfo?.rate || 85.0,
      fxInfo,
      bufferPct: effectiveBuffer(pricing, analysis.clarity_score),
      scopeFilter,
      clientMode,
      requestedProgram,
    });
    notify('Exported PDF brief');
  };

  const saveChoice = (choice) => {
    setWelcomeChoice(choice);
    try {
      localStorage.setItem(STORAGE_CHOICE, JSON.stringify(choice));
    } catch {}
  };

  const handleNewUser = () => {
    saveChoice('new');
    tourSessionRef.current = true;
    pendingResultsTourRef.current = false;
    const resetPhases = { paste: false, results: false };
    setTourCompletedPhases(resetPhases);
    try {
      localStorage.setItem(STORAGE_TOUR_DONE, JSON.stringify(resetPhases));
    } catch {}
    setStage('paste');
    setTourPhase('paste');
    setTourOpen(true);
  };

  const handleFamiliarUser = () => {
    saveChoice('familiar');
    tourSessionRef.current = false;
    pendingResultsTourRef.current = false;
    setTourOpen(false);
    setStage('paste');
  };

  const handleResumeLast = () => {
    if (!history.length) return;
    tourSessionRef.current = false;
    pendingResultsTourRef.current = false;
    setTourOpen(false);
    handleLoadHistoryItem(history[0]);
  };

  const handleStartTour = (phase) => {
    setTourPhase(phase);
    setTourOpen(true);
  };

  const handleCloseTour = () => {
    setTourOpen(false);
    if (tourPhase === 'results') {
      tourSessionRef.current = false;
      pendingResultsTourRef.current = false;
    }
    const updated = { ...tourCompletedPhases, [tourPhase]: true };
    setTourCompletedPhases(updated);
    try {
      localStorage.setItem(STORAGE_TOUR_DONE, JSON.stringify(updated));
    } catch {}
  };

  const handleSkipAllTours = () => {
    setTourOpen(false);
    tourSessionRef.current = false;
    pendingResultsTourRef.current = false;
    const updated = { paste: true, results: true };
    setTourCompletedPhases(updated);
    try {
      localStorage.setItem(STORAGE_TOUR_DONE, JSON.stringify(updated));
    } catch {}
  };

  return (
    <div className="app-shell has-doodles" data-theme={theme}>
      <Doodles />

      {stage === 'welcome' ? (
        <div className="welcome-wrap">
          <Welcome
            choice={welcomeChoice}
            onNew={handleNewUser}
            onFamiliar={handleFamiliarUser}
            onResume={history.length > 0 ? handleResumeLast : null}
          />
        </div>
      ) : (
        <>
          <TopBar
            provider={provider}
            onProviderChange={setProvider}
            theme={theme}
            onThemeChange={setTheme}
            byokKeys={byokKeys}
            onByokChange={handleByokChange}
            health={health}
            canExport={Boolean(analysis)}
            onExportPdf={handleExportPdf}
            historyCount={history.length}
            onOpenHistory={() => openHistoryWithPair(null, null)}
            onGoWelcome={() => setStage('welcome')}
          />

          <main className="stage-shell">
            <div className="stage-nav">
              <button
                type="button"
                className="back-link"
                onClick={() =>
                  setStage(stage === 'results' ? 'paste' : 'welcome')
                }
              >
                <ArrowLeft size={15} />
                <span>
                  {stage === 'results' ? 'Back to Message' : 'Welcome'}
                </span>
              </button>

              <div className="stepper">
                <button
                  type="button"
                  className={`step-item ${stage === 'paste' ? 'active' : 'done'}`}
                  onClick={() => setStage('paste')}
                >
                  <span className="step-num">1</span>
                  <span>Paste</span>
                </button>
                <span className="step-line" />
                <button
                  type="button"
                  className={`step-item ${stage === 'results' ? 'active' : ''}`}
                  disabled={!analysis}
                  onClick={() => setStage('results')}
                >
                  <span className="step-num">2</span>
                  <span>Prepare</span>
                </button>
              </div>

              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={() =>
                  handleStartTour(stage === 'results' ? 'results' : 'paste')
                }
              >
                <Sparkles size={13} />
                <span>Tour</span>
              </button>
            </div>

            {stage === 'paste' ? (
              <div className="paste-stage">
                <div className="stage-intro">
                  <h1>Paste your client&apos;s message</h1>
                  <p>
                    Copy the full message from WhatsApp, email, or Slack.
                    BriefReady runs Attention Radar for sensitive data and scope
                    gaps — nothing is sent until you click Analyze Request.
                  </p>
                </div>

                <SourcePanel
                  rawText={rawText}
                  onChangeText={(txt) => {
                    setRawText(txt);
                    if (focusQuote) setFocusQuote('');
                  }}
                  analysis={analysis}
                  loading={loading}
                  onAnalyze={() => runAnalysis(rawText, { isRevision: false })}
                  viewMode={viewMode}
                  onViewModeChange={setViewMode}
                  activeQuote={focusQuote}
                  sensitiveCount={sensitiveCount}
                  onRedactSensitive={handleRedactSensitive}
                  onViewResults={analysis ? () => setStage('results') : null}
                  clientMode={clientMode}
                  onClientModeChange={setClientMode}
                  requestedProgram={requestedProgram}
                  onRequestedProgramChange={setRequestedProgram}
                  strictInputRef={strictInputRef}
                />
              </div>
            ) : (
              <AnalysisPanel
                analysis={analysis}
                onUpdateAnalysis={setAnalysis}
                checklist={checklist}
                onUpdateChecklist={setChecklist}
                scopeFilter={scopeFilter}
                onChangeScopeFilter={setScopeFilter}
                clientMode={clientMode}
                requestedProgram={requestedProgram}
                replyText={replyText}
                onChangeReply={setReplyText}
                pricing={pricing}
                onChangePricing={setPricing}
                fxInfo={fxInfo}
                onRefreshFx={handleRefreshFx}
                onFocusQuote={(q) => {
                  setFocusQuote(q);
                  setViewMode('highlight');
                  setStage('paste');
                }}
                history={history}
                onOpenHistory={() => openHistoryWithPair(null, null)}
                onSaveSnapshot={handleSaveSnapshot}
                sensitiveCount={sensitiveCount}
                onRedactSensitive={handleRedactSensitive}
                onAnalyzeRevision={handleAnalyzeRevision}
                rawText={rawText}
                loading={loading}
                activeTab={activeTab}
                onTabChange={setActiveTab}
                onNotify={notify}
              />
            )}
          </main>
        </>
      )}

      <HistoryModal
        open={historyModalOpen}
        onClose={() => setHistoryModalOpen(false)}
        history={history}
        comparePair={comparePair}
        onLoadHistoryItem={handleLoadHistoryItem}
        onDeleteHistoryItem={handleDeleteHistoryItem}
        onClearHistory={handleClearHistory}
      />

      <GuidedTour
        key={`tour-${tourPhase}-${tourOpen ? 'open' : 'closed'}`}
        open={tourOpen}
        phase={tourPhase}
        onClose={handleCloseTour}
        onSkipAll={handleSkipAllTours}
      />

      {toast && (
        <div className="toast" role="status" aria-live="polite">
          <span>{toast.message}</span>
          {toast.actionLabel && toast.onAction && (
            <button
              type="button"
              className="toast-action"
              onClick={toast.onAction}
            >
              {toast.actionLabel}
            </button>
          )}
        </div>
      )}
    </div>
  );
}