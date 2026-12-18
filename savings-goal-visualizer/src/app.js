(function () {
  'use strict';

  const { formatCurrency, projectGoal, solveRequiredMonthly } = window.SGVFinance;
  const { getInitialState, getDefaultGoals, saveState, exportJson, exportCsv } = window.SGVStorage;
  const { renderProgressRing, renderAllocationChart, renderGrowthChart, escapeHtml } = window.SGVCharts;

  let state = getInitialState();
  let simState = { monthly: 0, apy: 0, lump: 0 };
  let inflationEnabled = false;
  let toastTimer = null;

  const PRIORITY_WEIGHT = { High: 1, Medium: 2, Low: 3 };

  // DOM Elements
  const el = {
    currencySelect: document.getElementById('currencySelect'),
    themeToggleBtn: document.getElementById('themeToggleBtn'),
    themeIcon: document.getElementById('themeIcon'),
    dataMenuBtn: document.getElementById('dataMenuBtn'),
    dataMenu: document.getElementById('dataMenu'),
    exportJsonBtn: document.getElementById('exportJsonBtn'),
    importJsonInput: document.getElementById('importJsonInput'),
    exportCsvBtn: document.getElementById('exportCsvBtn'),
    resetDemoBtn: document.getElementById('resetDemoBtn'),
    newGoalBtn: document.getElementById('newGoalBtn'),
    emptyNewGoalBtn: document.getElementById('emptyNewGoalBtn'),

    kpiTotalSaved: document.getElementById('kpiTotalSaved'),
    kpiOverallPct: document.getElementById('kpiOverallPct'),
    kpiTotalTarget: document.getElementById('kpiTotalTarget'),
    kpiRemaining: document.getElementById('kpiRemaining'),
    kpiMonthlyTotal: document.getElementById('kpiMonthlyTotal'),
    kpiActiveCount: document.getElementById('kpiActiveCount'),
    kpiCompletedCount: document.getElementById('kpiCompletedCount'),
    kpiNextMilestone: document.getElementById('kpiNextMilestone'),

    searchInput: document.getElementById('searchInput'),
    filterStatus: document.getElementById('filterStatus'),
    sortBy: document.getElementById('sortBy'),
    goalsList: document.getElementById('goalsList'),
    allocationChartWrap: document.getElementById('allocationChartWrap'),

    emptyDetailState: document.getElementById('emptyDetailState'),
    detailContent: document.getElementById('detailContent'),
    detailIcon: document.getElementById('detailIcon'),
    detailName: document.getElementById('detailName'),
    detailCategory: document.getElementById('detailCategory'),
    detailPriority: document.getElementById('detailPriority'),
    detailSubtitle: document.getElementById('detailSubtitle'),
    quickDepositBtn: document.getElementById('quickDepositBtn'),
    quickWithdrawBtn: document.getElementById('quickWithdrawBtn'),
    editGoalBtn: document.getElementById('editGoalBtn'),
    deleteGoalBtn: document.getElementById('deleteGoalBtn'),

    detailRingWrap: document.getElementById('detailRingWrap'),
    detailSaved: document.getElementById('detailSaved'),
    detailTarget: document.getElementById('detailTarget'),
    detailRemaining: document.getElementById('detailRemaining'),
    detailEta: document.getElementById('detailEta'),

    inflationToggle: document.getElementById('inflationToggle'),
    chartSummaryText: document.getElementById('chartSummaryText'),
    growthChartWrap: document.getElementById('growthChartWrap'),

    simMonthlyRange: document.getElementById('simMonthlyRange'),
    simApyRange: document.getElementById('simApyRange'),
    simLumpRange: document.getElementById('simLumpRange'),
    simMonthlyVal: document.getElementById('simMonthlyVal'),
    simApyVal: document.getElementById('simApyVal'),
    simLumpVal: document.getElementById('simLumpVal'),
    simComparison: document.getElementById('simComparison'),
    applySimBtn: document.getElementById('applySimBtn'),

    historyCount: document.getElementById('historyCount'),
    historyList: document.getElementById('historyList'),

    goalModal: document.getElementById('goalModal'),
    goalModalTitle: document.getElementById('goalModalTitle'),
    closeGoalModalBtn: document.getElementById('closeGoalModalBtn'),
    cancelGoalModalBtn: document.getElementById('cancelGoalModalBtn'),
    goalForm: document.getElementById('goalForm'),
    goalIdInput: document.getElementById('goalIdInput'),
    goalNameInput: document.getElementById('goalNameInput'),
    goalIconInput: document.getElementById('goalIconInput'),
    goalCategoryInput: document.getElementById('goalCategoryInput'),
    goalPriorityInput: document.getElementById('goalPriorityInput'),
    goalColorInput: document.getElementById('goalColorInput'),
    goalTargetInput: document.getElementById('goalTargetInput'),
    goalCurrentInput: document.getElementById('goalCurrentInput'),
    goalMonthlyInput: document.getElementById('goalMonthlyInput'),
    goalApyInput: document.getElementById('goalApyInput'),
    goalDateInput: document.getElementById('goalDateInput'),
    calcRequiredMonthlyBtn: document.getElementById('calcRequiredMonthlyBtn'),
    dateHelperHint: document.getElementById('dateHelperHint'),

    txModal: document.getElementById('txModal'),
    txModalTitle: document.getElementById('txModalTitle'),
    closeTxModalBtn: document.getElementById('closeTxModalBtn'),
    cancelTxModalBtn: document.getElementById('cancelTxModalBtn'),
    txForm: document.getElementById('txForm'),
    txTypeInput: document.getElementById('txTypeInput'),
    txAmountInput: document.getElementById('txAmountInput'),
    txDateInput: document.getElementById('txDateInput'),
    txNoteInput: document.getElementById('txNoteInput'),
    txSubmitBtn: document.getElementById('txSubmitBtn'),

    toast: document.getElementById('toast')
  };

  function showToast(msg) {
    el.toast.textContent = msg;
    el.toast.classList.remove('hidden');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.toast.classList.add('hidden'), 3200);
  }

  function applyTheme() {
    document.documentElement.setAttribute('data-theme', state.theme);
    el.themeIcon.textContent = state.theme === 'dark' ? '☀️' : '🌙';
  }

  function getSelectedGoal() {
    return state.goals.find((g) => g.id === state.selectedGoalId) || null;
  }

  function syncSimToGoal(goal) {
    if (!goal) return;
    simState = {
      monthly: goal.monthlyContribution || 0,
      apy: goal.apy || 0,
      lump: 0
    };
    const maxMonthly = Math.max(5000, Math.ceil((goal.monthlyContribution || 500) * 3 / 100) * 100);
    el.simMonthlyRange.max = String(maxMonthly);
    el.simMonthlyRange.value = String(simState.monthly);
    el.simApyRange.value = String(simState.apy);
    el.simLumpRange.value = '0';
  }

  function renderKpis() {
    const c = state.currency;
    const totalSaved = state.goals.reduce((s, g) => s + g.currentAmount, 0);
    const totalTarget = state.goals.reduce((s, g) => s + g.targetAmount, 0);
    const monthlyTotal = state.goals.reduce((s, g) => s + (g.currentAmount < g.targetAmount ? g.monthlyContribution : 0), 0);
    const completed = state.goals.filter((g) => g.currentAmount >= g.targetAmount).length;
    const active = state.goals.length - completed;
    const overallPct = totalTarget > 0 ? (totalSaved / totalTarget) * 100 : 0;

    el.kpiTotalSaved.textContent = formatCurrency(totalSaved, c);
    el.kpiOverallPct.textContent = `${overallPct.toFixed(1)}% of total targets`;
    el.kpiTotalTarget.textContent = formatCurrency(totalTarget, c);
    el.kpiRemaining.textContent = `${formatCurrency(Math.max(0, totalTarget - totalSaved), c)} remaining`;
    el.kpiMonthlyTotal.textContent = `${formatCurrency(monthlyTotal, c)}/mo`;
    el.kpiActiveCount.textContent = `${active} active goal${active === 1 ? '' : 's'}`;
    el.kpiCompletedCount.textContent = `${completed} / ${state.goals.length}`;
    el.kpiNextMilestone.textContent = completed === state.goals.length && state.goals.length > 0
      ? 'All goals reached!'
      : 'Keep building momentum';
  }

  function getFilteredSortedGoals() {
    const q = el.searchInput.value.trim().toLowerCase();
    const filter = el.filterStatus.value;
    const sort = el.sortBy.value;

    const list = state.goals.filter((g) => {
      const matchesQuery = !q || g.name.toLowerCase().includes(q) || g.category.toLowerCase().includes(q);
      const isDone = g.currentAmount >= g.targetAmount;
      const matchesStatus = filter === 'all' || (filter === 'completed' ? isDone : !isDone);
      return matchesQuery && matchesStatus;
    });

    list.sort((a, b) => {
      if (sort === 'priority') {
        return (PRIORITY_WEIGHT[a.priority] || 9) - (PRIORITY_WEIGHT[b.priority] || 9);
      }
      if (sort === 'progress') {
        const pa = a.targetAmount > 0 ? a.currentAmount / a.targetAmount : 0;
        const pb = b.targetAmount > 0 ? b.currentAmount / b.targetAmount : 0;
        return pb - pa;
      }
      if (sort === 'targetDate') {
        return (a.targetDate || '9999-12-31').localeCompare(b.targetDate || '9999-12-31');
      }
      if (sort === 'remaining') {
        return Math.max(0, b.targetAmount - b.currentAmount) - Math.max(0, a.targetAmount - a.currentAmount);
      }
      return 0;
    });

    return list;
  }

  function renderGoalsList() {
    const goals = getFilteredSortedGoals();
    const c = state.currency;

    if (goals.length === 0) {
      el.goalsList.innerHTML = `<p class="muted-text" style="padding:18px 4px;">No matching goals found.</p>`;
      return;
    }

    el.goalsList.innerHTML = goals.map((g) => {
      const pct = g.targetAmount > 0 ? Math.min(100, (g.currentAmount / g.targetAmount) * 100) : 0;
      const isActive = g.id === state.selectedGoalId;
      const proj = projectGoal({
        current: g.currentAmount,
        target: g.targetAmount,
        monthly: g.monthlyContribution,
        apy: g.apy
      });

      return `
        <article class="goal-card ${isActive ? 'active' : ''}" data-goal-id="${g.id}" tabindex="0">
          <div class="goal-card-top">
            <div class="goal-card-title">
              <div class="goal-icon" style="background:${g.color}22;color:${g.color};">${escapeHtml(g.icon || '🎯')}</div>
              <div style="min-width:0;">
                <div class="goal-card-name">${escapeHtml(g.name)}</div>
                <div class="goal-card-sub">${escapeHtml(g.category)} · ${g.priority}</div>
              </div>
            </div>
            <strong>${Math.round(pct)}%</strong>
          </div>
          <div class="progress-track">
            <div class="progress-fill" style="width:${pct}%;background:${g.color || 'var(--emerald)'};"></div>
          </div>
          <div class="goal-card-foot">
            <span>${formatCurrency(g.currentAmount, c)} / ${formatCurrency(g.targetAmount, c)}</span>
            <span>${pct >= 100 ? 'Completed' : (proj.reached ? `ETA ${proj.completionLabel}` : 'No ETA')}</span>
          </div>
        </article>
      `;
    }).join('');
  }

  function renderDetail() {
    const goal = getSelectedGoal();
    if (!goal) {
      el.emptyDetailState.classList.remove('hidden');
      el.detailContent.classList.add('hidden');
      return;
    }

    el.emptyDetailState.classList.add('hidden');
    el.detailContent.classList.remove('hidden');

    const c = state.currency;
    const pct = goal.targetAmount > 0 ? Math.min(100, (goal.currentAmount / goal.targetAmount) * 100) : 0;
    const remaining = Math.max(0, goal.targetAmount - goal.currentAmount);

    el.detailIcon.textContent = goal.icon || '🎯';
    el.detailIcon.style.background = `${goal.color}22`;
    el.detailName.textContent = goal.name;
    el.detailCategory.textContent = goal.category;
    el.detailPriority.textContent = `${goal.priority} Priority`;
    el.detailSubtitle.textContent = `${formatCurrency(goal.monthlyContribution, c)}/mo · ${goal.apy}% APY${goal.targetDate ? ` · Target ${goal.targetDate}` : ''}`;

    el.detailSaved.textContent = formatCurrency(goal.currentAmount, c);
    el.detailTarget.textContent = formatCurrency(goal.targetAmount, c);
    el.detailRemaining.textContent = formatCurrency(remaining, c);

    renderProgressRing(el.detailRingWrap, pct, goal.color || '#10b981');

    document.querySelectorAll('.milestone-chip').forEach((chip) => {
      const ms = Number(chip.dataset.ms);
      chip.classList.toggle('reached', pct >= ms);
    });

    // Base projection vs Simulator projection
    const inflationRate = inflationEnabled ? 2.5 : 0;
    const baseProj = projectGoal({
      current: goal.currentAmount,
      target: goal.targetAmount,
      monthly: goal.monthlyContribution,
      apy: goal.apy,
      inflationRate
    });

    const simProj = projectGoal({
      current: goal.currentAmount,
      target: goal.targetAmount,
      monthly: simState.monthly,
      apy: simState.apy,
      lumpSum: simState.lump,
      inflationRate
    });

    el.detailEta.textContent = pct >= 100
      ? 'Goal Reached!'
      : (baseProj.reached ? `${baseProj.completionLabel} (${baseProj.monthsToTarget}m)` : 'Unreachable');

    el.chartSummaryText.textContent = simProj.reached
      ? `Projected completion: ${simProj.completionLabel} · Interest earned: ${formatCurrency(simProj.totalInterest, c)}`
      : 'Increase monthly contribution or APY to reach your target within 30 years';

    renderGrowthChart(el.growthChartWrap, {
      points: simProj.points,
      target: goal.targetAmount,
      currency: c,
      completionMonth: simProj.monthsToTarget
    });

    renderSimulator(baseProj, simProj);
    renderHistory(goal);
  }

  function renderSimulator(baseProj, simProj) {
    const c = state.currency;
    el.simMonthlyVal.textContent = `${formatCurrency(simState.monthly, c)}/mo`;
    el.simApyVal.textContent = `${Number(simState.apy).toFixed(2)}%`;
    el.simLumpVal.textContent = formatCurrency(simState.lump, c);

    let timeDeltaText = 'Same timeline';
    if (baseProj.reached && simProj.reached) {
      const diff = baseProj.monthsToTarget - simProj.monthsToTarget;
      if (diff > 0) timeDeltaText = `${diff} month${diff === 1 ? '' : 's'} faster`;
      else if (diff < 0) timeDeltaText = `${Math.abs(diff)} month${Math.abs(diff) === 1 ? '' : 's'} slower`;
    } else if (!baseProj.reached && simProj.reached) {
      timeDeltaText = 'Now reachable!';
    } else if (!simProj.reached) {
      timeDeltaText = 'Not reached in 30 yrs';
    }

    el.simComparison.innerHTML = `
      <div class="sim-metric">
        <span>Simulated Completion</span>
        <strong>${simProj.reached ? `${simProj.completionLabel} (${simProj.monthsToTarget}m)` : 'Unreachable'}</strong>
      </div>
      <div class="sim-metric">
        <span>Timeline Impact</span>
        <strong style="color:var(--emerald);">${timeDeltaText}</strong>
      </div>
      <div class="sim-metric">
        <span>Projected Interest Earned</span>
        <strong>${formatCurrency(simProj.totalInterest, c)}</strong>
      </div>
    `;
  }

  function renderHistory(goal) {
    const txs = [...(goal.transactions || [])].sort((a, b) => b.date.localeCompare(a.date));
    el.historyCount.textContent = `${txs.length} entr${txs.length === 1 ? 'y' : 'ies'}`;

    if (txs.length === 0) {
      el.historyList.innerHTML = '<p class="muted-text">No deposits or withdrawals logged yet.</p>';
      return;
    }

    el.historyList.innerHTML = txs.map((tx) => {
      const isPos = tx.type === 'deposit';
      return `
        <div class="history-row">
          <div class="history-left">
            <strong>${escapeHtml(tx.note || (isPos ? 'Deposit' : 'Withdrawal'))}</strong>
            <span class="muted-text">${tx.date}</span>
          </div>
          <div class="history-right">
            <span class="${isPos ? 'tx-pos' : 'tx-neg'}">${isPos ? '+' : '-'}${formatCurrency(tx.amount, state.currency)}</span>
            <button class="btn btn-ghost btn-sm" data-del-tx="${tx.id}" title="Remove entry" aria-label="Remove entry">✕</button>
          </div>
        </div>
      `;
    }).join('');
  }

  function renderAll() {
    applyTheme();
    el.currencySelect.value = state.currency;
    renderKpis();
    renderGoalsList();
    renderAllocationChart(el.allocationChartWrap, state.goals, state.currency);
    renderDetail();
    saveState(state);
  }

  // Modals
  function openGoalModal(goal = null) {
    el.dateHelperHint.textContent = '';
    if (goal) {
      el.goalModalTitle.textContent = 'Edit Savings Goal';
      el.goalIdInput.value = goal.id;
      el.goalNameInput.value = goal.name;
      el.goalIconInput.value = goal.icon || '🎯';
      el.goalCategoryInput.value = goal.category || 'Other';
      el.goalPriorityInput.value = goal.priority || 'Medium';
      el.goalColorInput.value = goal.color || '#10b981';
      el.goalTargetInput.value = goal.targetAmount;
      el.goalCurrentInput.value = goal.currentAmount;
      el.goalMonthlyInput.value = goal.monthlyContribution;
      el.goalApyInput.value = goal.apy;
      el.goalDateInput.value = goal.targetDate || '';
    } else {
      el.goalModalTitle.textContent = 'Create Savings Goal';
      el.goalForm.reset();
      el.goalIdInput.value = '';
      el.goalCurrentInput.value = '0';
      el.goalMonthlyInput.value = '300';
      el.goalApyInput.value = '4.5';
    }
    el.goalModal.classList.remove('hidden');
    el.goalNameInput.focus();
  }

  function closeGoalModal() {
    el.goalModal.classList.add('hidden');
  }

  function openTxModal(type) {
    if (!getSelectedGoal()) return;
    el.txTypeInput.value = type;
    el.txModalTitle.textContent = type === 'deposit' ? 'Add Deposit' : 'Record Withdrawal';
    el.txSubmitBtn.className = `btn ${type === 'deposit' ? 'btn-emerald' : 'btn-secondary'}`;
    el.txAmountInput.value = '';
    el.txDateInput.value = new Date().toISOString().slice(0, 10);
    el.txNoteInput.value = '';
    el.txModal.classList.remove('hidden');
    el.txAmountInput.focus();
  }

  function closeTxModal() {
    el.txModal.classList.add('hidden');
  }

  // Event Wiring
  function bindEvents() {
    el.currencySelect.addEventListener('change', (e) => {
      state.currency = e.target.value;
      renderAll();
    });

    el.themeToggleBtn.addEventListener('click', () => {
      state.theme = state.theme === 'dark' ? 'light' : 'dark';
      renderAll();
    });

    el.dataMenuBtn.addEventListener('click', () => {
      const open = !el.dataMenu.classList.contains('hidden');
      el.dataMenu.classList.toggle('hidden', open);
      el.dataMenuBtn.setAttribute('aria-expanded', String(!open));
    });

    document.addEventListener('click', (e) => {
      if (!e.target.closest('.dropdown')) {
        el.dataMenu.classList.add('hidden');
        el.dataMenuBtn.setAttribute('aria-expanded', 'false');
      }
    });

    el.exportJsonBtn.addEventListener('click', () => {
      exportJson(state);
      el.dataMenu.classList.add('hidden');
      showToast('Exported JSON backup');
    });

    el.exportCsvBtn.addEventListener('click', () => {
      exportCsv(state.goals);
      el.dataMenu.classList.add('hidden');
      showToast('Exported CSV summary');
    });

    el.importJsonInput.addEventListener('change', (e) => {
      const file = e.target.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        try {
          const parsed = JSON.parse(String(reader.result));
          if (!parsed || !Array.isArray(parsed.goals)) throw new Error('Invalid backup format');
          state.goals = parsed.goals;
          if (parsed.currency) state.currency = parsed.currency;
          if (parsed.theme) state.theme = parsed.theme;
          state.selectedGoalId = state.goals[0] ? state.goals[0].id : null;
          syncSimToGoal(getSelectedGoal());
          renderAll();
          showToast(`Imported ${state.goals.length} goals`);
        } catch (err) {
          showToast('Could not import JSON file');
        }
      };
      reader.readAsText(file);
      e.target.value = '';
      el.dataMenu.classList.add('hidden');
    });

    el.resetDemoBtn.addEventListener('click', () => {
      if (!confirm('Reset all goals back to the sample demo goals?')) return;
      state.goals = getDefaultGoals();
      state.selectedGoalId = state.goals[0].id;
      syncSimToGoal(getSelectedGoal());
      renderAll();
      el.dataMenu.classList.add('hidden');
      showToast('Demo goals restored');
    });

    el.searchInput.addEventListener('input', renderGoalsList);
    el.filterStatus.addEventListener('change', renderGoalsList);
    el.sortBy.addEventListener('change', renderGoalsList);

    el.goalsList.addEventListener('click', (e) => {
      const card = e.target.closest('[data-goal-id]');
      if (!card) return;
      state.selectedGoalId = card.dataset.goalId;
      syncSimToGoal(getSelectedGoal());
      renderAll();
    });

    el.newGoalBtn.addEventListener('click', () => openGoalModal());
    el.emptyNewGoalBtn.addEventListener('click', () => openGoalModal());
    el.closeGoalModalBtn.addEventListener('click', closeGoalModal);
    el.cancelGoalModalBtn.addEventListener('click', closeGoalModal);

    el.editGoalBtn.addEventListener('click', () => {
      const g = getSelectedGoal();
      if (g) openGoalModal(g);
    });

    el.deleteGoalBtn.addEventListener('click', () => {
      const g = getSelectedGoal();
      if (!g || !confirm(`Delete "${g.name}"?`)) return;
      state.goals = state.goals.filter((item) => item.id !== g.id);
      state.selectedGoalId = state.goals[0] ? state.goals[0].id : null;
      syncSimToGoal(getSelectedGoal());
      renderAll();
      showToast('Goal deleted');
    });

    el.calcRequiredMonthlyBtn.addEventListener('click', () => {
      const res = solveRequiredMonthly({
        current: Number(el.goalCurrentInput.value) || 0,
        target: Number(el.goalTargetInput.value) || 0,
        apy: Number(el.goalApyInput.value) || 0,
        targetDateStr: el.goalDateInput.value
      });
      if (res.error) {
        el.dateHelperHint.textContent = res.error;
        return;
      }
      el.goalMonthlyInput.value = String(res.requiredMonthly);
      el.dateHelperHint.textContent = res.note;
    });

    el.goalForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const id = el.goalIdInput.value;
      const payload = {
        name: el.goalNameInput.value.trim(),
        icon: el.goalIconInput.value,
        category: el.goalCategoryInput.value,
        priority: el.goalPriorityInput.value,
        color: el.goalColorInput.value,
        targetAmount: Math.max(1, Number(el.goalTargetInput.value) || 1),
        currentAmount: Math.max(0, Number(el.goalCurrentInput.value) || 0),
        monthlyContribution: Math.max(0, Number(el.goalMonthlyInput.value) || 0),
        apy: Math.max(0, Number(el.goalApyInput.value) || 0),
        targetDate: el.goalDateInput.value || ''
      };

      if (id) {
        const idx = state.goals.findIndex((g) => g.id === id);
        if (idx !== -1) {
          state.goals[idx] = { ...state.goals[idx], ...payload };
          showToast('Goal updated');
        }
      } else {
        const newGoal = {
          id: 'goal_' + Date.now(),
          ...payload,
          transactions: payload.currentAmount > 0
            ? [{ id: 'tx_' + Date.now(), type: 'deposit', amount: payload.currentAmount, date: new Date().toISOString().slice(0, 10), note: 'Starting balance' }]
            : []
        };
        state.goals.unshift(newGoal);
        state.selectedGoalId = newGoal.id;
        showToast('New savings goal created!');
      }

      syncSimToGoal(getSelectedGoal());
      closeGoalModal();
      renderAll();
    });

    el.quickDepositBtn.addEventListener('click', () => openTxModal('deposit'));
    el.quickWithdrawBtn.addEventListener('click', () => openTxModal('withdraw'));
    el.closeTxModalBtn.addEventListener('click', closeTxModal);
    el.cancelTxModalBtn.addEventListener('click', closeTxModal);

    el.txForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const goal = getSelectedGoal();
      if (!goal) return;

      const type = el.txTypeInput.value;
      const amount = Math.max(0.01, Number(el.txAmountInput.value) || 0);
      const prevPct = goal.targetAmount > 0 ? (goal.currentAmount / goal.targetAmount) * 100 : 0;

      if (type === 'deposit') {
        goal.currentAmount += amount;
      } else {
        goal.currentAmount = Math.max(0, goal.currentAmount - amount);
      }

      goal.transactions = goal.transactions || [];
      goal.transactions.push({
        id: 'tx_' + Date.now(),
        type,
        amount,
        date: el.txDateInput.value,
        note: el.txNoteInput.value.trim()
      });

      const newPct = goal.targetAmount > 0 ? (goal.currentAmount / goal.targetAmount) * 100 : 0;
      closeTxModal();
      renderAll();

      const crossed = [25, 50, 75, 100].find((ms) => prevPct < ms && newPct >= ms);
      if (crossed === 100) {
        showToast(`Goal reached! "${goal.name}" is 100% funded!`);
      } else if (crossed) {
        showToast(`Milestone unlocked: ${crossed}% of "${goal.name}"!`);
      } else {
        showToast(type === 'deposit' ? 'Deposit recorded' : 'Withdrawal recorded');
      }
    });

    el.historyList.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-del-tx]');
      if (!btn) return;
      const goal = getSelectedGoal();
      if (!goal) return;
      const txId = btn.dataset.delTx;
      const tx = (goal.transactions || []).find((t) => t.id === txId);
      if (!tx) return;

      if (tx.type === 'deposit') {
        goal.currentAmount = Math.max(0, goal.currentAmount - tx.amount);
      } else {
        goal.currentAmount += tx.amount;
      }
      goal.transactions = goal.transactions.filter((t) => t.id !== txId);
      renderAll();
      showToast('Entry removed');
    });

    // Simulator & Chart controls
    el.inflationToggle.addEventListener('change', (e) => {
      inflationEnabled = e.target.checked;
      renderDetail();
    });

    el.simMonthlyRange.addEventListener('input', (e) => {
      simState.monthly = Number(e.target.value);
      renderDetail();
    });
    el.simApyRange.addEventListener('input', (e) => {
      simState.apy = Number(e.target.value);
      renderDetail();
    });
    el.simLumpRange.addEventListener('input', (e) => {
      simState.lump = Number(e.target.value);
      renderDetail();
    });

    el.applySimBtn.addEventListener('click', () => {
      const goal = getSelectedGoal();
      if (!goal) return;
      goal.monthlyContribution = simState.monthly;
      goal.apy = simState.apy;
      if (simState.lump > 0) {
        goal.currentAmount += simState.lump;
        goal.transactions = goal.transactions || [];
        goal.transactions.push({
          id: 'tx_' + Date.now(),
          type: 'deposit',
          amount: simState.lump,
          date: new Date().toISOString().slice(0, 10),
          note: 'One-time boost from simulator'
        });
        simState.lump = 0;
        el.simLumpRange.value = '0';
      }
      renderAll();
      showToast('Simulator settings applied to goal!');
    });
  }

  // Init
  syncSimToGoal(getSelectedGoal());
  bindEvents();
  renderAll();
})();
