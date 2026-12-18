(function (global) {
  'use strict';

  const STORAGE_KEY = 'sgv_state_v1';

  function getDefaultGoals() {
    const today = new Date();
    const iso = (daysAgo) => {
      const d = new Date(today.getTime() - daysAgo * 86400000);
      return d.toISOString().slice(0, 10);
    };
    const futureIso = (monthsAhead) => {
      const d = new Date(today.getFullYear(), today.getMonth() + monthsAhead, 15);
      return d.toISOString().slice(0, 10);
    };

    return [
      {
        id: 'goal_emergency',
        name: 'Emergency Fund (6 Months)',
        icon: '🛡️',
        category: 'Emergency',
        priority: 'High',
        color: '#10b981',
        targetAmount: 18000,
        currentAmount: 12450,
        monthlyContribution: 550,
        apy: 4.5,
        targetDate: futureIso(10),
        transactions: [
          { id: 'tx_1', type: 'deposit', amount: 10000, date: iso(60), note: 'Initial HYSA transfer' },
          { id: 'tx_2', type: 'deposit', amount: 1200, date: iso(30), note: 'Monthly savings + bonus' },
          { id: 'tx_3', type: 'deposit', amount: 1250, date: iso(5), note: 'December deposit' }
        ]
      },
      {
        id: 'goal_home',
        name: 'Home Down Payment',
        icon: '🏠',
        category: 'Housing',
        priority: 'High',
        color: '#6366f1',
        targetAmount: 65000,
        currentAmount: 22500,
        monthlyContribution: 1200,
        apy: 5.2,
        targetDate: futureIso(34),
        transactions: [
          { id: 'tx_4', type: 'deposit', amount: 20000, date: iso(45), note: 'Starting house fund' },
          { id: 'tx_5', type: 'deposit', amount: 2500, date: iso(12), note: 'Tax refund + monthly' }
        ]
      },
      {
        id: 'goal_japan',
        name: 'Japan Autumn Trip',
        icon: '✈️',
        category: 'Travel',
        priority: 'Medium',
        color: '#f59e0b',
        targetAmount: 4800,
        currentAmount: 3600,
        monthlyContribution: 350,
        apy: 3.8,
        targetDate: futureIso(4),
        transactions: [
          { id: 'tx_6', type: 'deposit', amount: 3000, date: iso(40), note: 'Travel fund seed' },
          { id: 'tx_7', type: 'deposit', amount: 600, date: iso(10), note: 'Freelance side gig' }
        ]
      }
    ];
  }

  function getInitialState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && Array.isArray(parsed.goals)) {
          return {
            currency: parsed.currency || 'USD',
            theme: parsed.theme || 'dark',
            goals: parsed.goals,
            selectedGoalId: parsed.selectedGoalId || (parsed.goals[0] ? parsed.goals[0].id : null)
          };
        }
      }
    } catch (err) {
      console.warn('Failed to load saved state:', err);
    }

    const demo = getDefaultGoals();
    return {
      currency: 'USD',
      theme: 'dark',
      goals: demo,
      selectedGoalId: demo[0].id
    };
  }

  function saveState(state) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({
        currency: state.currency,
        theme: state.theme,
        goals: state.goals,
        selectedGoalId: state.selectedGoalId
      }));
    } catch (err) {
      console.warn('Failed to persist state:', err);
    }
  }

  function downloadFile(filename, content, mimeType) {
    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }

  function exportJson(state) {
    const payload = {
      exportedAt: new Date().toISOString(),
      currency: state.currency,
      theme: state.theme,
      goals: state.goals
    };
    downloadFile('savings-goals-backup.json', JSON.stringify(payload, null, 2), 'application/json');
  }

  function exportCsv(goals) {
    const header = ['Name', 'Category', 'Priority', 'CurrentAmount', 'TargetAmount', 'ProgressPct', 'MonthlyContribution', 'APY', 'TargetDate'];
    const escape = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const rows = goals.map((g) => {
      const pct = g.targetAmount > 0 ? ((g.currentAmount / g.targetAmount) * 100).toFixed(1) : '0.0';
      return [
        g.name, g.category, g.priority, g.currentAmount, g.targetAmount, pct, g.monthlyContribution, g.apy, g.targetDate || ''
      ].map(escape).join(',');
    });
    downloadFile('savings-goals.csv', [header.join(','), ...rows].join('\n'), 'text/csv;charset=utf-8');
  }

  global.SGVStorage = {
    getDefaultGoals,
    getInitialState,
    saveState,
    exportJson,
    exportCsv
  };
})(window);
