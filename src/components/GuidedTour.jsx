import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { X, ChevronLeft, ChevronRight, Sparkles } from 'lucide-react';

const TOUR_PHASES = {
  paste: [
    {
      selectors: ['[data-tour="source-panel"]'],
      scrollMode: 'start',
      preferDock: 'side',
      title: 'Raw Client Request & Attention Radar',
      what: 'Paste any messy WhatsApp, Slack, or email brief here — or pick a sample. Attention Radar previews vague wording and flags sensitive PII before you send anything.',
      how: 'Type or paste your client message, then use Redact if any sensitive numbers or emails appear.',
    },
    {
      selectors: [
        '[data-tour="client-mode-bar"] .segmented',
        '[data-tour="client-mode-bar"]',
      ],
      scrollMode: 'center',
      outlineOnly: true,
      preferDock: 'top-right',
      title: 'Guided (No Tech) vs. Strict Stack',
      what: 'Guided (No Tech) is for clients without a software background — it recommends the best-fit stack (with Option A vs. Option B) in plain English. Strict Stack locks the entire Project Plan, checklist, and questions strictly to one required program or stack with zero alternate swaps, plus a feasibility check.',
      how: 'Use Guided when the client only knows their business goal, or switch to Strict Stack and type their required program (e.g., C CLI, Flask, Excel) before analyzing.',
    },
    {
      selectors: [
        '[data-tour="provider-select"]',
        '[data-tour="provider-select"] select',
        '.topbar .select-wrap',
      ],
      scrollMode: 'top',
      preferDock: 'top',
      title: 'AI Mode & Scoping Style',
      what: 'Switches between Auto/Gemini, OpenAI (ChatGPT), Anthropic (Claude), or scoping styles (Fast & Concise, Strict PM, or Client-Friendly).',
      how: 'Choose your preferred option from this dropdown before clicking Analyze Request.',
    },
    {
      selectors: ['[data-tour="key-vault"]'],
      scrollMode: 'top',
      preferDock: 'top',
      title: 'Key Vault',
      what: 'Optional browser-only storage for personal OpenAI (ChatGPT) or Anthropic (Claude) API keys if you do not want to use the default server Gemini route.',
      how: 'Leave it blank to use the default Gemini setup, or click Key Vault to add your own key.',
    },
    {
      selectors: ['[data-tour="analyze-btn"]', '.btn-analyze'],
      scrollMode: 'center',
      title: 'Analyze Request (Part 1 Complete)',
      what: 'Sends your brief to the Flask backend to compute the clarity score, extract the 6 scope slots, generate the Project Plan, estimate pricing, and draft your client reply.',
      how: 'Click Analyze Request (or press Ctrl + Enter). Once the Prepare screen opens, the rest of the tour continues automatically.',
    },
  ],
  results: [
    {
      selectors: ['[data-tour="audit-toggle"]'],
      scrollMode: 'top',
      title: 'View Requirements Audit',
      what: 'Expands the full 6-slot breakdown grouped by Confirmed, Unclear, and Missing — with exact quotes from the client message.',
      how: 'Click View Requirements Audit anytime to inspect or click a quote to jump straight back to its highlight.',
    },
    {
      selectors: ['[data-tour="prd-tab"]'],
      scrollMode: 'center',
      title: 'Project Plan & Tech View Toggle',
      what: 'Generates an editable Project Plan with Option A/B stack recommendations (Guided mode) or feasibility warnings (Strict Stack mode), plus instant Plain English vs. Tech View switching.',
      how: 'Click Project Plan to review or edit in-scope, out-of-scope, and acceptance criteria before exporting.',
    },
    {
      selectors: ['[data-tour="history-btn"]'],
      scrollMode: 'top',
      preferDock: 'top',
      title: 'History & Revision Compare',
      what: 'Opens the floating History window at the top bar where you can restore past snapshots and compare Before vs. After clarity deltas.',
      how: 'Click History in the top bar whenever you want to review saved briefs or the comparison table.',
    },
    {
      selectors: ['[data-tour="result-tabs"]', '[data-tour="brief-card"]'],
      scrollMode: 'center',
      title: 'Draft Brief, Pricing & Questions',
      what: 'Shows your 0–100 scope clarity score, readiness badge, editable checklist with MVP Only / Full v1 scope toggle and INR/USD/EUR/GBP/CAD/AUD/AED live FX, and clarifying questions.',
      how: 'Switch across Draft Brief, Project Plan, Checklist & Pricing, and Questions to edit hours, toggle MVP vs. v2, change currency, or review blockers.',
    },
    {
      selectors: ['[data-tour="reply-card"]'],
      scrollMode: 'center',
      title: 'Client Reply Draft',
      what: 'Keeps your editable reply draft handy so you can send or copy it via Email, WhatsApp, or clipboard.',
      how: 'Edit the reply on the right, then click Email, WhatsApp, or Copy reply.',
    },
    {
      selectors: ['[data-tour="revision-bar"]', '[data-tour="save-btn"]'],
      scrollMode: 'center',
      title: 'Client Revision & Versions',
      what: 'Lets you paste the client’s follow-up answers to re-analyze, open the comparison table, or save a labeled snapshot.',
      how: 'Expand Client revision at the bottom for follow-ups, or click Save Version in the top right.',
    },
    {
      selectors: ['[data-tour="export-pdf"]'],
      scrollMode: 'top',
      preferDock: 'top',
      title: 'Export PDF',
      what: 'Downloads a formatted brief and Project Plan PDF labeled as Draft, Conditional, or Approved based on the clarity score, including your checklist, selected currency estimate, and reply draft.',
      how: 'Click Export PDF in the top bar whenever your quote is ready to share.',
    },
  ],
};

const CARD_W = 360;
const GAP = 18;
const EDGE = 2;
const SIDE_NUDGE = 40;

function rectsOverlap(a, b) {
  return !(
    a.right <= b.left ||
    a.left >= b.right ||
    a.bottom <= b.top ||
    a.top >= b.bottom
  );
}

function isElementVisible(el) {
  if (!el || !el.isConnected) return false;
  const style = window.getComputedStyle(el);
  if (
    style.display === 'none' ||
    style.visibility === 'hidden' ||
    Number(style.opacity) === 0
  ) {
    return false;
  }
  const r = el.getBoundingClientRect();
  return r.width > 0 && r.height > 0;
}

function findMatchingElement(selectors) {
  for (const sel of selectors || []) {
    const matches = document.querySelectorAll(sel);
    for (const el of matches) {
      if (isElementVisible(el)) return el;
    }
  }
  return null;
}

function computeCardStyle(rect, cardSize, vw, vh, preferDock) {
  const safeVw = Number.isFinite(vw) && vw > 0 ? vw : 1280;
  const safeVh = Number.isFinite(vh) && vh > 0 ? vh : 800;
  const gutter = EDGE + 14;
  const w = Math.min(CARD_W, Math.max(240, safeVw - gutter - EDGE));
  const h =
    cardSize && Number.isFinite(cardSize.height) && cardSize.height > 0
      ? cardSize.height
      : 235;

  const clampLeft = (x) => {
    const val = Number.isFinite(x) ? x : (safeVw - w) / 2;
    return Math.min(Math.max(EDGE, val), Math.max(EDGE, safeVw - w - gutter));
  };
  const clampTop = (y) => {
    const val = Number.isFinite(y) ? y : EDGE + 68;
    return Math.min(Math.max(EDGE, val), Math.max(EDGE, safeVh - h - EDGE));
  };

  if (preferDock === 'top-right') {
    const topDock =
      rect && Number.isFinite(rect.bottom)
        ? Math.max(EDGE + 14, rect.bottom + GAP)
        : EDGE + 18;
    return {
      top: clampTop(topDock),
      left: clampLeft(safeVw - w - gutter),
      width: w,
    };
  }

  if (
    !rect ||
    !Number.isFinite(rect.top) ||
    !Number.isFinite(rect.left) ||
    !Number.isFinite(rect.width) ||
    !Number.isFinite(rect.height)
  ) {
    return {
      top: clampTop(preferDock === 'top' ? EDGE + 68 : (safeVh - h) / 2),
      left: clampLeft((safeVw - w) / 2),
      width: w,
    };
  }

  const rectRight = rect.left + rect.width;
  const rectBottom = rect.top + rect.height;

  const rightSpace = safeVw - rectRight - GAP - gutter;
  const leftSpace = rect.left - GAP - gutter;

  if (preferDock === 'side' && Math.max(rightSpace, leftSpace) >= 150) {
    const useRight = rightSpace >= leftSpace;
    const availW = Math.max(200, useRight ? rightSpace : leftSpace);
    const sideW = Math.min(340, availW, safeVw - gutter - EDGE);
    const rightEdgeLimit = safeVw - sideW - (EDGE + 14);
    const left = useRight
      ? Math.min(rightEdgeLimit, rectRight + GAP + SIDE_NUDGE)
      : Math.max(EDGE, rect.left - GAP - sideW);
    const top = clampTop(rect.top);
    const maxHeight = Math.max(240, safeVh - top - EDGE);

    return {
      top,
      left,
      width: sideW,
      maxWidth: sideW,
      minHeight: Math.min(440, maxHeight),
      padding: sideW < 250 ? 12 : 16,
      boxSizing: 'border-box',
      display: 'flex',
      flexDirection: 'column',
      justifyContent: 'space-between',
      overflow: 'visible',
    };
  }

  if (preferDock === 'top') {
    const belowTopbar = rectBottom + GAP;
    return {
      top: clampTop(belowTopbar),
      left: clampLeft(rect.left + rect.width / 2 - w / 2),
      width: w,
    };
  }

  const spot = {
    left: rect.left - 8,
    top: rect.top - 8,
    right: rectRight + 8,
    bottom: rectBottom + 8,
  };

  const candidates = [
    {
      left: clampLeft(spot.left + (rect.width - w) / 2),
      top: clampTop(spot.bottom + GAP),
      space: safeVh - spot.bottom,
    },
    {
      left: clampLeft(spot.left + (rect.width - w) / 2),
      top: clampTop(spot.top - h - GAP),
      space: spot.top,
    },
    {
      left: clampLeft(spot.right + GAP),
      top: clampTop(spot.top),
      space: safeVw - spot.right,
    },
    {
      left: clampLeft(spot.left - w - GAP),
      top: clampTop(spot.top),
      space: spot.left,
    },
  ];

  const fit = candidates
    .map((c) => ({
      ...c,
      box: { left: c.left, top: c.top, right: c.left + w, bottom: c.top + h },
    }))
    .filter((c) => !rectsOverlap(c.box, spot))
    .sort((a, b) => b.space - a.space);

  if (fit.length > 0) {
    return { top: fit[0].top, left: fit[0].left, width: w };
  }

  const dockTop =
    spot.bottom > safeVh * 0.55 ? EDGE : Math.max(EDGE, safeVh - h - EDGE);
  return { top: dockTop, left: clampLeft(safeVw - w - gutter), width: w };
}

export default function GuidedTour({
  open,
  phase = 'paste',
  onClose,
  onSkipAll,
}) {
  const cardRef = useRef(null);
  const steps = TOUR_PHASES[phase] || TOUR_PHASES.paste;
  const [stepIndex, setStepIndex] = useState(0);
  const [rect, setRect] = useState(null);
  const [cardSize, setCardSize] = useState({ width: CARD_W, height: 235 });
  const [viewport, setViewport] = useState(() => ({
    vw: typeof window !== 'undefined' ? window.innerWidth : 1280,
    vh: typeof window !== 'undefined' ? window.innerHeight : 800,
  }));

  useEffect(() => {
    if (open) setStepIndex(0);
  }, [open, phase]);

  const current = steps[stepIndex] || steps[0];

  useEffect(() => {
    if (!open || !current.outlineOnly) return;
    const el = findMatchingElement(current.selectors);
    if (!el) return;

    const glowTarget = el.closest('.segmented') || el;
    glowTarget.classList.add('tour-btn-glow');
    return () => glowTarget.classList.remove('tour-btn-glow');
  }, [open, phase, stepIndex, current]);

  useLayoutEffect(() => {
    if (!open) return;

    let cancelled = false;
    let rafId = 0;
    let tries = 0;
    let retryTimer = 0;

    const readRect = () => {
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      setViewport((prev) =>
        prev.vw === vw && prev.vh === vh ? prev : { vw, vh }
      );

      const el = findMatchingElement(current.selectors);
      if (!el) return null;
      const targetEl = current.outlineOnly ? el.closest('.segmented') || el : el;
      const r = targetEl.getBoundingClientRect();
      if (r.width === 0 && r.height === 0) return null;

      const pad = 6;
      const top = Math.max(2, r.top - pad);
      const left = Math.max(2, r.left - pad);
      const right = Math.min(vw - 2, r.right + pad);
      const bottom = Math.min(vh - 2, r.bottom + pad);

      return {
        el: targetEl,
        rect: {
          top,
          left,
          width: Math.max(0, right - left),
          height: Math.max(0, bottom - top),
        },
      };
    };

    const scrollToTarget = () => {
      if (cancelled) return;
      const elAtStart = findMatchingElement(current.selectors);
      if (!elAtStart) {
        if (tries < 12) {
          tries += 1;
          retryTimer = window.setTimeout(scrollToTarget, 80);
        }
        return;
      }

      if (current.scrollMode === 'top') {
        window.scrollTo({ top: 0, behavior: 'auto' });
      } else if (current.scrollMode === 'start') {
        const topBarOffset = 84;
        const targetY = Math.max(
          0,
          window.scrollY + elAtStart.getBoundingClientRect().top - topBarOffset
        );
        window.scrollTo({ top: targetY, behavior: 'auto' });
      } else {
        elAtStart.scrollIntoView({
          behavior: 'auto',
          block: 'center',
          inline: 'nearest',
        });
      }
    };

    scrollToTarget();

    const syncLoop = () => {
      if (cancelled) return;
      const found = readRect();
      setRect((prev) => {
        const next = found ? found.rect : null;
        if (
          prev === next ||
          (prev &&
            next &&
            prev.top === next.top &&
            prev.left === next.left &&
            prev.width === next.width &&
            prev.height === next.height)
        ) {
          return prev;
        }
        return next;
      });
      rafId = requestAnimationFrame(syncLoop);
    };

    syncLoop();

    return () => {
      cancelled = true;
      cancelAnimationFrame(rafId);
      window.clearTimeout(retryTimer);
    };
  }, [open, phase, stepIndex, current]);

  useLayoutEffect(() => {
    if (!open || !cardRef.current) return;
    const r = cardRef.current.getBoundingClientRect();
    if (r.height && Math.abs(r.height - cardSize.height) > 4) {
      setCardSize({ width: r.width, height: r.height });
    }
  }, [open, phase, stepIndex, cardSize.height]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e) => {
      if (e.key === 'Escape') (onSkipAll || onClose)();
      if (e.key === 'ArrowRight')
        setStepIndex((i) => Math.min(steps.length - 1, i + 1));
      if (e.key === 'ArrowLeft') setStepIndex((i) => Math.max(0, i - 1));
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, steps.length, onClose, onSkipAll]);

  if (!open) return null;

  const isLast = stepIndex === steps.length - 1;
  const tooltipStyle = computeCardStyle(
    rect,
    cardSize,
    viewport.vw,
    viewport.vh,
    current.preferDock
  );

  const phaseLabel = phase === 'paste' ? 'Part 1/2' : 'Part 2/2';
  const finishLabel = phase === 'paste' ? 'Got it' : 'Finish';
  const isSideDocked =
    current.preferDock === 'side' &&
    tooltipStyle &&
    tooltipStyle.display === 'flex';

  return (
    <div
      className={`tour-layer ${current.outlineOnly ? 'tour-layer--glow-buttons' : ''}`}
      role="dialog"
      aria-modal="true"
      aria-label="Interactive tutorial"
    >
      <svg
        className="tour-mask-overlay"
        width={viewport.vw}
        height={viewport.vh}
        viewBox={`0 0 ${viewport.vw} ${viewport.vh}`}
        aria-hidden="true"
        style={{
          position: 'fixed',
          inset: 0,
          width: '100vw',
          height: '100vh',
          pointerEvents: 'none',
          zIndex: 200,
        }}
      >
        <defs>
          <mask id={`briefready-tour-mask-${phase}-${stepIndex}`}>
            <rect x="0" y="0" width={viewport.vw} height={viewport.vh} fill="#fff" />
            {rect && (
              <rect
                x={rect.left}
                y={rect.top}
                width={rect.width}
                height={rect.height}
                rx="11"
                ry="11"
                fill="#000"
              />
            )}
          </mask>
        </defs>
        <rect
          x="0"
          y="0"
          width={viewport.vw}
          height={viewport.vh}
          fill="rgba(2, 6, 23, 0.78)"
          mask={`url(#briefready-tour-mask-${phase}-${stepIndex})`}
        />
        {rect && !current.outlineOnly && (
          <rect
            x={rect.left}
            y={rect.top}
            width={rect.width}
            height={rect.height}
            rx="11"
            ry="11"
            fill="none"
            stroke="var(--accent-2)"
            strokeWidth="2"
          />
        )}
      </svg>

      <div ref={cardRef} className="tour-card" style={tooltipStyle}>
        <div style={{ minWidth: 0 }}>
          <div className="tour-head" style={{ minWidth: 0 }}>
            <span className="tour-step">
              <Sparkles size={13} />
              {phaseLabel} &middot; Step {stepIndex + 1} of {steps.length}
            </span>
            <button
              type="button"
              className="icon-btn"
              style={{ flexShrink: 0 }}
              onClick={onSkipAll || onClose}
              aria-label="Skip tutorial"
            >
              <X size={16} />
            </button>
          </div>

          <h3 className="tour-title">{current.title}</h3>
          <p className="tour-copy">
            <strong>What it does:</strong> {current.what}
          </p>
          <p className="tour-copy">
            <strong>How to use:</strong> {current.how}
          </p>
        </div>

        <div
          className="tour-footer"
          style={{ flexWrap: 'wrap', gap: 8, minWidth: 0 }}
        >
          <button
            type="button"
            className="btn btn-ghost"
            style={{ flex: '0 0 auto' }}
            onClick={onSkipAll || onClose}
          >
            Skip Tutorial
          </button>
          <div
            className="tour-nav"
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              gap: 8,
              flex: isSideDocked ? '1 1 100%' : '0 0 auto',
              justifyContent: 'flex-end',
            }}
          >
            <button
              type="button"
              className="btn btn-ghost"
              style={{ flex: '1 1 auto', justifyContent: 'center' }}
              disabled={stepIndex === 0}
              onClick={() => setStepIndex((i) => Math.max(0, i - 1))}
            >
              <ChevronLeft size={14} />
              <span>Back</span>
            </button>
            <button
              type="button"
              className="btn btn-primary"
              style={{ flex: '1 1 auto', justifyContent: 'center' }}
              onClick={() => (isLast ? onClose() : setStepIndex((i) => i + 1))}
            >
              <span>{isLast ? finishLabel : 'Next'}</span>
              {!isLast && <ChevronRight size={14} />}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}