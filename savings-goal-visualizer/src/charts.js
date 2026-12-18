(function (global) {
  'use strict';

  const { formatCurrency } = global.SGVFinance;

  function renderProgressRing(container, pct, color = '#10b981') {
    const clamped = Math.max(0, Math.min(100, pct));
    const size = 96;
    const stroke = 9;
    const r = (size - stroke) / 2;
    const circ = 2 * Math.PI * r;
    const offset = circ - (clamped / 100) * circ;

    container.innerHTML = `
      <svg width="${size}" height="${size}" viewBox="0 0 ${size} ${size}" aria-label="${clamped.toFixed(1)}% complete">
        <circle cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" stroke="rgba(148,163,184,0.18)" stroke-width="${stroke}" />
        <circle cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" stroke="${color}" stroke-width="${stroke}"
          stroke-linecap="round" stroke-dasharray="${circ}" stroke-dashoffset="${offset}"
          transform="rotate(-90 ${size / 2} ${size / 2})" style="transition: stroke-dashoffset 0.4s ease;" />
        <text x="50%" y="50%" dominant-baseline="central" text-anchor="middle"
          fill="currentColor" font-size="16" font-weight="700">${Math.round(clamped)}%</text>
      </svg>
    `;
  }

  function renderAllocationChart(container, goals, currency) {
    const total = goals.reduce((sum, g) => sum + Math.max(0, g.currentAmount), 0);
    if (total <= 0 || goals.length === 0) {
      container.innerHTML = `<p class="muted-text">Add savings to any goal to see portfolio allocation.</p>`;
      return;
    }

    const size = 128;
    const stroke = 20;
    const r = (size - stroke) / 2;
    const circ = 2 * Math.PI * r;
    let cumulative = 0;

    const segments = goals
      .filter((g) => g.currentAmount > 0)
      .map((g) => {
        const share = g.currentAmount / total;
        const dash = share * circ;
        const offset = -cumulative * circ;
        cumulative += share;
        return { goal: g, share, dash, offset };
      });

    const circlesSvg = segments.map((s) => `
      <circle cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none"
        stroke="${s.goal.color || '#6366f1'}" stroke-width="${stroke}"
        stroke-dasharray="${s.dash} ${circ}" stroke-dashoffset="${s.offset}"
        transform="rotate(-90 ${size / 2} ${size / 2})" />
    `).join('');

    const legendHtml = segments.map((s) => `
      <div class="alloc-row">
        <span class="alloc-label">
          <span class="alloc-swatch" style="background:${s.goal.color || '#6366f1'}"></span>
          <span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${escapeHtml(s.goal.name)}</span>
        </span>
        <strong>${(s.share * 100).toFixed(0)}%</strong>
      </div>
    `).join('');

    container.innerHTML = `
      <svg width="${size}" height="${size}" viewBox="0 0 ${size} ${size}" style="flex-shrink:0;">
        <circle cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" stroke="rgba(148,163,184,0.12)" stroke-width="${stroke}" />
        ${circlesSvg}
        <text x="50%" y="46%" text-anchor="middle" fill="var(--text-muted)" font-size="10">Total</text>
        <text x="50%" y="60%" text-anchor="middle" fill="currentColor" font-size="12" font-weight="700">${formatCurrency(total, currency, true)}</text>
      </svg>
      <div class="alloc-legend">${legendHtml}</div>
    `;
  }

  function renderGrowthChart(container, { points, target, currency, completionMonth }) {
    if (!points || points.length === 0) {
      container.innerHTML = '<p class="muted-text">No projection data available.</p>';
      return;
    }

    const width = 760;
    const height = 270;
    const pad = { top: 18, right: 20, bottom: 32, left: 66 };
    const plotW = width - pad.left - pad.right;
    const plotH = height - pad.top - pad.bottom;

    const maxVal = Math.max(
      target * 1.08,
      ...points.map((p) => p.balance),
      100
    );
    const maxMonth = Math.max(1, points[points.length - 1].month);

    const xOf = (m) => pad.left + (m / maxMonth) * plotW;
    const yOf = (v) => pad.top + plotH - (v / maxVal) * plotH;

    // Y-axis ticks (4 steps)
    const yTicks = [0, 0.25, 0.5, 0.75, 1].map((t) => {
      const val = maxVal * t;
      const y = yOf(val);
      return `
        <line x1="${pad.left}" y1="${y}" x2="${width - pad.right}" y2="${y}" stroke="rgba(148,163,184,0.14)" stroke-dasharray="3 3" />
        <text x="${pad.left - 8}" y="${y + 4}" text-anchor="end" fill="var(--text-muted)" font-size="11">${formatCurrency(val, currency, true)}</text>
      `;
    }).join('');

    // X-axis ticks (up to 6 evenly spaced)
    const xCount = Math.min(6, points.length);
    const xTicks = [];
    for (let i = 0; i < xCount; i++) {
      const idx = Math.round((i / Math.max(1, xCount - 1)) * (points.length - 1));
      const pt = points[idx];
      const x = xOf(pt.month);
      xTicks.push(`<text x="${x}" y="${height - 8}" text-anchor="middle" fill="var(--text-muted)" font-size="11">${pt.label}</text>`);
    }

    const totalLine = points.map((p, i) => `${i === 0 ? 'M' : 'L'} ${xOf(p.month).toFixed(1)} ${yOf(p.balance).toFixed(1)}`).join(' ');
    const principalLine = points.map((p, i) => `${i === 0 ? 'M' : 'L'} ${xOf(p.month).toFixed(1)} ${yOf(p.principal).toFixed(1)}`).join(' ');

    const totalArea = `${totalLine} L ${xOf(maxMonth).toFixed(1)} ${yOf(0).toFixed(1)} L ${xOf(0).toFixed(1)} ${yOf(0).toFixed(1)} Z`;
    const targetY = yOf(target);

    let hitMarker = '';
    if (completionMonth !== null && completionMonth < points.length) {
      const hp = points[completionMonth];
      hitMarker = `
        <circle cx="${xOf(hp.month)}" cy="${yOf(hp.balance)}" r="5.5" fill="var(--emerald)" stroke="#fff" stroke-width="2" />
      `;
    }

    container.innerHTML = `
      <svg viewBox="0 0 ${width} ${height}" style="width:100%;height:auto;display:block;overflow:visible;">
        <defs>
          <linearGradient id="sgvBalanceGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#10b981" stop-opacity="0.32" />
            <stop offset="100%" stop-color="#10b981" stop-opacity="0.02" />
          </linearGradient>
        </defs>
        ${yTicks}
        ${xTicks.join('')}
        <path d="${totalArea}" fill="url(#sgvBalanceGrad)" />
        <line x1="${pad.left}" y1="${targetY}" x2="${width - pad.right}" y2="${targetY}" stroke="#f59e0b" stroke-width="1.75" stroke-dasharray="6 4" />
        <path d="${principalLine}" fill="none" stroke="#6366f1" stroke-width="2.2" />
        <path d="${totalLine}" fill="none" stroke="#10b981" stroke-width="2.8" />
        ${hitMarker}
        <line id="sgvCrosshair" x1="0" y1="${pad.top}" x2="0" y2="${pad.top + plotH}" stroke="var(--text-muted)" stroke-width="1" stroke-dasharray="3 3" style="display:none;" />
        <circle id="sgvHoverDot" cx="0" cy="0" r="4.5" fill="#10b981" stroke="#fff" stroke-width="2" style="display:none;" />
        <rect id="sgvHoverZone" x="${pad.left}" y="${pad.top}" width="${plotW}" height="${plotH}" fill="transparent" style="cursor:crosshair;" />
      </svg>
      <div id="sgvTooltip" class="chart-tooltip hidden"></div>
    `;

    const svg = container.querySelector('svg');
    const zone = container.querySelector('#sgvHoverZone');
    const crosshair = container.querySelector('#sgvCrosshair');
    const hoverDot = container.querySelector('#sgvHoverDot');
    const tooltip = container.querySelector('#sgvTooltip');

    zone.addEventListener('mousemove', (e) => {
      const rect = svg.getBoundingClientRect();
      const relX = ((e.clientX - rect.left) / rect.width) * width;
      const ratio = Math.max(0, Math.min(1, (relX - pad.left) / plotW));
      const idx = Math.min(points.length - 1, Math.round(ratio * (points.length - 1)));
      const pt = points[idx];
      const cx = xOf(pt.month);
      const cy = yOf(pt.balance);

      crosshair.setAttribute('x1', cx);
      crosshair.setAttribute('x2', cx);
      crosshair.style.display = 'block';
      hoverDot.setAttribute('cx', cx);
      hoverDot.setAttribute('cy', cy);
      hoverDot.style.display = 'block';

      tooltip.innerHTML = `
        <div style="font-weight:700;margin-bottom:3px;">${pt.label} (Month ${pt.month})</div>
        <div style="color:var(--emerald);">Balance: <strong>${formatCurrency(pt.balance, currency)}</strong></div>
        <div style="color:var(--primary);">Contributed: <strong>${formatCurrency(pt.principal, currency)}</strong></div>
        <div style="color:var(--text-muted);">Interest: <strong>${formatCurrency(pt.interest, currency)}</strong></div>
      `;
      tooltip.classList.remove('hidden');

      const tipX = e.clientX - container.getBoundingClientRect().left + 12;
      const tipY = Math.max(8, e.clientY - container.getBoundingClientRect().top - 68);
      const flipLeft = tipX + 190 > container.clientWidth;
      tooltip.style.left = flipLeft ? `${Math.max(8, tipX - 200)}px` : `${tipX}px`;
      tooltip.style.top = `${tipY}px`;
    });

    zone.addEventListener('mouseleave', () => {
      crosshair.style.display = 'none';
      hoverDot.style.display = 'none';
      tooltip.classList.add('hidden');
    });
  }

  function escapeHtml(str) {
    return String(str).replace(/[&<>"']/g, (c) => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    }[c]));
  }

  global.SGVCharts = {
    renderProgressRing,
    renderAllocationChart,
    renderGrowthChart,
    escapeHtml
  };
})(window);
