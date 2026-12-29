/* ==========================================================================
   FinTrack Lite — Vanilla JavaScript (ES6+)
   Handles theme persistence, DOM rendering, client-side validation,
   filtering/searching, budget calculations, and localStorage JSON storage.
   ========================================================================== */

(() => {
  'use strict';

  /* ------------------------------------------------------------------------
     1. Constants & Storage Keys
     ------------------------------------------------------------------------ */
  const STORAGE_KEYS = {
    transactions: 'fintrack-transactions-v1',
    theme: 'fintrack-theme'
  };

  // Switch locale/currency here if you prefer USD ('en-US', 'USD') over INR ('en-IN', 'INR')
  const currencyFormatter = new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  });

  const dateFormatter = new Intl.DateTimeFormat('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric'
  });

  /* ------------------------------------------------------------------------
     2. DOM Element References
     ------------------------------------------------------------------------ */
  const metaColorScheme = document.querySelector('meta[name="color-scheme"]');
  const themeToggleBtn = document.getElementById('theme-toggle');
  const currentMonthEl = document.getElementById('current-month');

  // Summary dashboard elements
  const totalIncomeEl = document.getElementById('total-income');
  const incomeCountEl = document.getElementById('income-count');
  const totalExpensesEl = document.getElementById('total-expenses');
  const expenseCountEl = document.getElementById('expense-count');
  const balanceCardEl = document.getElementById('balance-card');
  const remainingBalanceEl = document.getElementById('remaining-balance');
  const balanceStatusEl = document.getElementById('balance-status');

  // Budget progress bar elements
  const budgetSummaryTextEl = document.getElementById('budget-summary-text');
  const budgetStatusPillEl = document.getElementById('budget-status-pill');
  const budgetPercentEl = document.getElementById('budget-percent');
  const budgetTrackEl = document.getElementById('budget-progress-track');
  const budgetFillEl = document.getElementById('budget-progress-fill');

  // Form elements
  const form = document.getElementById('transaction-form');
  const submitBtn = form.querySelector('button[type="submit"]');
  const descInput = document.getElementById('tx-description');
  const amountInput = document.getElementById('tx-amount');
  const dateInput = document.getElementById('tx-date');
  const categorySelect = document.getElementById('tx-category');

  // Breakdown & history elements
  const breakdownListEl = document.getElementById('category-breakdown');
  const historyCountEl = document.getElementById('history-count');
  const searchInput = document.getElementById('search-input');
  const categoryFilter = document.getElementById('category-filter');
  const typeFilterBtns = Array.from(document.querySelectorAll('[data-type-filter]'));
  const tableBody = document.getElementById('transaction-list');
  const tableWrapper = document.querySelector('.table-wrapper');
  const emptyStateEl = document.getElementById('empty-state');
  const emptyStateTitleEl = document.getElementById('empty-state-title');
  const emptyStateCopyEl = document.getElementById('empty-state-copy');
  const clearFiltersBtn = document.getElementById('clear-filters-btn');

  // Modal dialog, reset button, announcer & toast
  const resetBtn = document.getElementById('reset-btn');
  const resetDialog = document.getElementById('reset-dialog');
  const announcerEl = document.getElementById('live-announcer');
  const toastEl = document.getElementById('toast');

  /* ------------------------------------------------------------------------
     3. Helper Utilities (Date, Storage JSON parsing/stringifying, Toasts)
     ------------------------------------------------------------------------ */
  const formatTodayISO = () => {
    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, '0');
    const day = String(now.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  };

  const getOffsetDateISO = (daysAgo) => {
    const date = new Date();
    date.setDate(date.getDate() - daysAgo);
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  };

  const createSeedTransactions = () => [
    {
      id: 'seed-1',
      description: 'Monthly Student Allowance',
      amount: 10000,
      type: 'income',
      category: 'Allowance',
      date: getOffsetDateISO(6)
    },
    {
      id: 'seed-2',
      description: 'Web Essentials Textbook',
      amount: 1250,
      type: 'expense',
      category: 'Books & Study',
      date: getOffsetDateISO(4)
    },
    {
      id: 'seed-3',
      description: 'Metro & Bus Pass Reload',
      amount: 650,
      type: 'expense',
      category: 'Travel',
      date: getOffsetDateISO(3)
    },
    {
      id: 'seed-4',
      description: 'Campus Canteen Lunch',
      amount: 240,
      type: 'expense',
      category: 'Food',
      date: getOffsetDateISO(1)
    },
    {
      id: 'seed-5',
      description: 'Mobile Data Recharge',
      amount: 299,
      type: 'expense',
      category: 'Bills',
      date: formatTodayISO()
    }
  ];

  // Read JSON safely from localStorage; seed starter items only on the very first visit
  const loadTransactions = () => {
    try {
      const raw = localStorage.getItem(STORAGE_KEYS.transactions);
      if (raw === null) {
        const seeded = createSeedTransactions();
        saveTransactions(seeded);
        return seeded;
      }
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  };

  // Serialize transactions array to JSON string before storing in localStorage
  const saveTransactions = (items) => {
    try {
      localStorage.setItem(STORAGE_KEYS.transactions, JSON.stringify(items));
    } catch {
      showToast('Could not save to localStorage (storage may be full or blocked).');
    }
  };

  const generateId = () => {
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
      return crypto.randomUUID();
    }
    return `tx-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  };

  const formatDisplayDate = (isoDate) => {
    // Parse YYYY-MM-DD in local time so time zones never shift the day backward
    const [year, month, day] = isoDate.split('-').map(Number);
    if (!year || !month || !day) return isoDate;
    return dateFormatter.format(new Date(year, month - 1, day));
  };

  let toastTimer;
  const showToast = (message) => {
    clearTimeout(toastTimer);
    toastEl.textContent = message;
    toastEl.hidden = false;
    toastTimer = setTimeout(() => {
      toastEl.hidden = true;
    }, 2800);
  };

  let announceTimer;
  let announcedField = null;
  const announce = (message, delay = 0) => {
    clearTimeout(announceTimer);
    announcerEl.textContent = '';
    announceTimer = setTimeout(() => {
      announcerEl.textContent = message;
    }, delay);
  };

  /* ------------------------------------------------------------------------
     4. Application State
     ------------------------------------------------------------------------ */
  let transactions = loadTransactions();
  let activeTypeFilter = 'all';

  /* ------------------------------------------------------------------------
     5. Header: Current Month Display & Theme Toggle (OS-aware + localStorage)
     ------------------------------------------------------------------------ */
  const renderCurrentMonth = () => {
    const now = new Date();
    const monthLabel = now.toLocaleDateString(undefined, {
      month: 'long',
      year: 'numeric'
    });
    currentMonthEl.textContent = monthLabel;
  };

  const systemDarkQuery = window.matchMedia('(prefers-color-scheme: dark)');

  const getStoredTheme = () => {
    try {
      const value = localStorage.getItem(STORAGE_KEYS.theme);
      return value === 'light' || value === 'dark' ? value : null;
    } catch {
      return null;
    }
  };

  const getRenderedTheme = () => {
    const stored = getStoredTheme();
    if (stored) return stored;
    return systemDarkQuery.matches ? 'dark' : 'light';
  };

  const applyThemeMeta = (storedValue) => {
    metaColorScheme.content = storedValue ?? 'light dark';
  };

  // Two-state toggle: switches away from what the user sees right now; removes
  // the override when returning to the current OS preference.
  themeToggleBtn.addEventListener('click', () => {
    const current = getRenderedTheme();
    const target = current === 'dark' ? 'light' : 'dark';
    const systemPref = systemDarkQuery.matches ? 'dark' : 'light';

    try {
      if (target === systemPref) {
        localStorage.removeItem(STORAGE_KEYS.theme);
        applyThemeMeta(null);
      } else {
        localStorage.setItem(STORAGE_KEYS.theme, target);
        applyThemeMeta(target);
      }
    } catch {
      applyThemeMeta(target);
    }

    showToast(`${target === 'dark' ? 'Dark' : 'Light'} theme enabled`);
  });

  // Keep theme and transactions synchronized if changed in another browser tab
  window.addEventListener('storage', (event) => {
    if (event.key === STORAGE_KEYS.theme) {
      applyThemeMeta(getStoredTheme());
    }
    if (event.key === STORAGE_KEYS.transactions) {
      transactions = loadTransactions();
      renderApp();
    }
  });

  /* ------------------------------------------------------------------------
     6. Rendering: Summary Dashboard, Budget Progress Bar & Category Breakdown
     ------------------------------------------------------------------------ */
  const renderDashboard = () => {
    let totalIncome = 0;
    let totalExpenses = 0;
    let incomeCount = 0;
    let expenseCount = 0;

    for (const tx of transactions) {
      if (tx.type === 'income') {
        totalIncome += tx.amount;
        incomeCount += 1;
      } else {
        totalExpenses += tx.amount;
        expenseCount += 1;
      }
    }

    const balance = totalIncome - totalExpenses;

    // Update KPI cards
    totalIncomeEl.textContent = currencyFormatter.format(totalIncome);
    incomeCountEl.textContent = `${incomeCount} income ${incomeCount === 1 ? 'entry' : 'entries'}`;

    totalExpensesEl.textContent = currencyFormatter.format(totalExpenses);
    expenseCountEl.textContent = `${expenseCount} expense ${expenseCount === 1 ? 'entry' : 'entries'}`;

    remainingBalanceEl.textContent = currencyFormatter.format(balance);

    // Highlight balance card in red if balance drops below zero
    if (balance < 0) {
      balanceCardEl.classList.add('is-negative');
      balanceStatusEl.textContent = 'Alert: Over budget (negative balance)';
    } else if (balance === 0 && totalIncome === 0 && totalExpenses === 0) {
      balanceCardEl.classList.remove('is-negative');
      balanceStatusEl.textContent = 'No entries recorded yet';
    } else if (balance === 0) {
      balanceCardEl.classList.remove('is-negative');
      balanceStatusEl.textContent = 'Fully allocated';
    } else {
      balanceCardEl.classList.remove('is-negative');
      balanceStatusEl.textContent = 'Available to spend';
    }

    // Update dynamic budget progress bar (Green < 70%, Amber 70–89%, Red >= 90%)
    let rawPercent = 0;
    if (totalIncome > 0) {
      rawPercent = Math.round((totalExpenses / totalIncome) * 100);
    } else if (totalExpenses > 0) {
      rawPercent = 100;
    }

    const clampedWidth = Math.min(Math.max(rawPercent, 0), 100);

    let statusClass = 'status-safe';
    let statusLabel = 'On Track';
    let summaryText = `${currencyFormatter.format(totalExpenses)} spent of ${currencyFormatter.format(totalIncome)} budget.`;

    if (totalIncome === 0 && totalExpenses === 0) {
      summaryText = 'Add income and expenses to monitor your spending rate.';
    } else if (totalIncome === 0 && totalExpenses > 0) {
      statusClass = 'status-danger';
      statusLabel = 'No Income';
      summaryText = `${currencyFormatter.format(totalExpenses)} spent with no income added yet.`;
    } else if (rawPercent >= 90) {
      statusClass = 'status-danger';
      statusLabel = rawPercent > 100 ? 'Over Budget' : 'Critical';
      summaryText = rawPercent > 100
        ? `Exceeded budget by ${currencyFormatter.format(totalExpenses - totalIncome)}.`
        : `Almost out of budget — ${currencyFormatter.format(balance)} remaining.`;
    } else if (rawPercent >= 70) {
      statusClass = 'status-warn';
      statusLabel = 'Approaching Limit';
      summaryText = `Careful: ${currencyFormatter.format(totalExpenses)} spent of ${currencyFormatter.format(totalIncome)}.`;
    }

    budgetFillEl.style.inlineSize = `${clampedWidth}%`;
    budgetFillEl.className = `progress-fill ${statusClass}`;
    budgetStatusPillEl.className = `status-pill ${statusClass}`;
    budgetStatusPillEl.textContent = statusLabel;
    budgetPercentEl.textContent = `${rawPercent}%`;
    budgetSummaryTextEl.textContent = summaryText;

    budgetTrackEl.setAttribute('aria-valuenow', String(clampedWidth));
    budgetTrackEl.setAttribute('aria-valuetext', `${rawPercent}% of budget used — ${statusLabel}`);
  };

  const renderCategoryBreakdown = () => {
    const totals = new Map();
    let totalExpenses = 0;

    for (const tx of transactions) {
      if (tx.type !== 'expense') continue;
      totals.set(tx.category, (totals.get(tx.category) || 0) + tx.amount);
      totalExpenses += tx.amount;
    }

    breakdownListEl.textContent = '';

    if (totals.size === 0) {
      const li = document.createElement('li');
      li.className = 'breakdown-empty';
      li.textContent = 'No expenses recorded yet. Category totals will appear here.';
      breakdownListEl.append(li);
      return;
    }

    // Sort categories from highest spend to lowest
    const sorted = Array.from(totals.entries()).sort((a, b) => b[1] - a[1]);

    for (const [category, amount] of sorted) {
      const share = Math.round((amount / totalExpenses) * 100);

      const li = document.createElement('li');
      li.className = 'breakdown-item';

      const row = document.createElement('div');
      row.className = 'breakdown-row';

      const name = document.createElement('span');
      name.className = 'breakdown-name';
      name.textContent = category;

      const value = document.createElement('span');
      value.className = 'breakdown-value tabular-nums';
      value.textContent = `${currencyFormatter.format(amount)} (${share}%)`;

      row.append(name, value);

      const track = document.createElement('div');
      track.className = 'breakdown-track';

      const fill = document.createElement('div');
      fill.className = 'breakdown-fill';
      fill.style.inlineSize = `${share}%`;
      track.append(fill);

      li.append(row, track);
      breakdownListEl.append(li);
    }
  };

  /* ------------------------------------------------------------------------
     7. Rendering: Filtered Transaction History Table (XSS-safe textContent)
     ------------------------------------------------------------------------ */
  const getFilteredTransactions = () => {
    const query = searchInput.value.trim().toLowerCase();
    const selectedCategory = categoryFilter.value;

    return [...transactions]
      .reverse()
      .filter((tx) => {
        if (activeTypeFilter !== 'all' && tx.type !== activeTypeFilter) return false;
        if (selectedCategory !== 'All' && tx.category !== selectedCategory) return false;
        if (query && !tx.description.toLowerCase().includes(query)) return false;
        return true;
      })
      .sort((a, b) => b.date.localeCompare(a.date));
  };

  const renderTransactions = () => {
    const filtered = getFilteredTransactions();
    const hasActiveFilters =
      searchInput.value.trim() !== '' ||
      categoryFilter.value !== 'All' ||
      activeTypeFilter !== 'all';

    historyCountEl.textContent = `Showing ${filtered.length} of ${transactions.length} ${
      transactions.length === 1 ? 'transaction' : 'transactions'
    }`;

    tableBody.textContent = '';

    if (filtered.length === 0) {
      tableWrapper.hidden = true;
      emptyStateEl.hidden = false;

      if (transactions.length === 0) {
        emptyStateTitleEl.textContent = 'No transactions yet';
        emptyStateCopyEl.textContent =
          'Add your first income or expense using the form to start tracking your budget.';
        clearFiltersBtn.hidden = true;
      } else {
        emptyStateTitleEl.textContent = 'No matching transactions';
        emptyStateCopyEl.textContent =
          'Try adjusting your search query, category filter, or type filter.';
        clearFiltersBtn.hidden = false;
      }
      return;
    }

    tableWrapper.hidden = false;
    emptyStateEl.hidden = true;
    clearFiltersBtn.hidden = !hasActiveFilters;

    // Build rows in a DocumentFragment to minimize DOM reflows
    const fragment = document.createDocumentFragment();

    for (const tx of filtered) {
      const tr = document.createElement('tr');

      // Row header gives each row an accessible name in desktop & stacked layouts
      const descTh = document.createElement('th');
      descTh.scope = 'row';
      descTh.textContent = tx.description;

      const catTd = document.createElement('td');
      const badge = document.createElement('span');
      badge.className = 'category-badge';
      badge.textContent = tx.category;
      catTd.append(badge);

      const dateTd = document.createElement('td');
      dateTd.className = 'tx-date';
      dateTd.textContent = formatDisplayDate(tx.date);

      const amountTd = document.createElement('td');
      amountTd.className = 'col-amount';
      const amountSpan = document.createElement('span');
      amountSpan.className = `tx-amount tabular-nums ${
        tx.type === 'income' ? 'is-income' : 'is-expense'
      }`;
      amountSpan.textContent = `${tx.type === 'income' ? '+' : '−'}${currencyFormatter.format(tx.amount)}`;
      amountTd.append(amountSpan);

      const actionTd = document.createElement('td');
      actionTd.className = 'col-action';
      const deleteBtn = document.createElement('button');
      deleteBtn.type = 'button';
      deleteBtn.className = 'btn-delete';
      deleteBtn.dataset.deleteId = tx.id;
      deleteBtn.setAttribute('aria-label', `Delete ${tx.description}`);
      deleteBtn.textContent = 'Delete';
      actionTd.append(deleteBtn);

      tr.append(descTh, catTd, dateTd, amountTd, actionTd);
      fragment.append(tr);
    }

    tableBody.append(fragment);
  };

  const renderApp = () => {
    renderDashboard();
    renderCategoryBreakdown();
    renderTransactions();
  };

  /* ------------------------------------------------------------------------
     8. Form Validation & Accessible ARIA Synchronization
     ------------------------------------------------------------------------ */
  const trackedFields = [descInput, amountInput, dateInput, categorySelect];
  const supportsUserInvalid = CSS.supports('selector(:user-invalid)');
  const flaggedFields = new WeakSet();
  const announcedFields = new WeakSet();
  const touchedState = new WeakMap();

  const validateCustomRules = (field) => {
    if (field === descInput) {
      const value = field.value.trim();
      if (value.length === 0) {
        field.setCustomValidity('Please enter a description.');
      } else if (value.length < 2) {
        field.setCustomValidity('Description must be at least 2 characters.');
      } else {
        field.setCustomValidity('');
      }
    }

    if (field === amountInput) {
      const value = Number(field.value);
      if (!field.value || Number.isNaN(value) || value <= 0) {
        field.setCustomValidity('Enter a positive amount greater than 0.');
      } else {
        field.setCustomValidity('');
      }
    }
  };

  const linkError = (el, shown) => {
    const errorId = el.dataset.error;
    if (!errorId) return;
    const ids = (el.getAttribute('aria-describedby') || '')
      .split(/\s+/)
      .filter((id) => id && id !== errorId);
    if (shown) ids.push(errorId);
    if (ids.length) el.setAttribute('aria-describedby', ids.join(' '));
    else el.removeAttribute('aria-describedby');
  };

  const spokenErrorText = (errorEl) => {
    const copy = errorEl.cloneNode(true);
    copy.querySelectorAll('[aria-hidden="true"]').forEach((n) => n.remove());
    copy.querySelectorAll('[role="img"][aria-label]').forEach((n) => {
      n.replaceWith(`${n.getAttribute('aria-label')}: `);
    });
    return copy.textContent.replace(/\s+/g, ' ').trim();
  };

  const syncFieldAria = (el, shouldAnnounce = false) => {
    if (!trackedFields.includes(el)) return;
    validateCustomRules(el);

    const invalid = supportsUserInvalid
      ? el.matches(':user-invalid')
      : el.classList.contains('user-invalid-fallback');

    if (invalid) {
      if (shouldAnnounce && !announcedFields.has(el)) {
        const errorEl = document.getElementById(el.dataset.error);
        if (errorEl) {
          const labelText = el.labels?.[0]?.textContent.replace('*', '').trim() || '';
          announcedField = el;
          announce(`${labelText}: ${spokenErrorText(errorEl)}`, 400);
          announcedFields.add(el);
        }
      }
      el.setAttribute('aria-invalid', 'true');
      linkError(el, true);
      flaggedFields.add(el);
    } else if (flaggedFields.has(el) || el.getAttribute('aria-invalid') !== 'true') {
      el.setAttribute('aria-invalid', 'false');
      linkError(el, false);
      flaggedFields.delete(el);
      announcedFields.delete(el);
      if (announcedField === el) {
        clearTimeout(announceTimer);
        announcerEl.textContent = '';
      }
    }
  };

  const applyFallbackInvalid = (el, force = false) => {
    if (supportsUserInvalid) return;
    validateCustomRules(el);
    const state = touchedState.get(el) || { interacted: false, blurred: false };
    if (force || (state.interacted && state.blurred)) {
      el.classList.toggle('user-invalid-fallback', !el.validity.valid);
    }
  };

  // Start every validated control cleanly at aria-invalid="false"
  trackedFields.forEach((field) => {
    field.setAttribute('aria-invalid', 'false');

    field.addEventListener('blur', () => {
      const state = touchedState.get(field) || { interacted: false, blurred: false };
      state.blurred = true;
      touchedState.set(field, state);
      applyFallbackInvalid(field);
      syncFieldAria(field, true);
    });

    field.addEventListener('input', () => {
      const state = touchedState.get(field) || { interacted: false, blurred: false };
      state.interacted = true;
      touchedState.set(field, state);
      applyFallbackInvalid(field);
      syncFieldAria(field);
    });

    field.addEventListener('change', () => {
      const state = touchedState.get(field) || { interacted: false, blurred: false };
      state.interacted = true;
      touchedState.set(field, state);
      applyFallbackInvalid(field);
      syncFieldAria(field, true);
    });
  });

  // Run custom validation before native constraint checking on submit clicks
  submitBtn.addEventListener('click', () => {
    trackedFields.forEach((field) => validateCustomRules(field));
  });

  // Suppress native tooltip popups on failed submit so our inline errors stay clean,
  // while letting native :user-invalid activate and focusing the first invalid control.
  let pendingInvalidFocus = null;
  form.addEventListener(
    'invalid',
    (event) => {
      event.preventDefault();
      const field = event.target;
      if (!supportsUserInvalid) field.classList.add('user-invalid-fallback');
      announcedFields.add(field);
      syncFieldAria(field, false);

      if (!pendingInvalidFocus) {
        pendingInvalidFocus = field;
        setTimeout(() => {
          pendingInvalidFocus?.focus();
          pendingInvalidFocus = null;
        }, 0);
      }
    },
    true
  );

  // Handle Add Transaction submission (only runs when all constraints pass)
  form.addEventListener('submit', (event) => {
    event.preventDefault();

    trackedFields.forEach((field) => validateCustomRules(field));

    if (!form.checkValidity()) {
      const firstInvalid = trackedFields.find((field) => !field.validity.valid);
      trackedFields.forEach((field) => {
        if (!field.validity.valid && !supportsUserInvalid) {
          field.classList.add('user-invalid-fallback');
        }
        syncFieldAria(field, false);
      });
      if (firstInvalid) firstInvalid.focus();
      return;
    }

    const typeInput = form.querySelector('input[name="tx-type"]:checked');
    const newTransaction = {
      id: generateId(),
      description: descInput.value.trim(),
      amount: Math.round(Number(amountInput.value) * 100) / 100,
      type: typeInput ? typeInput.value : 'expense',
      category: categorySelect.value,
      date: dateInput.value
    };

    transactions.push(newTransaction);
    saveTransactions(transactions);
    renderApp();

    // Reset form smoothly while preserving today's default date
    const lastType = newTransaction.type;
    form.reset();
    dateInput.value = formatTodayISO();
    const restoreTypeRadio = form.querySelector(`input[name="tx-type"][value="${lastType}"]`);
    if (restoreTypeRadio) restoreTypeRadio.checked = true;

    trackedFields.forEach((field) => {
      field.setCustomValidity('');
      field.classList.remove('user-invalid-fallback');
      touchedState.delete(field);
      syncFieldAria(field, false);
    });

    const msg = `Added ${newTransaction.type}: ${newTransaction.description} (${currencyFormatter.format(newTransaction.amount)})`;
    showToast(msg);
    announce(msg);
    descInput.focus();
  });

  // Also ensure reset event clears fallback states if triggered programmatically
  form.addEventListener('reset', () => {
    setTimeout(() => {
      trackedFields.forEach((field) => syncFieldAria(field, false));
    });
  });

  /* ------------------------------------------------------------------------
     9. Event Delegation for Delete, Filters, Live Search & Reset Dialog
     ------------------------------------------------------------------------ */
  tableBody.addEventListener('click', (event) => {
    const deleteBtn = event.target.closest('[data-delete-id]');
    if (!deleteBtn) return;

    const id = deleteBtn.dataset.deleteId;
    const removed = transactions.find((tx) => tx.id === id);
    if (!removed) return;

    transactions = transactions.filter((tx) => tx.id !== id);
    saveTransactions(transactions);
    renderApp();

    const msg = `Deleted "${removed.description}". Totals updated.`;
    showToast(msg);
    announce(msg);
  });

  searchInput.addEventListener('input', renderTransactions);
  categoryFilter.addEventListener('change', renderTransactions);

  typeFilterBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      activeTypeFilter = btn.dataset.typeFilter;
      typeFilterBtns.forEach((b) => {
        const isActive = b === btn;
        b.classList.toggle('is-active', isActive);
        b.setAttribute('aria-pressed', String(isActive));
      });
      renderTransactions();
    });
  });

  clearFiltersBtn.addEventListener('click', () => {
    searchInput.value = '';
    categoryFilter.value = 'All';
    activeTypeFilter = 'all';
    typeFilterBtns.forEach((b) => {
      const isActive = b.dataset.typeFilter === 'all';
      b.classList.toggle('is-active', isActive);
      b.setAttribute('aria-pressed', String(isActive));
    });
    renderTransactions();
    searchInput.focus();
  });

  // Progressive enhancement fallback for declarative invoker command on older browsers
  if (!('commandForElement' in HTMLButtonElement.prototype)) {
    resetBtn.addEventListener('click', () => {
      if (typeof resetDialog.showModal === 'function') {
        resetDialog.showModal();
      }
    });
  }

  // Light-dismiss fallback for browsers without native <dialog closedby="any">
  if (!('closedBy' in HTMLDialogElement.prototype)) {
    const isOutsideDialog = (e, dialog) => {
      const rect = dialog.getBoundingClientRect();
      return (
        e.clientX < rect.left ||
        e.clientX > rect.right ||
        e.clientY < rect.top ||
        e.clientY > rect.bottom
      );
    };
    let pressedOutside = false;
    resetDialog.addEventListener('pointerdown', (e) => {
      pressedOutside = isOutsideDialog(e, resetDialog);
    });
    resetDialog.addEventListener('pointerup', (e) => {
      if (pressedOutside && isOutsideDialog(e, resetDialog)) {
        resetDialog.close();
      }
    });
  }

  // Handle confirmation modal result and reset returnValue to prevent stale leakage
  resetDialog.addEventListener('close', () => {
    const action = resetDialog.returnValue;
    resetDialog.returnValue = '';

    if (action === 'confirm') {
      transactions = [];
      saveTransactions(transactions);
      searchInput.value = '';
      categoryFilter.value = 'All';
      activeTypeFilter = 'all';
      typeFilterBtns.forEach((b) => {
        const isActive = b.dataset.typeFilter === 'all';
        b.classList.toggle('is-active', isActive);
        b.setAttribute('aria-pressed', String(isActive));
      });
      renderApp();
      showToast('All transaction data has been cleared.');
      announce('All transaction data has been reset.');
    }
  });

  /* ------------------------------------------------------------------------
     10. Initialize App on Load
     ------------------------------------------------------------------------ */
  renderCurrentMonth();
  dateInput.value = formatTodayISO();
  renderApp();
})();
