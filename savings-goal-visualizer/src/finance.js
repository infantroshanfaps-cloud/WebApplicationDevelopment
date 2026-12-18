(function (global) {
  'use strict';

  const CURRENCY_LOCALES = {
    USD: 'en-US',
    EUR: 'de-DE',
    GBP: 'en-GB',
    INR: 'en-IN',
    JPY: 'ja-JP',
    CAD: 'en-CA',
    AUD: 'en-AU'
  };

  function formatCurrency(amount, currency = 'USD', compact = false) {
    const val = Number.isFinite(amount) ? amount : 0;
    const locale = CURRENCY_LOCALES[currency] || 'en-US';
    const isJpy = currency === 'JPY';
    return new Intl.NumberFormat(locale, {
      style: 'currency',
      currency,
      notation: compact && Math.abs(val) >= 100000 ? 'compact' : 'standard',
      maximumFractionDigits: isJpy ? 0 : (Math.abs(val) >= 1000 ? 0 : 2)
    }).format(val);
  }

  function addMonths(baseDate, months) {
    const d = new Date(baseDate.getFullYear(), baseDate.getMonth() + months, 1);
    return d;
  }

  function formatMonthYear(date) {
    return date.toLocaleDateString('en-US', { month: 'short', year: 'numeric' });
  }

  function monthsBetween(startDate, endDateStr) {
    if (!endDateStr) return null;
    const end = new Date(endDateStr + 'T00:00:00');
    if (Number.isNaN(end.getTime())) return null;
    const diff = (end.getFullYear() - startDate.getFullYear()) * 12 + (end.getMonth() - startDate.getMonth());
    return Math.max(0, diff);
  }

  /**
   * Simulates month-by-month compound growth for a savings goal.
   */
  function projectGoal({
    current = 0,
    target = 1000,
    monthly = 0,
    apy = 0,
    lumpSum = 0,
    inflationRate = 0,
    maxMonths = 360
  }) {
    const startDate = new Date();
    const monthlyRate = Math.max(0, apy) / 100 / 12;
    const monthlyInflation = Math.max(0, inflationRate) / 100 / 12;

    let nominalBalance = Math.max(0, current) + Math.max(0, lumpSum);
    let principal = nominalBalance;
    let monthsToTarget = nominalBalance >= target ? 0 : null;

    const points = [];
    const pushPoint = (m) => {
      const discount = monthlyInflation > 0 ? Math.pow(1 + monthlyInflation, m) : 1;
      const balance = nominalBalance / discount;
      const realPrincipal = principal / discount;
      points.push({
        month: m,
        date: addMonths(startDate, m),
        label: formatMonthYear(addMonths(startDate, m)),
        balance,
        principal: realPrincipal,
        interest: Math.max(0, balance - realPrincipal)
      });
    };

    pushPoint(0);

    // Determine how many months to simulate
    let postTargetBuffer = monthsToTarget === 0 ? 6 : 0;
    for (let m = 1; m <= maxMonths; m++) {
      nominalBalance = nominalBalance * (1 + monthlyRate) + Math.max(0, monthly);
      principal += Math.max(0, monthly);

      const discount = monthlyInflation > 0 ? Math.pow(1 + monthlyInflation, m) : 1;
      const effectiveBalance = nominalBalance / discount;

      if (monthsToTarget === null && effectiveBalance >= target) {
        monthsToTarget = m;
        postTargetBuffer = Math.max(2, Math.round(m * 0.12));
      }

      pushPoint(m);

      if (monthsToTarget !== null && m >= monthsToTarget + postTargetBuffer) {
        break;
      }
      // If unreachable (0 monthly and 0 interest and below target), stop early at 12 months
      if (monthly <= 0 && monthlyRate <= 0 && effectiveBalance < target && m >= 12) {
        break;
      }
    }

    const reached = monthsToTarget !== null;
    const completionPoint = reached ? points[monthsToTarget] : null;
    const lastPoint = points[points.length - 1];

    return {
      points,
      reached,
      monthsToTarget,
      completionDate: completionPoint ? completionPoint.date : null,
      completionLabel: completionPoint ? completionPoint.label : 'Unreachable with current plan',
      totalContributions: completionPoint ? completionPoint.principal : lastPoint.principal,
      totalInterest: completionPoint ? completionPoint.interest : lastPoint.interest
    };
  }

  /**
   * Computes required monthly contribution to hit `target` by `targetDateStr`.
   */
  function solveRequiredMonthly({ current = 0, target = 0, apy = 0, targetDateStr }) {
    const months = monthsBetween(new Date(), targetDateStr);
    if (months === null) return { error: 'Please choose a valid target date.' };
    if (months <= 0) {
      return {
        months: 0,
        requiredMonthly: Math.max(0, target - current),
        note: 'Target date is this month or in the past.'
      };
    }

    const r = Math.max(0, apy) / 100 / 12;
    const fvCurrent = current * Math.pow(1 + r, months);
    const remaining = target - fvCurrent;

    if (remaining <= 0) {
      return {
        months,
        requiredMonthly: 0,
        note: 'Your existing balance + APY will already reach the goal by this date!'
      };
    }

    const requiredMonthly = r === 0
      ? remaining / months
      : (remaining * r) / (Math.pow(1 + r, months) - 1);

    return {
      months,
      requiredMonthly: Math.ceil(requiredMonthly * 100) / 100,
      note: `Requires ${months} monthly deposits at ${apy}% APY.`
    };
  }

  global.SGVFinance = {
    formatCurrency,
    formatMonthYear,
    monthsBetween,
    projectGoal,
    solveRequiredMonthly
  };
})(window);
