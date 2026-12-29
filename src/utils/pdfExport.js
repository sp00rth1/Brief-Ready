import { jsPDF } from 'jspdf';
import { convertFromInr, formatMoney } from './currencies';
import { getReadinessGate } from './readiness';

// jsPDF default Helvetica lacks ₹; replace with "Rs. " so currency never renders garbled
function pdfSafeText(str) {
  return String(str ?? '')
    .replace(/₹\s*/g, 'Rs. ')
    .replace(/[—–]/g, '-')
    .replace(/[“”]/g, '"')
    .replace(/[‘’]/g, "'")
    .replace(/\r\n/g, '\n')
    .trim();
}

// Puts inline numbered points like "1) ... 2) ... 3) ..." on separate lines
export function formatReplyForDisplay(str) {
  return pdfSafeText(str)
    .replace(/([^\n])\s+(\d+\))\s+/g, '$1\n$2 ')
    .replace(/([^\n])\s+(\d+\.)\s+(?=[A-Z])/g, '$1\n$2 ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

function stripLeadingBullet(str) {
  return pdfSafeText(str).replace(/^[-+•*]\s*/, '').trim();
}

function dedupeLeadingProgram(program, why) {
  const cleanProgram = pdfSafeText(program);
  const cleanWhy = pdfSafeText(why);
  if (!cleanProgram || !cleanWhy) return cleanWhy;
  const escaped = cleanProgram.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return cleanWhy.replace(new RegExp(`^${escaped}\\s*[-:]?\\s*`, 'i'), '').trim();
}

export function exportBriefToPdf({
  analysis,
  checklist = [],
  replyText = '',
  currency = 'INR',
  hourlyRateInr = 1200,
  fxRate = 85.0,
  fxInfo = null,
  bufferPct = 15,
  scopeFilter = 'full',
  clientMode = 'guided',
  requestedProgram = '',
}) {
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const pageW = doc.internal.pageSize.getWidth();
  const pageH = doc.internal.pageSize.getHeight();
  const margin = 40;
  const contentW = pageW - margin * 2;
  let y = 0;

  const palette = {
    navy: [15, 23, 42],
    indigo: [79, 70, 229],
    indigoSoft: [238, 242, 255],
    slateBg: [248, 250, 252],
    zebra: [241, 245, 249],
    border: [226, 232, 240],
    ink: [15, 23, 42],
    muted: [100, 116, 139],
    white: [255, 255, 255],
  };

  const score = Math.max(0, Math.min(100, Number(analysis?.clarity_score) || 0));
  const gate = getReadinessGate(analysis);
  const activeChecklist =
    scopeFilter === 'mvp'
      ? checklist.filter((c) => (c.scope_tier || 'mvp') === 'mvp')
      : checklist;

  const effectiveFx = fxInfo || { rate: fxRate };
  const rateInSelected = convertFromInr(hourlyRateInr, currency, effectiveFx);
  const totalHours = activeChecklist.reduce(
    (sum, item) => sum + (Number(item.estimated_hours) || 0),
    0
  );
  const baseTotal = totalHours * rateInSelected;
  const bufferedTotal = baseTotal * (1 + (Number(bufferPct) || 0) / 100);

  const ensureSpace = (needed = 30) => {
    if (y + needed > pageH - 48) {
      doc.addPage();
      y = 44;
    }
  };

  const drawSectionHeading = (title, subtitle = '') => {
    ensureSpace(36);
    doc.setFillColor(...palette.indigo);
    doc.rect(margin, y, 4, 15, 'F');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(12);
    doc.setTextColor(...palette.ink);
    doc.text(pdfSafeText(title), margin + 11, y + 12);

    if (subtitle) {
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(9);
      doc.setTextColor(...palette.muted);
      doc.text(pdfSafeText(subtitle), pageW - margin, y + 12, { align: 'right' });
    }
    y += 22;
  };

  // -------------------------------------------------------------------------
  // 1. Dark Hero Header Banner
  // -------------------------------------------------------------------------
  const titleText = pdfSafeText(analysis?.project_title || 'Project Scope Brief');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(19);
  const titleLines = doc.splitTextToSize(titleText, contentW - 125);
  const headerH = Math.max(92, 62 + titleLines.length * 22);

  doc.setFillColor(...palette.navy);
  doc.rect(0, 0, pageW, headerH, 'F');
  doc.setFillColor(...palette.indigo);
  doc.rect(0, headerH - 4, pageW, 4, 'F');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(165, 180, 252);
  doc.text('BRIEFREADY  |  PROJECT SCOPING & PRD BRIEF', margin, 26);

  const dateStr = new Date().toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(148, 163, 184);
  doc.text(`Generated ${dateStr}`, pageW - margin, 26, { align: 'right' });

  // Status Pill Badge (top-right)
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  const badgeW = doc.getTextWidth(gate.badge) + 20;
  doc.setFillColor(...gate.bg);
  doc.roundedRect(pageW - margin - badgeW, 38, badgeW, 20, 10, 10, 'F');
  doc.setTextColor(...gate.fg);
  doc.text(gate.badge, pageW - margin - badgeW / 2, 51, { align: 'center' });

  // Main Project Title
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(19);
  doc.setTextColor(...palette.white);
  doc.text(titleLines, margin, 52);

  y = headerH + 18;

  // -------------------------------------------------------------------------
  // 2. 3-Card KPI Strip
  // -------------------------------------------------------------------------
  const cardGap = 10;
  const cardW = (contentW - cardGap * 2) / 3;
  const cardH = 54;
  const modeLabel =
    clientMode === 'strict_stack'
      ? `Strict (${requestedProgram || 'Locked'})`
      : 'Guided (No Tech)';

  const kpis = [
    {
      label: 'CLARITY SCORE',
      value: `${score} / 100`,
      sub: gate.label,
      accent: score >= 85 ? [21, 128, 61] : score >= 60 ? [180, 83, 9] : [185, 28, 28],
    },
    {
      label: 'SCOPE & CLIENT MODE',
      value: `${scopeFilter.toUpperCase()}  |  ${currency}`,
      sub: modeLabel,
      accent: palette.ink,
    },
    {
      label: `ESTIMATE (+${bufferPct}% BUFFER)`,
      value: pdfSafeText(formatMoney(bufferedTotal, currency)),
      sub: `${totalHours} hrs  (Base ${pdfSafeText(formatMoney(baseTotal, currency))})`,
      accent: palette.indigo,
    },
  ];

  kpis.forEach((kpi, idx) => {
    const cx = margin + idx * (cardW + cardGap);
    doc.setFillColor(...palette.slateBg);
    doc.setDrawColor(...palette.border);
    doc.roundedRect(cx, y, cardW, cardH, 7, 7, 'FD');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.5);
    doc.setTextColor(...palette.muted);
    doc.text(kpi.label, cx + 10, y + 15);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(12.5);
    doc.setTextColor(...kpi.accent);
    const valLine = doc.splitTextToSize(pdfSafeText(kpi.value), cardW - 20)[0] || '';
    doc.text(valLine, cx + 10, y + 32);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(...palette.muted);
    const subTrunc = doc.splitTextToSize(pdfSafeText(kpi.sub), cardW - 20)[0] || '';
    doc.text(subTrunc, cx + 10, y + 45);
  });

  y += cardH + 18;

  // -------------------------------------------------------------------------
  // 3. Executive Summary Callout Box
  // -------------------------------------------------------------------------
  if (analysis?.summary) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(10);
    const sumLines = doc.splitTextToSize(pdfSafeText(analysis.summary), contentW - 28);
    const boxH = sumLines.length * 14 + 20;
    ensureSpace(boxH + 12);

    doc.setFillColor(...palette.indigoSoft);
    doc.roundedRect(margin, y, contentW, boxH, 6, 6, 'F');
    doc.setFillColor(...palette.indigo);
    doc.rect(margin, y, 4, boxH, 'F');

    doc.setTextColor(...palette.ink);
    doc.text(sumLines, margin + 14, y + 18, { lineHeightFactor: 1.4 });
    y += boxH + 18;
  }

  // -------------------------------------------------------------------------
  // 4. Deliverables & Estimate Table
  // -------------------------------------------------------------------------
  drawSectionHeading(
    'Deliverables & Effort Estimate',
    `Rate: ${pdfSafeText(formatMoney(rateInSelected, currency))}/hr`
  );

  // Table Header
  ensureSpace(26);
  doc.setFillColor(...palette.navy);
  doc.rect(margin, y, contentW, 22, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(...palette.white);
  doc.text('TIER', margin + 10, y + 14);
  doc.text('DELIVERABLE', margin + 56, y + 14);
  doc.text('HOURS', pageW - margin - 92, y + 14, { align: 'right' });
  doc.text('ESTIMATE', pageW - margin - 10, y + 14, { align: 'right' });
  y += 22;

  activeChecklist.forEach((item, idx) => {
    const tier = (item.scope_tier || 'mvp').toUpperCase();
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9.5);
    const itemLines = doc.splitTextToSize(pdfSafeText(item.text || ''), contentW - 210);
    const rowH = Math.max(24, itemLines.length * 13 + 12);
    ensureSpace(rowH + 4);

    if (idx % 2 === 1) {
      doc.setFillColor(...palette.zebra);
      doc.rect(margin, y, contentW, rowH, 'F');
    }
    doc.setDrawColor(...palette.border);
    doc.line(margin, y + rowH, pageW - margin, y + rowH);

    // Tier Pill
    const isMvp = tier === 'MVP';
    doc.setFillColor(...(isMvp ? [224, 231, 255] : [241, 245, 249]));
    doc.roundedRect(margin + 8, y + 5, 34, 14, 4, 4, 'F');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.5);
    doc.setTextColor(...(isMvp ? palette.indigo : palette.muted));
    doc.text(tier, margin + 25, y + 14.5, { align: 'center' });

    // Deliverable text
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9.5);
    doc.setTextColor(...palette.ink);
    doc.text(itemLines, margin + 56, y + 15, { lineHeightFactor: 1.35 });

    // Hours & Cost
    const hrs = Number(item.estimated_hours) || 0;
    const cost = pdfSafeText(formatMoney(hrs * rateInSelected, currency));
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(...palette.muted);
    doc.text(`${hrs} hrs`, pageW - margin - 92, y + 15, { align: 'right' });

    doc.setFont('helvetica', 'bold');
    doc.setTextColor(...palette.ink);
    doc.text(cost, pageW - margin - 10, y + 15, { align: 'right' });

    y += rowH;
  });

  // Totals Footer Bar (single-line right text)
  ensureSpace(34);
  doc.setFillColor(...palette.indigoSoft);
  doc.setDrawColor(...palette.indigo);
  doc.rect(margin, y, contentW, 26, 'FD');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(...palette.ink);
  doc.text(`Total Effort: ${totalHours} hrs`, margin + 10, y + 17);
  doc.setTextColor(...palette.indigo);
  doc.text(
    `Base: ${pdfSafeText(formatMoney(baseTotal, currency))}  |  Buffered (+${bufferPct}%): ${pdfSafeText(formatMoney(bufferedTotal, currency))}`,
    pageW - margin - 10,
    y + 17,
    { align: 'right' }
  );
  y += 42;

  // -------------------------------------------------------------------------
  // 5. PRD Scope (2-Column Cards) + Stack / Feasibility Note
  // -------------------------------------------------------------------------
  const inScope = analysis?.prd?.in_scope || [];
  const outScope = analysis?.prd?.out_of_scope || [];
  const stackRec = analysis?.stack_recommendation;
  const feasibility = analysis?.feasibility;

  if (inScope.length || outScope.length || stackRec?.recommended_program) {
    drawSectionHeading(
      'Product Requirements (PRD)',
      clientMode === 'strict_stack' ? 'Strict Stack Locked' : 'Guided Recommendation'
    );

    if (stackRec?.recommended_program) {
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(9);
      const programName = pdfSafeText(stackRec.recommended_program);
      const cleanWhy = dedupeLeadingProgram(programName, stackRec.why_it_fits || '');
      const noteText =
        clientMode === 'strict_stack'
          ? `Locked Program: ${programName} (${feasibility?.status || 'Feasible'}) - ${pdfSafeText(feasibility?.note || cleanWhy)}`
          : `Recommended Approach: ${programName}${cleanWhy ? ` - ${cleanWhy}` : ''}`;
      const noteLines = doc.splitTextToSize(noteText, contentW - 24);
      const noteH = noteLines.length * 13 + 16;
      ensureSpace(noteH + 10);

      doc.setFillColor(...palette.slateBg);
      doc.setDrawColor(...palette.border);
      doc.roundedRect(margin, y, contentW, noteH, 6, 6, 'FD');
      doc.setTextColor(...palette.ink);
      doc.text(noteLines, margin + 12, y + 16, { lineHeightFactor: 1.4 });
      y += noteH + 12;
    }

    if (inScope.length || outScope.length) {
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(9);
      const colW = (contentW - 12) / 2;
      const inLines = inScope.flatMap((s) =>
        doc.splitTextToSize(`+ ${stripLeadingBullet(s)}`, colW - 24)
      );
      const outLines = outScope.flatMap((s) =>
        doc.splitTextToSize(`- ${stripLeadingBullet(s)}`, colW - 24)
      );
      const colH = Math.max(inLines.length, outLines.length, 1) * 13 + 32;
      ensureSpace(colH + 14);

      // Left Card: In Scope
      doc.setFillColor(240, 253, 244);
      doc.setDrawColor(187, 247, 208);
      doc.roundedRect(margin, y, colW, colH, 7, 7, 'FD');
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(9);
      doc.setTextColor(21, 128, 61);
      doc.text('IN SCOPE', margin + 12, y + 16);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(9);
      doc.setTextColor(...palette.ink);
      doc.text(inLines.length ? inLines : ['None specified'], margin + 12, y + 30, {
        lineHeightFactor: 1.4,
      });

      // Right Card: Out of Scope
      const rx = margin + colW + 12;
      doc.setFillColor(255, 251, 235);
      doc.setDrawColor(253, 230, 138);
      doc.roundedRect(rx, y, colW, colH, 7, 7, 'FD');
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(9);
      doc.setTextColor(180, 83, 9);
      doc.text('OUT OF SCOPE / DEFERRED', rx + 12, y + 16);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(9);
      doc.setTextColor(...palette.ink);
      doc.text(outLines.length ? outLines : ['None specified'], rx + 12, y + 30, {
        lineHeightFactor: 1.4,
      });

      y += colH + 18;
    }
  }

  // -------------------------------------------------------------------------
  // 6. Client Reply Draft Card (each numbered point on a new line)
  // -------------------------------------------------------------------------
  if (replyText?.trim()) {
    drawSectionHeading('Client Reply Draft', 'Ready to send');
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9.5);
    const formattedReply = formatReplyForDisplay(replyText);
    const replyLines = doc.splitTextToSize(formattedReply, contentW - 28);

    let lineIdx = 0;
    while (lineIdx < replyLines.length) {
      const availH = pageH - 54 - y;
      const maxLinesHere = Math.max(3, Math.floor((availH - 22) / 14));
      const chunk = replyLines.slice(lineIdx, lineIdx + maxLinesHere);
      const boxH = chunk.length * 14 + 22;

      doc.setFillColor(...palette.slateBg);
      doc.setDrawColor(...palette.border);
      doc.roundedRect(margin, y, contentW, boxH, 7, 7, 'FD');

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(9.5);
      doc.setTextColor(...palette.ink);
      doc.text(chunk, margin + 14, y + 18, { lineHeightFactor: 1.4 });

      lineIdx += chunk.length;
      y += boxH + 12;
      if (lineIdx < replyLines.length) {
        doc.addPage();
        y = 44;
      }
    }
  }

  // -------------------------------------------------------------------------
  // 7. Client approval, filled in by hand or in a PDF app
  // -------------------------------------------------------------------------
  ensureSpace(132);
  y += 6;
  drawSectionHeading('Client Approval');
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(...palette.ink);
  const approval =
    gate.badge === 'READY'
      ? 'I agree to the scope and estimate above.'
      : 'I agree to the scope and estimate above. Open questions may change the price and timeline.';
  doc.text(approval, margin, y + 10);
  y += 26;
  ['Client name', 'Signature', 'Date'].forEach((label) => {
    y += 22;
    doc.text(`${label}:`, margin, y);
    doc.setDrawColor(...palette.muted);
    doc.line(margin + 75, y + 2, margin + 300, y + 2);
  });

  // -------------------------------------------------------------------------
  // 8. Page Footers (Page X of Y)
  // -------------------------------------------------------------------------
  const totalPages = doc.getNumberOfPages();
  for (let p = 1; p <= totalPages; p++) {
    doc.setPage(p);
    doc.setDrawColor(...palette.border);
    doc.line(margin, pageH - 34, pageW - margin, pageH - 34);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(...palette.muted);
    doc.text(`BriefReady  |  ${gate.label}`, margin, pageH - 21);
    doc.text(`Page ${p} of ${totalPages}`, pageW - margin, pageH - 21, {
      align: 'right',
    });
  }

  doc.save(
    `${(analysis?.project_title || 'briefready-scope')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')}-${gate.badge.toLowerCase()}.pdf`
  );
}