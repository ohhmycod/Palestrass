/* Allenamenti — diario di allenamento all'aperto (PWA statica, nessuna dipendenza) */
(function () {
  'use strict';

  var STORAGE_KEY = 'allenamenti_app_v1';
  var DATA = window.ALLENAMENTI_DATA;
  var $ = function (sel, root) { return (root || document).querySelector(sel); };
  var $$ = function (sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); };

  /* ============ UTILITY ============ */
  function esc(value) {
    return String(value == null ? '' : value)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  function pad(n) { return n < 10 ? '0' + n : String(n); }
  function toISO(date) { return date.getFullYear() + '-' + pad(date.getMonth() + 1) + '-' + pad(date.getDate()); }
  function todayISO() { return toISO(new Date()); }
  function parseISO(iso) {
    var parts = String(iso || '').split('-').map(Number);
    if (parts.length !== 3 || parts.some(isNaN)) return new Date();
    return new Date(parts[0], parts[1] - 1, parts[2], 12, 0, 0);
  }
  function shiftISO(iso, days) {
    var d = parseISO(iso);
    d.setDate(d.getDate() + days);
    return toISO(d);
  }
  function dayDiff(a, b) {
    var da = parseISO(a), db = parseISO(b);
    return Math.round((Date.UTC(db.getFullYear(), db.getMonth(), db.getDate()) -
      Date.UTC(da.getFullYear(), da.getMonth(), da.getDate())) / 86400000);
  }
  function mondayOf(iso) {
    var d = parseISO(iso);
    var dow = (d.getDay() + 6) % 7; // 0 = lunedì
    return shiftISO(iso, -dow);
  }
  function fmtDate(iso, opts) {
    try {
      return new Intl.DateTimeFormat('it-IT', opts).format(parseISO(iso));
    } catch (e) {
      return iso;
    }
  }
  function fmtLong(iso) {
    var s = fmtDate(iso, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
    return s.charAt(0).toUpperCase() + s.slice(1);
  }
  function fmtShort(iso) { return fmtDate(iso, { day: 'numeric', month: 'short' }); }
  function fmtWeekday(iso) {
    var s = fmtDate(iso, { weekday: 'short' }).replace('.', '');
    return s.charAt(0).toUpperCase() + s.slice(1);
  }
  function fmtNumber(n) {
    return new Intl.NumberFormat('it-IT', { maximumFractionDigits: 1 }).format(n);
  }
  function uid(prefix) {
    return prefix + '-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 7);
  }
  function clamp(n, min, max) { return Math.max(min, Math.min(max, n)); }
  function parseReps(raw) {
    if (raw === '' || raw == null) return null;
    var n = parseInt(raw, 10);
    if (isNaN(n)) return null;
    return clamp(n, 0, 999);
  }
  function validReps(sets) {
    return (sets || []).filter(function (v) { return typeof v === 'number' && !isNaN(v); });
  }
  function sumReps(sets) {
    return validReps(sets).reduce(function (a, b) { return a + b; }, 0);
  }
  function isUniform(sets) {
    if (!sets || !sets.length) return false;
    var first = sets[0];
    if (typeof first !== 'number') return false;
    return sets.every(function (v) { return v === first; });
  }
  function formatSets(sets, separator) {
    var vals = (sets || []).map(function (v) { return typeof v === 'number' ? String(v) : '–'; });
    if (!vals.length) return '—';
    if (isUniform(sets)) return sets.length + ' × ' + sets[0];
    return vals.join(separator || ' · ');
  }
  function deepClone(obj) { return JSON.parse(JSON.stringify(obj)); }

  /* ============ STATO ============ */
  var state = null;
  var ui = {
    view: 'log',
    manualExpand: {},
    selectedTrend: null,
    historyAllOpen: true,
    historyExpanded: {},
    historySearch: '',
    editingExerciseId: null,
    confirmAction: null,
    dragId: null,
    picker: null
  };
  var toastTimer = null;

  function makeEmptyDraft(date) {
    return { date: date, editingId: null, note: '', entries: {}, simplified: [] };
  }

  function visibleExercises(s) {
    var cur = s || state;
    return cur.exercises.filter(function (ex) { return !ex.hidden && !ex._deleted; });
  }

  function activeExercises(s) {
    var cur = s || state;
    return cur.exercises.filter(function (ex) { return !ex._deleted; });
  }

  function historyWorkouts() {
    return deepClone(window.ALLENAMENTI_HISTORY || []);
  }

  function ensureDraftEntries(draft, s) {
    var current = s || state;
    if (!draft || typeof draft !== 'object' || !current) return;
    if (!draft.entries || typeof draft.entries !== 'object') draft.entries = {};
    if (typeof draft.note !== 'string') draft.note = '';
    if (!Array.isArray(draft.simplified)) draft.simplified = [];
    draft.simplified = draft.simplified.filter(function (id) {
      return current.exercises.some(function (ex) { return ex.id === id; });
    });
    if (draft.editingId && !current.workouts.some(function (w) { return w.id === draft.editingId; })) {
      draft.editingId = null;
    }
    activeExercises(current).forEach(function (ex) {
      var target = clamp(parseInt(ex.sets, 10) || 3, 1, 8);
      // Una bozza già iniziata conserva il proprio numero di serie (modificabile con il ± nella seduta)
      var arr = Array.isArray(draft.entries[ex.id])
        ? draft.entries[ex.id].slice(0, 8)
        : Array(target).fill(null);
      draft.entries[ex.id] = arr.map(function (v) {
        return typeof v === 'number' ? clamp(v, 0, 999) : null;
      });
    });
    Object.keys(draft.entries).forEach(function (key) {
      if (!activeExercises(current).some(function (ex) { return ex.id === key; })) delete draft.entries[key];
    });
  }

  function exerciseRecord(exId, s) {
    var cur = s || state;
    var max = null;
    (cur.workouts || []).forEach(function (w) {
      var vals = validReps(w.entries && w.entries[exId]);
      vals.forEach(function (v) { if (max == null || v > max) max = v; });
    });
    var ex = getExercise(exId);
    if (ex && ex.record != null && isFinite(Number(ex.record))) {
      var manual = Number(ex.record);
      if (max == null || manual > max) max = manual;
    }
    return max;
  }

  function refreshAutoRecords(s) {
    var cur = s || state;
    (cur.exercises || []).concat(cur.archived || []).forEach(function (ex) {
      var computed = null;
      (cur.workouts || []).forEach(function (w) {
        var vals = validReps(w.entries && w.entries[ex.id]);
        vals.forEach(function (v) { if (computed == null || v > computed) computed = v; });
      });
      if (computed != null && (ex.record == null || computed > Number(ex.record))) ex.record = computed;
    });
  }

  function draftFor(date) {
    if (!state.drafts[date]) {
      var d = makeEmptyDraft(date);
      // Se esiste già una seduta in questa data, la carica per modificarla
      var existing = state.workouts
        .filter(function (w) { return w.date === date; })
        .sort(function (a, b) { return (b.createdAt || 0) - (a.createdAt || 0); })[0];
      if (existing) {
        d.editingId = existing.id;
        d.note = existing.note || '';
        d.entries = deepClone(existing.entries || {});
        d.simplified = Array.isArray(existing.simplified) ? existing.simplified.slice() : [];
      }
      state.drafts[date] = d;
    }
    ensureDraftEntries(state.drafts[date]);
    return state.drafts[date];
  }

  function defaultState() {
    var today = todayISO();
    var s = {
      version: 1,
      exercises: deepClone(DATA.DEFAULT_EXERCISES),
      archived: [],
      workouts: historyWorkouts(),
      drafts: {},
      historyImported: true
    };
    s.drafts[today] = makeEmptyDraft(today);
    ensureDraftEntries(s.drafts[today], s);
    return s;
  }

  function normalizeState(raw) {
    var base = defaultState();
    if (!raw || typeof raw !== 'object') return base;
    var s = {
      version: 1,
      exercises: Array.isArray(raw.exercises) && raw.exercises.length ? raw.exercises.map(function (ex, i) {
        var rec = parseInt(ex.record, 10);
        return {
          id: String(ex.id || uid('ex')),
          name: String(ex.name || 'Esercizio ' + (i + 1)).slice(0, 80),
          sets: clamp(parseInt(ex.sets, 10) || 3, 1, 8),
          guide: String(ex.guide || 'generic'),
          muscles: String(ex.muscles || ''),
          intro: String(ex.intro || ''),
          tips: Array.isArray(ex.tips) ? ex.tips.map(String) : [],
          errors: Array.isArray(ex.errors) ? ex.errors.map(String) : [],
          unit: ex.unit === 's' ? 's' : '',
          hidden: !!ex.hidden,
          showSimplified: ex.showSimplified !== false,
          showRecord: ex.showRecord !== false,
          record: (isFinite(rec) && rec >= 0) ? rec : null,
          images: Array.isArray(ex.images) ? ex.images.map(String).filter(Boolean) : []
        };
      }) : base.exercises,
      archived: Array.isArray(raw.archived) ? raw.archived.map(function (ex, i) {
        var rec = parseInt(ex.record, 10);
        return {
          id: String(ex.id || uid('ex')),
          name: String(ex.name || 'Esercizio ' + (i + 1)).slice(0, 80),
          sets: clamp(parseInt(ex.sets, 10) || 3, 1, 8),
          guide: String(ex.guide || 'generic'),
          muscles: String(ex.muscles || ''),
          intro: String(ex.intro || ''),
          tips: Array.isArray(ex.tips) ? ex.tips.map(String) : [],
          errors: Array.isArray(ex.errors) ? ex.errors.map(String) : [],
          unit: ex.unit === 's' ? 's' : '',
          hidden: !!ex.hidden,
          showSimplified: ex.showSimplified !== false,
          showRecord: ex.showRecord !== false,
          record: (isFinite(rec) && rec >= 0) ? rec : null,
          images: Array.isArray(ex.images) ? ex.images.map(String).filter(Boolean) : [],
          _deleted: true
        };
      }) : [],
      workouts: (Array.isArray(raw.workouts) ? raw.workouts.filter(function (w) {
        return w && typeof w.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(w.date);
      }).map(function (w) {
        return {
          id: String(w.id || uid('w')),
          date: w.date,
          note: String(w.note || ''),
          entries: w.entries && typeof w.entries === 'object' ? w.entries : {},
          simplified: Array.isArray(w.simplified) ? w.simplified.filter(function (x) { return typeof x === 'string'; }) : [],
          createdAt: typeof w.createdAt === 'number' ? w.createdAt : Date.now(),
          updatedAt: typeof w.updatedAt === 'number' ? w.updatedAt : Date.now()
        };
      }) : []),
      drafts: raw.drafts && typeof raw.drafts === 'object' ? raw.drafts : {},
      historyImported: true
    };
    // Dati storici inclusi nell'app: aggiunti solo alla prima apertura (o se mancano del tutto)
    if (!raw.historyImported) {
      var existingDates = {};
      s.workouts.forEach(function (w) { existingDates[w.date] = true; });
      historyWorkouts().forEach(function (h) {
        if (!existingDates[h.date]) {
          s.workouts.push(h);
          existingDates[h.date] = true;
        }
      });
    }
    Object.keys(s.drafts).forEach(function (date) { ensureDraftEntries(s.drafts[date], s); });
    return s;
  }

  function loadState() {
    try {
      var raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return defaultState();
      return normalizeState(JSON.parse(raw));
    } catch (err) {
      console.warn('Lettura dati fallita:', err);
      return defaultState();
    }
  }

  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
      return true;
    } catch (err) {
      console.warn('Salvataggio fallito:', err);
      toast('Impossibile salvare: spazio esaurito o storage bloccato');
      return false;
    }
  }

  function toast(msg) {
    var el = $('#toast');
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.classList.remove('show'); }, 2600);
  }

  /* ============ MODAL ============ */
  function openModal(id) {
    var el = document.getElementById(id);
    if (!el) return;
    el.classList.add('open');
    el.setAttribute('aria-hidden', 'false');
    document.body.style.overflow = 'hidden';
  }
  function closeModal(id) {
    var el = document.getElementById(id);
    if (!el) return;
    el.classList.remove('open');
    el.setAttribute('aria-hidden', 'true');
    if (!$$('.modal-overlay.open').length) document.body.style.overflow = '';
    if (id === 'pickerOverlay') ui.picker = null;
  }
  function closeAllModals() {
    $$('.modal-overlay.open').forEach(function (el) {
      el.classList.remove('open');
      el.setAttribute('aria-hidden', 'true');
    });
    document.body.style.overflow = '';
  }
  function confirmDialog(title, text, onConfirm) {
    $('#confirmTitle').textContent = title;
    $('#confirmText').textContent = text;
    ui.confirmAction = onConfirm;
    openModal('confirmOverlay');
  }

  /* ============ NAVIGAZIONE ============ */
  function setView(view) {
    ui.view = view;
    $$('.view').forEach(function (el) { el.classList.toggle('active', el.dataset.view === view); });
    $$('.nav-btn').forEach(function (btn) { btn.classList.toggle('active', btn.dataset.target === view); });
    renderAll();
    window.scrollTo(0, 0);
  }

  /* ============ RENDER: SEZIONE 1 (ALLENAMENTO) ============ */
  function getExercise(id) {
    return state.exercises.find(function (ex) { return ex.id === id; }) ||
      state.archived.find(function (ex) { return ex.id === id; });
  }

  function exUnit(exId) {
    var ex = getExercise(exId);
    return ex && ex.unit === 's' ? 's' : 'rip.';
  }

  function exTotalHtml(sets, exId) {
    var vals = validReps(sets);
    if (!vals.length) return '';
    return '<span class="ex-total">Totale ' + sumReps(sets) + ' ' + exUnit(exId) + '</span>';
  }

  function renderExRow(ex, index, draft) {
    var sets = draft.entries[ex.id] || [];
    var uniform = isUniform(sets);
    var compact = uniform && !ui.manualExpand[ex.id];
    ui.manualExpand[ex.id] = !compact; // una riga espansa si compatte appena tutte le serie diventano uguali
    var filled = validReps(sets).length > 0;
    var simplified = Array.isArray(draft.simplified) && draft.simplified.indexOf(ex.id) !== -1;
    var unit = exUnit(ex.id);
    var rec = (ex.showRecord !== false) ? exerciseRecord(ex.id) : null;
    var body = '';

    if (compact) {
      body = '<div class="compact-set">' +
        '<span class="compact-mul">' + sets.length + ' ×</span>' +
        '<button type="button" class="value-btn' + (typeof sets[0] !== 'number' ? ' empty' : '') + '" ' +
        'data-pick="' + esc(ex.id) + '" data-idx="0" data-all="1" aria-label="' + (unit === 's' ? 'Secondi' : 'Ripetizioni') + ' per serie di ' + esc(ex.name) + '">' +
        (typeof sets[0] === 'number' ? sets[0] : '–') + '</button>' +
        (unit === 's' ? '<span class="unit-tag">s</span>' : '') +
        '</div>' +
        '<button type="button" class="expand-btn" data-expand="' + esc(ex.id) + '">Modifica serie</button>';
    } else {
      body = '<div class="rep-grid">' + sets.map(function (val, idx) {
        return '<div class="rep-item">' +
          '<label>S' + (idx + 1) + '</label>' +
          '<button type="button" class="value-btn' + (typeof val !== 'number' ? ' empty' : '') + '" ' +
          'data-pick="' + esc(ex.id) + '" data-idx="' + idx + '" data-all="0" aria-label="Serie ' + (idx + 1) + ' di ' + esc(ex.name) + '">' +
          (typeof val === 'number' ? val : '–') + '</button>' +
          (unit === 's' ? '<span class="rep-unit">s</span>' : '') +
          '</div>';
      }).join('') + '</div>';
    }

    var stepper = '<div class="sets-stepper" aria-label="Numero di serie per ' + esc(ex.name) + '">' +
      '<button type="button" class="stepper-btn" data-step="-1" data-ex="' + esc(ex.id) + '" ' +
      (sets.length <= 1 ? 'disabled' : '') + ' aria-label="Meno serie">−</button>' +
      '<span class="stepper-val">' + sets.length + ' serie</span>' +
      '<button type="button" class="stepper-btn" data-step="1" data-ex="' + esc(ex.id) + '" ' +
      (sets.length >= 8 ? 'disabled' : '') + ' aria-label="Più serie">+</button>' +
      '</div>';

    var footerRight = compact ? '' : (uniform ? '<button type="button" class="expand-btn" data-expand="' + esc(ex.id) + '">Compatta in ' + sets.length + ' × ' + sets[0] + '</button>' : '');

    return '<div class="ex-row' + (filled ? ' filled' : '') + '" data-row="' + esc(ex.id) + '">' +
      '<div class="ex-row-head">' +
        '<span class="ex-index">' + (index + 1) + '</span>' +
        '<div class="ex-title-wrap">' +
          '<div class="ex-name-row"><div class="ex-name">' + esc(ex.name) + '</div>' +
          (rec != null ? '<span class="record-badge" title="Record personale">Record ' + rec + '</span>' : '') +
          '</div>' +
          (ex.muscles ? '<div class="ex-sub">' + esc(ex.muscles) + '</div>' : '') +
        '</div>' +
        (ex.showSimplified !== false ? '<button type="button" class="simp-btn' + (simplified ? ' active' : '') + '" data-simplify="' + esc(ex.id) + '" ' +
          'title="Segna esecuzione semplificata" aria-pressed="' + simplified + '" aria-label="Esecuzione semplificata per ' + esc(ex.name) + '">S</button>' : '') +
        '<button type="button" class="info-btn" data-guide="' + esc(ex.id) + '" title="Guida tecnica" aria-label="Guida tecnica per ' + esc(ex.name) + '">i</button>' +
      '</div>' +
      '<div class="ex-body">' + body + stepper + '</div>' +
      '<div class="ex-footer">' + footerRight + exTotalHtml(sets, ex.id) + '</div>' +
      '</div>';
  }

  function renderLog() {
    var date = state.uiDate || todayISO();
    var draft = draftFor(date);
    var dateInput = $('#workoutDate');
    if (dateInput.value !== date) dateInput.value = date;

    var sameDay = state.workouts.filter(function (w) { return w.date === date; })
      .sort(function (a, b) { return (b.createdAt || 0) - (a.createdAt || 0); });
    var editing = draft.editingId ? state.workouts.find(function (w) { return w.id === draft.editingId; }) : null;

    var meta = [];
    if (sameDay.length) {
      meta.push('<span class="meta-pill' + (editing ? ' ok' : '') + '">' +
        (editing ? '✓ Stai aggiornando la seduta del ' + fmtShort(date) : sameDay.length + ' sedut' + (sameDay.length === 1 ? 'a' : 'e') + ' già registrate in questa data') +
        '</span>');
    }
    if (sameDay.length > 1 || editing) {
      meta.push('<span>' + fmtLong(date) + '</span>');
    }
    $('#workoutDateMeta').innerHTML = meta.join('');

    var actions = [];
    if (editing) {
      actions.push('<button type="button" class="btn-ghost small" id="btnNewWorkout">+ Nuova seduta in questa data</button>');
    }
    var last = sortedWorkoutsAsc().slice(-1)[0];
    if (last && !editing) {
      actions.push('<button type="button" class="btn-ghost small" id="btnCopyLast">Copia dall\'ultima seduta (' + fmtShort(last.date) + ')</button>');
    }
    $('#workoutDateActions').innerHTML = actions.join('');

    var logExercises = visibleExercises();
    $('#logExerciseCount').textContent = logExercises.length;

    // box annotazione allenamento precedente
    var prevBox = '';
    var prev = sortedWorkoutsAsc().filter(function (w) { return w.date < date || (w.date === date && w.id !== draft.editingId); }).slice(-1)[0];
    if (prev && prev.note) {
      prevBox = '<div class="card prev-note-card"><p class="eyebrow">Nota allenamento precedente</p>' +
        '<div class="prev-note-meta">' + esc(fmtLong(prev.date)) + '</div>' +
        '<div class="prev-note-text">' + esc(prev.note) + '</div></div>';
    }
    $('#prevNoteBox').innerHTML = prevBox;

    $('#exerciseLogList').innerHTML = logExercises.length
      ? logExercises.map(function (ex, i) { return renderExRow(ex, i, draft); }).join('')
      : '<div class="card empty-state"><h2>Nessun esercizio</h2><p>Aggiungi o mostra un esercizio nella sezione Esercizi.</p><button type="button" class="btn-primary" data-go="exercises">Vai agli esercizi</button></div>';

    var note = $('#workoutNote');
    if (note.value !== draft.note) note.value = draft.note;
    $('#saveBtnLabel').textContent = editing ? 'Aggiorna allenamento' : 'Salva allenamento';
  }

  function updateRowTotals(exId) {
    var draft = draftFor(state.uiDate || todayISO());
    var sets = draft.entries[exId] || [];
    var row = $('[data-row="' + CSS.escape(exId) + '"]');
    if (!row) return;
    row.classList.toggle('filled', validReps(sets).length > 0);
    var total = row.querySelector('.ex-total');
    if (total) total.textContent = validReps(sets).length ? 'Totale ' + sumReps(sets) + ' ' + exUnit(exId) : '';
    var compact = isUniform(sets) && !ui.manualExpand[exId];
    var collapseBtn = row.querySelector('[data-expand]');
    if (!compact && isUniform(sets) && collapseBtn) {
      collapseBtn.textContent = 'Compatta in ' + sets.length + ' × ' + sets[0];
    }
  }

  function handleRepInput(exId, idx, raw, isAll) {
    var draft = draftFor(state.uiDate || todayISO());
    var sets = draft.entries[exId];
    if (!sets) return;
    var value = parseReps(raw);
    if (isAll) {
      for (var i = 0; i < sets.length; i++) sets[i] = value;
      saveState();
      renderLog();
      $('#saveFeedback').textContent = '';
      return;
    }
    sets[idx] = value;
    saveState();
    if (isUniform(sets) && ui.manualExpand[exId]) {
      ui.manualExpand[exId] = false;
      renderLog();
    } else {
      renderLog();
    }
    $('#saveFeedback').textContent = '';
  }

  function openRepPicker(exId, idx, isAll) {
    var draft = draftFor(state.uiDate || todayISO());
    var sets = draft.entries[exId];
    if (!sets) return;
    var ex = getExercise(exId);
    var current = (isAll ? sets[0] : sets[idx]);
    if (typeof current !== 'number') current = 0;
    var maxVal = (ex && ex.unit === 's') ? 300 : 50;
    ui.picker = { exId: exId, idx: idx, isAll: isAll, value: clamp(current, 0, maxVal), maxVal: maxVal };
    $('#pickerEyebrow').textContent = ex ? ex.name : 'Esercizio';
    $('#pickerTitle').textContent = isAll ? ((ex && ex.unit === 's') ? 'Secondi per serie' : 'Ripetizioni per serie') : ('Serie ' + (idx + 1));
    var wheel = $('#repWheel');
    wheel.innerHTML = '';
    for (var v = 0; v <= maxVal; v++) {
      var item = document.createElement('button');
      item.type = 'button';
      item.className = 'wheel-item' + (v === ui.picker.value ? ' selected' : '');
      item.dataset.val = String(v);
      item.textContent = String(v);
      wheel.appendChild(item);
    }
    openModal('pickerOverlay');
    requestAnimationFrame(function () { scrollWheelTo(ui.picker.value, false); });
  }

  function scrollWheelTo(val, smooth) {
    var wheel = $('#repWheel');
    if (!wheel) return;
    var top = val * 44; // 44px per item, padding-top 88px centers first item
    wheel.scrollTo({ top: top, behavior: smooth ? 'smooth' : 'auto' });
    wheel.querySelectorAll('.wheel-item').forEach(function (el) {
      el.classList.toggle('selected', parseInt(el.dataset.val, 10) === val);
    });
  }

  function syncWheelSelection() {
    var wheel = $('#repWheel');
    if (!wheel || !ui.picker) return;
    var val = Math.round(wheel.scrollTop / 44);
    var max = wheel.querySelectorAll('.wheel-item').length - 1;
    val = clamp(val, 0, max);
    ui.picker.value = val;
    wheel.querySelectorAll('.wheel-item').forEach(function (el) {
      el.classList.toggle('selected', parseInt(el.dataset.val, 10) === val);
    });
  }

  function changeSetCount(exId, delta) {
    var draft = draftFor(state.uiDate || todayISO());
    var sets = draft.entries[exId];
    if (!sets) return;
    var next = clamp(sets.length + delta, 1, 8);
    if (next === sets.length) return;
    if (next > sets.length) {
      var append = isUniform(sets) ? sets[0] : null;
      while (sets.length < next) sets.push(append);
    } else {
      sets.length = next;
    }
    saveState();
    renderLog();
  }

  function saveWorkout() {
    var date = state.uiDate || todayISO();
    var draft = draftFor(date);
    var entries = {};
    var any = false;
    visibleExercises().forEach(function (ex) {
      var sets = (draft.entries[ex.id] || []).map(function (v) {
        return typeof v === 'number' ? v : null;
      });
      if (validReps(sets).length) {
        entries[ex.id] = sets;
        any = true;
      }
    });
    // preserva voci di esercizi eliminati/nascosti quando si modifica una seduta esistente
    var existingWorkout = draft.editingId ? state.workouts.find(function (w) { return w.id === draft.editingId; }) : null;
    if (existingWorkout && existingWorkout.entries) {
      Object.keys(existingWorkout.entries).forEach(function (exId) {
        if (entries[exId]) return;
        var ex = getExercise(exId);
        if (!ex || ex._deleted || ex.hidden) {
          entries[exId] = existingWorkout.entries[exId];
          any = true;
        }
      });
    }
    if (!any) {
      $('#saveFeedback').textContent = 'Inserisci almeno una ripetizione prima di salvare.';
      $('#saveFeedback').classList.add('error');
      return;
    }
    var now = Date.now();
    var editing = draft.editingId ? state.workouts.find(function (w) { return w.id === draft.editingId; }) : null;
    var simplified = (draft.simplified || []).filter(function (id) {
      return Object.prototype.hasOwnProperty.call(entries, id);
    });
    if (editing) {
      editing.date = date;
      editing.note = draft.note.trim();
      editing.entries = entries;
      editing.simplified = simplified;
      editing.updatedAt = now;
    } else {
      var workout = {
        id: uid('w'),
        date: date,
        note: draft.note.trim(),
        entries: entries,
        simplified: simplified,
        createdAt: now,
        updatedAt: now
      };
      state.workouts.push(workout);
      draft.editingId = workout.id;
    }
    refreshAutoRecords();
    saveState();
    $('#saveFeedback').classList.remove('error');
    $('#saveFeedback').textContent = editing ? 'Allenamento aggiornato ✓' : 'Allenamento salvato ✓';
    toast(editing ? 'Allenamento aggiornato' : 'Allenamento salvato');
    renderAll();
  }

  /* ============ RENDER: GUIDA TECNICA ============ */
    function openGuide(exId) {
    var ex = getExercise(exId);
    if (!ex) return;
    $('#guideTitle').textContent = ex.name;
    $('#guideMuscles').textContent = ex.muscles || 'Esercizio a corpo libero';
    $('#guideIntro').textContent = ex.intro || 'Esegui il movimento in modo controllato, mantenendo la postura stabile e respirando regolarmente.';
    var imgs = Array.isArray(ex.images) ? ex.images.filter(Boolean) : [];
    if (imgs.length) {
      $('#guideFigure').innerHTML = '<div class="guide-photos">' + imgs.map(function (src, i) {
        return '<img src="' + esc(src) + '" alt="' + esc(ex.name) + ' immagine ' + (i + 1) + '" loading="lazy" />';
      }).join('') + '</div>';
      var caps = $('#guideFigure').parentNode.querySelector('.guide-captions');
      if (caps) caps.style.display = 'none';
    } else {
      $('#guideFigure').innerHTML = DATA.getIllustration(ex.guide);
      var caps2 = $('#guideFigure').parentNode.querySelector('.guide-captions');
      if (caps2) caps2.style.display = '';
    }
    var tips = (ex.tips && ex.tips.length) ? ex.tips : [
      'Riscalda adeguatamente spalle, polsi e caviglie prima di iniziare.',
      'Mantieni il controllo del movimento sia in salita sia in discesa.',
      'Fermati se avverti dolore acuto alle articolazioni: adatta l\'esercizio o riduci l\'ampiezza.'
    ];
    $('#guideTips').innerHTML = tips.map(function (t) { return '<li>' + esc(t) + '</li>'; }).join('');
    var errors = (ex.errors && ex.errors.length) ? ex.errors : [];
    $('#guideErrors').innerHTML = errors.length
      ? errors.map(function (t) { return '<li>' + esc(t) + '</li>'; }).join('')
      : '<li>Evitare movimenti bruschi, compensazioni con la schiena e ripetizioni eseguite senza controllo.</li>';
    openModal('guideOverlay');
  }

  /* ============ CALCOLI DASHBOARD ============ */
  function sortedWorkoutsAsc() {
    return state.workouts.slice().sort(function (a, b) {
      if (a.date !== b.date) return a.date < b.date ? -1 : 1;
      return (a.createdAt || 0) - (b.createdAt || 0);
    });
  }

  function metricFor(exId, workout) {
    var sets = workout.entries && workout.entries[exId];
    var vals = validReps(sets);
    if (!vals.length) return null;
    return {
      total: vals.reduce(function (a, b) { return a + b; }, 0),
      max: Math.max.apply(null, vals),
      count: vals.length,
      sets: sets,
      formatted: formatSets(sets) + (exUnit(exId) === 's' ? ' s' : ''),
      simplified: Array.isArray(workout.simplified) && workout.simplified.indexOf(exId) !== -1
    };
  }

  function exerciseSeries(exId) {
    return sortedWorkoutsAsc().map(function (w) {
      var m = metricFor(exId, w);
      return m ? {
        date: w.date, total: m.total, max: m.max,
        formatted: m.formatted, simplified: m.simplified
      } : null;
    }).filter(Boolean);
  }

  function sparklineSvg(values, color) {
    var w = 74, h = 28, pad = 3;
    if (values.length < 2) {
      return '<svg class="sparkline" viewBox="0 0 ' + w + ' ' + h + '" aria-hidden="true">' +
        '<line x1="3" y1="14" x2="71" y2="14" stroke="#d6dfd2" stroke-width="2" stroke-linecap="round"/></svg>';
    }
    var min = Math.min.apply(null, values), max = Math.max.apply(null, values);
    var span = max - min || 1;
    var pts = values.map(function (v, i) {
      var x = pad + (i / (values.length - 1)) * (w - pad * 2);
      var y = h - pad - ((v - min) / span) * (h - pad * 2);
      return x.toFixed(1) + ',' + y.toFixed(1);
    });
    var last = pts[pts.length - 1].split(',');
    return '<svg class="sparkline" viewBox="0 0 ' + w + ' ' + h + '" aria-hidden="true">' +
      '<polyline points="' + pts.join(' ') + '" fill="none" stroke="' + (color || '#3f6b3a') +
      '" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>' +
      '<circle cx="' + last[0] + '" cy="' + last[1] + '" r="2.8" fill="' + (color || '#3f6b3a') + '"/>' +
      '</svg>';
  }

  function lineChartSvg(points, opts) {
    opts = opts || {};
    var h = 170, left = 36, right = 16, top = 18, bottom = 30;
    var minW = 560;
    var step = points.length > 18 ? 34 : (points.length > 10 ? 44 : 60);
    var w = Math.max(minW, left + right + Math.max(1, points.length - 1) * step);
    var innerW = w - left - right, innerH = h - top - bottom;
    var vals = points.map(function (p) { return p.value; });
    var min = Math.min.apply(null, vals), max = Math.max.apply(null, vals);
    var lo = Math.max(0, min - Math.max(2, Math.round((max - min) * 0.25)));
    var hi = max + Math.max(2, Math.round((max - min) * 0.25));
    if (hi === lo) hi = lo + 5;
    function xAt(i) { return points.length === 1 ? left + innerW / 2 : left + (i / (points.length - 1)) * innerW; }
    function yAt(v) { return top + innerH - ((v - lo) / (hi - lo)) * innerH; }

    var grid = [0, 0.5, 1].map(function (t) {
      var y = top + t * innerH;
      var label = Math.round(hi - t * (hi - lo));
      return '<line x1="' + left + '" y1="' + y + '" x2="' + (w - right) + '" y2="' + y +
        '" stroke="#e6ece2" stroke-width="1"/>' +
        '<text x="' + (left - 6) + '" y="' + (y + 4) + '" text-anchor="end" font-size="10" fill="#849282">' + label + '</text>';
    }).join('');

    var path = points.map(function (p, i) {
      return (i ? 'L' : 'M') + xAt(i).toFixed(1) + ',' + yAt(p.value).toFixed(1);
    }).join(' ');

    var every = points.length > 24 ? 3 : (points.length > 14 ? 2 : 1);
    var dots = points.map(function (p, i) {
      var x = xAt(i), y = yAt(p.value);
      var showLabel = i === 0 || i === points.length - 1 || i % every === 0;
      return '<circle cx="' + x.toFixed(1) + '" cy="' + y.toFixed(1) + '" r="3.8" fill="#fff" stroke="#3f6b3a" stroke-width="2">' +
        '<title>' + esc(fmtShort(p.date)) + ': ' + p.value + '</title></circle>' +
        (showLabel ? '<text x="' + x.toFixed(1) + '" y="' + (y - 8).toFixed(1) + '" text-anchor="middle" font-size="9" font-weight="700" fill="#3f6b3a">' + p.value + '</text>' : '') +
        (showLabel ? '<text x="' + x.toFixed(1) + '" y="' + (h - 6) + '" text-anchor="middle" font-size="9" fill="#849282">' + esc(fmtShort(p.date)) + '</text>' : '');
    }).join('');

    return '<svg viewBox="0 0 ' + w + ' ' + h + '" style="min-width:' + w + 'px;width:' + w + 'px;height:' + h + 'px" role="img" aria-label="' + esc(opts.label || 'Andamento') + '">' +
      grid +
      (opts.target ? '<line x1="' + left + '" y1="' + yAt(opts.target) + '" x2="' + (w - right) + '" y2="' + yAt(opts.target) +
        '" stroke="#d97b36" stroke-width="1.5" stroke-dasharray="5 4"/>' : '') +
      '<path d="' + path + '" fill="none" stroke="#3f6b3a" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>' +
      dots + '</svg>';
  }

  function deltaBadge(delta, withSign) {
    if (delta == null) return '<span class="delta none">—</span>';
    if (delta > 0) return '<span class="delta up">↑ +' + delta + '</span>';
    if (delta < 0) return '<span class="delta down">↓ ' + delta + '</span>';
    return '<span class="delta flat">' + (withSign ? '=' : '= 0') + '</span>';
  }

  function renderDashboard() {
    var workouts = sortedWorkoutsAsc();
    var hasData = workouts.length > 0;
    $('#dashboardEmpty').classList.toggle('hidden', hasData);
    $('#dashboardContent').classList.toggle('hidden', !hasData);
    if (!hasData) {
      $('#headerStreak').textContent = '';
      return;
    }

    var totalSets = 0, totalReps = 0;
    workouts.forEach(function (w) {
      Object.keys(w.entries || {}).forEach(function (exId) {
        var sets = w.entries[exId];
        totalSets += validReps(sets).length;
        totalReps += sumReps(sets);
      });
    });

    var today = todayISO();
    var thisMonday = mondayOf(today);
    var weeks = [];
    for (var i = 7; i >= 0; i--) {
      var start = shiftISO(thisMonday, -i * 7);
      var count = workouts.filter(function (w) {
        return mondayOf(w.date) === start;
      }).length;
      weeks.push({ start: start, count: count });
    }
    var thisWeekCount = weeks[weeks.length - 1].count;
    var last4 = weeks.slice(-4).reduce(function (a, w) { return a + w.count; }, 0) / 4;

    $('#headerStreak').textContent = thisWeekCount + '/3 sett.';
    $('#dashboardPeriod').textContent = 'Dal ' + fmtShort(workouts[0].date) + ' al ' + fmtShort(workouts[workouts.length - 1].date);

    $('#kpiGrid').innerHTML =
      '<div class="kpi accent"><div class="kpi-label">Allenamenti</div><div class="kpi-val">' + workouts.length + '</div><div class="kpi-foot">' + thisWeekCount + ' questa settimana</div></div>' +
      '<div class="kpi"><div class="kpi-label">Serie totali</div><div class="kpi-val">' + totalSets + '</div><div class="kpi-foot">' + fmtNumber(totalSets / workouts.length) + ' per seduta</div></div>' +
      '<div class="kpi"><div class="kpi-label">Ripetizioni totali</div><div class="kpi-val">' + totalReps + '</div><div class="kpi-foot">' + fmtNumber(totalReps / Math.max(1, totalSets)) + ' media per serie</div></div>' +
      '<div class="kpi"><div class="kpi-label">Media settimanale</div><div class="kpi-val">' + fmtNumber(last4) + ' <small>/ sett</small></div><div class="kpi-foot">Ultime 4 settimane</div></div>';

    /* Frequenza */
    var goalPill = $('#goalPill');
    goalPill.textContent = thisWeekCount >= 3 ? 'Obiettivo raggiunto ✓' : 'Mancano ' + (3 - thisWeekCount);
    goalPill.className = 'goal-pill ' + (thisWeekCount >= 3 ? 'met' : 'miss');

    var dots = '';
    for (var d = 1; d <= 3; d++) {
      dots += '<span class="week-dot' + (d <= thisWeekCount ? ' done' : '') + '">' + (d <= thisWeekCount ? '✓' : d) + '</span>';
    }
    $('#frequencySummary').innerHTML =
      '<div class="week-progress"><div class="week-dots">' + dots + '</div>' +
      '<div class="week-copy"><strong>' + thisWeekCount + ' / 3 questa settimana</strong>' +
      '<span>Settimana del ' + fmtShort(thisMonday) + '</span></div></div>';

    // Tutte le settimane dalla prima registrazione alla settimana corrente (scrollabile)
    var firstMonday = mondayOf(workouts[0].date);
    var allWeeks = [];
    for (var ws = firstMonday; ws <= thisMonday; ws = shiftISO(ws, 7)) {
      var wcount = workouts.filter(function (w) { return mondayOf(w.date) === ws; }).length;
      allWeeks.push({ start: ws, count: wcount });
      if (allWeeks.length > 120) break;
    }
    var maxBar = Math.max(4, Math.max.apply(null, allWeeks.map(function (w) { return w.count; })));
    var chartH = 150, plotL = 18, plotR = 12, plotTop = 14, plotBase = 118;
    var colW = 44;
    var chartW = Math.max(560, plotL + plotR + allWeeks.length * colW);
    var targetY = plotBase - (3 / maxBar) * (plotBase - plotTop);
    var bars = allWeeks.map(function (w, idx) {
      var bh = (w.count / maxBar) * (plotBase - plotTop);
      var x = plotL + idx * colW + colW * 0.2;
      var bw = colW * 0.6;
      var isCurrent = w.start === thisMonday;
      return '<rect x="' + x.toFixed(1) + '" y="' + (plotBase - bh).toFixed(1) + '" width="' + bw.toFixed(1) +
        '" height="' + Math.max(2, bh).toFixed(1) + '" rx="5" fill="' + (w.count >= 3 ? '#3f6b3a' : (isCurrent ? '#d97b36' : '#b7cdb2')) + '">' +
        '<title>' + fmtShort(w.start) + ': ' + w.count + ' allenamenti</title></rect>' +
        '<text x="' + (x + bw / 2).toFixed(1) + '" y="' + (plotBase - bh - 6).toFixed(1) + '" text-anchor="middle" font-size="10" font-weight="700" fill="#213024">' + (w.count || '') + '</text>' +
        '<text x="' + (x + bw / 2).toFixed(1) + '" y="' + (chartH - 8) + '" text-anchor="middle" font-size="9" fill="#849282">' +
        (isCurrent ? 'Ora' : fmtShort(w.start)) + '</text>';
    }).join('');
    $('#weeklyChart').innerHTML = '<div class="chart-scroll"><svg viewBox="0 0 ' + chartW + ' ' + chartH + '" style="min-width:' + chartW + 'px;width:' + chartW + 'px;height:160px" role="img" aria-label="Allenamenti per settimana">' +
      '<line x1="' + plotL + '" y1="' + plotBase + '" x2="' + (chartW - plotR) + '" y2="' + plotBase + '" stroke="#dce4d8" stroke-width="1"/>' +
      '<line x1="' + plotL + '" y1="' + targetY.toFixed(1) + '" x2="' + (chartW - plotR) + '" y2="' + targetY.toFixed(1) + '" stroke="#d97b36" stroke-width="1.4" stroke-dasharray="5 4"/>' +
      bars + '</svg></div>';

    var gaps = [];
    var distinctDates = [];
    workouts.forEach(function (w) {
      if (distinctDates[distinctDates.length - 1] !== w.date) distinctDates.push(w.date);
    });
    for (var g = 1; g < distinctDates.length; g++) {
      gaps.push(dayDiff(distinctDates[g - 1], distinctDates[g]));
    }
    var avgGap = gaps.length ? gaps.reduce(function (a, b) { return a + b; }, 0) / gaps.length : null;
    var weeksAtGoal = weeks.filter(function (w) { return w.count >= 3; }).length;
    var daysSinceLast = dayDiff(workouts[workouts.length - 1].date, today);
    $('#gapSummary').innerHTML =
      '<div class="gap-box"><strong>' + (avgGap != null ? fmtNumber(avgGap) + ' giorni' : '—') + '</strong><span>Media tra due allenamenti (idealmente ~2,3)</span></div>' +
      '<div class="gap-box"><strong>' + weeksAtGoal + ' / 8 sett.</strong><span>Impegni da 3 allenamenti raggiunti</span></div>' +
      '<div class="gap-box"><strong>' + (daysSinceLast === 0 ? 'Oggi' : daysSinceLast + ' giorni fa') + '</strong><span>Ultimo allenamento</span></div>' +
      '<div class="gap-box"><strong>' + distinctDates.length + '</strong><span>Giornate diverse registrate</span></div>';

    /* Andamento esercizi (include anche eliminati se hanno dati) */
    var trendSource = activeExercises().concat((state.archived || []).filter(function (ax) {
      return !activeExercises().some(function (ex) { return ex.id === ax.id; });
    }));
    var trendData = trendSource.map(function (ex) {
      var series = exerciseSeries(ex.id);
      var last = series[series.length - 1] || null;
      var prev = series[series.length - 2] || null;
      return {
        ex: ex,
        series: series,
        last: last,
        delta: last && prev ? last.total - prev.total : null,
        maxDelta: last && prev ? last.max - prev.max : null
      };
    }).filter(function (t) { return !t.ex._deleted || t.series.length > 0; });
    if (!ui.selectedTrend || !trendData.some(function (t) { return t.ex.id === ui.selectedTrend; })) {
      var firstWithData = trendData.find(function (t) { return t.series.length; });
      ui.selectedTrend = firstWithData ? firstWithData.ex.id : (trendData[0] && trendData[0].ex.id);
    }
    var selected = trendData.find(function (t) { return t.ex.id === ui.selectedTrend; });

    $('#trendChips').innerHTML = trendData.map(function (t) {
      return '<button type="button" class="chip' + (t.ex.id === ui.selectedTrend ? ' active' : '') +
        '" data-trend="' + esc(t.ex.id) + '">' + esc(t.ex.name) + (t.ex._deleted ? ' (elim.)' : '') + '</button>';
    }).join('');

    if (selected) {
      var unit = exUnit(selected.ex.id);
      var pts = selected.series.map(function (s) { return { date: s.date, value: s.total }; });
      var best = selected.series.reduce(function (a, b) { return (!a || b.total > a.total) ? b : a; }, null);
      var bestMax = selected.series.reduce(function (a, b) { return Math.max(a, b.max); }, 0);
      var avgTotal = selected.series.reduce(function (a, b) { return a + b.total; }, 0) / selected.series.length;
      $('#trendDetail').innerHTML = '<div class="trend-detail-card">' +
        '<div class="trend-detail-head"><h3>' + esc(selected.ex.name) + '</h3>' + deltaBadge(selected.delta) + '</div>' +
        (pts.length > 1
          ? '<div class="chart-scroll">' + lineChartSvg(pts, { label: 'Andamento totale ' + unit + ' per ' + selected.ex.name, scroll: true }) + '</div>'
          : '<p class="card-sub">Registra almeno due sedute con questo esercizio per vedere il grafico di andamento.</p>') +
        '<div class="trend-detail-stats">' +
        '<span>Sedute: <b>' + selected.series.length + '</b></span>' +
        '<span>Miglior seduta: <b>' + (best ? best.total + ' ' + unit + ' (' + fmtShort(best.date) + ')' : '—') + '</b></span>' +
        '<span>Miglior serie: <b>' + bestMax + '</b></span>' +
        '<span>Media a seduta: <b>' + fmtNumber(avgTotal) + '</b></span>' +
        (selected.last ? '<span>Ultima: <b>' + selected.last.formatted + '</b>' +
          (selected.last.simplified ? ' <span class="simp-tag">semplificato</span>' : '') + '</span>' : '') +
        '</div></div>';
    } else {
      $('#trendDetail').innerHTML = '';
    }

    $('#trendList').innerHTML = trendData.map(function (t) {
      return '<button type="button" class="trend-row' + (t.ex.id === ui.selectedTrend ? ' active' : '') +
        '" data-trend="' + esc(t.ex.id) + '">' +
        '<div class="trend-row-main">' +
          '<div class="trend-row-name">' + esc(t.ex.name) + '</div>' +
          '<div class="trend-row-sub">' + (t.last
            ? 'Ultima: ' + t.last.formatted + (t.last.simplified ? ' <span class="simp-tag">sempl.</span>' : '') +
              ' · miglior serie ' + t.last.max + ' · ' + t.series.length + ' sedute'
            : 'Nessuna seduta registrata') + '</div>' +
        '</div>' +
        sparklineSvg(t.series.slice(-10).map(function (s) { return s.total; }), t.delta != null && t.delta < 0 ? '#c15548' : '#3f6b3a') +
        deltaBadge(t.delta) +
        '</button>';
    }).join('');

    // Scatterplot complessivo (tutti gli esercizi)
    var colors = ['#3f6b3a','#d97b36','#4a7fb5','#b85c8a','#7a6a4a','#2f8f8a','#8b5e3c','#6b7a3f','#a04a4a','#5a6ea8','#7a5aa8'];
    var scatterSeries = trendData.filter(function (t) { return t.series.length; });
    var allDates = [];
    scatterSeries.forEach(function (t) { t.series.forEach(function (p) { if (allDates.indexOf(p.date) === -1) allDates.push(p.date); }); });
    allDates.sort();
    if (allDates.length >= 2 && scatterSeries.length) {
      var sw = Math.max(560, 40 + allDates.length * 28), sh = 220, sl = 38, sr = 14, st = 12, sb = 34;
      var siw = sw - sl - sr, sih = sh - st - sb;
      var allVals = [];
      scatterSeries.forEach(function (t) { t.series.forEach(function (p) { allVals.push(p.max); }); });
      var smin = 0, smax = Math.max.apply(null, allVals.concat([5]));
      smax = smax + Math.max(2, Math.round(smax * 0.15));
      function sx(date) { var i = allDates.indexOf(date); return sl + (i / Math.max(1, allDates.length - 1)) * siw; }
      function sy(v) { return st + sih - ((v - smin) / (smax - smin || 1)) * sih; }
      var sgrid = [0,0.25,0.5,0.75,1].map(function (t) {
        var y = st + t * sih; var lab = Math.round(smax - t * (smax - smin));
        return '<line x1="'+sl+'" y1="'+y+'" x2="'+(sw-sr)+'" y2="'+y+'" stroke="#e6ece2"/><text x="'+(sl-6)+'" y="'+(y+4)+'" text-anchor="end" font-size="9" fill="#849282">'+lab+'</text>';
      }).join('');
      var everyD = allDates.length > 20 ? Math.ceil(allDates.length / 10) : (allDates.length > 10 ? 2 : 1);
      var labels = allDates.map(function (d,i) {
        if (i !== 0 && i !== allDates.length-1 && i % everyD !== 0) return '';
        return '<text x="'+sx(d).toFixed(1)+'" y="'+(sh-6)+'" text-anchor="middle" font-size="8.5" fill="#849282">'+esc(fmtShort(d))+'</text>';
      }).join('');
      var ptsSvg = scatterSeries.map(function (t, ti) {
        var color = colors[ti % colors.length];
        return t.series.map(function (p) {
          return '<circle cx="'+sx(p.date).toFixed(1)+'" cy="'+sy(p.max).toFixed(1)+'" r="3.5" fill="'+color+'" fill-opacity="0.75"><title>'+esc(t.ex.name)+' · '+esc(fmtShort(p.date))+': max '+p.max+' (tot '+p.total+')</title></circle>';
        }).join('');
      }).join('');
      var legend = '<div class="scatter-legend">' + scatterSeries.map(function (t, ti) {
        return '<span class="legend-item"><span class="legend-dot" style="background:'+colors[ti % colors.length]+'"></span>'+esc(t.ex.name)+'</span>';
      }).join('') + '</div>';
      $('#scatterBlock').innerHTML = '<div class="chart-title" style="margin-top:14px">Panoramica tutti gli esercizi <span>miglior serie per seduta (scorri a destra/sinistra)</span></div>' +
        '<div class="chart-scroll">' +
        '<svg viewBox="0 0 '+sw+' '+sh+'" style="min-width:'+sw+'px;width:'+sw+'px;height:'+sh+'px" role="img" aria-label="Scatter andamento esercizi">' +
        sgrid + labels + ptsSvg + '</svg></div>' + legend;
    } else {
      $('#scatterBlock').innerHTML = '';
    }

    /* Resoconto generale */
    var freq = {};
    state.exercises.forEach(function (ex) {
      freq[ex.id] = exerciseSeries(ex.id).length;
    });
    var mostTrained = Object.keys(freq).sort(function (a, b) { return freq[b] - freq[a]; })[0];
    var improvements = trendData.filter(function (t) { return t.delta != null; })
      .sort(function (a, b) { return b.delta - a.delta; });
    var weekdayCounts = [0, 0, 0, 0, 0, 0, 0];
    workouts.forEach(function (w) {
      weekdayCounts[(parseISO(w.date).getDay() + 6) % 7]++;
    });
    var bestDayIdx = weekdayCounts.indexOf(Math.max.apply(null, weekdayCounts));
    var dayNames = ['Lunedì', 'Martedì', 'Mercoledì', 'Giovedì', 'Venerdì', 'Sabato', 'Domenica'];

    $('#reportGrid').innerHTML =
      '<div class="report-item"><span>Esercizio più frequentato</span><strong>' + (mostTrained && freq[mostTrained] ? esc(getExercise(mostTrained).name) + ' (' + freq[mostTrained] + ')' : '—') + '</strong></div>' +
      '<div class="report-item"><span>Miglior variazione recente</span><strong>' + (improvements.length && improvements[0].delta > 0 ? esc(improvements[0].ex.name) + ' (+' + improvements[0].delta + ')' : 'Nessun aumento recente') + '</strong></div>' +
      '<div class="report-item"><span>Giorno preferito</span><strong>' + dayNames[bestDayIdx] + ' (' + weekdayCounts[bestDayIdx] + ' sedute)</strong></div>' +
      '<div class="report-item"><span>Ultima seduta</span><strong>' + fmtLong(workouts[workouts.length - 1].date) + '</strong></div>';

    var wdMax = Math.max(1, Math.max.apply(null, weekdayCounts));
    $('#weekdayChart').innerHTML = weekdayCounts.map(function (c, i) {
      return '<div class="wd-col"><div class="wd-bar-wrap"><div class="wd-bar' + (c ? ' has' : '') +
        '" style="height:' + Math.round((c / wdMax) * 82) + 'px"></div></div>' +
        '<span class="wd-num">' + (c || '') + '</span><span class="wd-lab">' + dayNames[i].slice(0, 3) + '</span></div>';
    }).join('');

    renderHistory();
  }

  function workoutEntriesInOrder(workout) {
    var list = [];
    state.exercises.forEach(function (ex) {
      var m = metricFor(ex.id, workout);
      if (m) list.push({ ex: ex, m: m, archived: false });
    });
    state.archived.forEach(function (ex) {
      var m = metricFor(ex.id, workout);
      if (m) list.push({ ex: ex, m: m, archived: true });
    });
    Object.keys(workout.entries || {}).forEach(function (exId) {
      if (list.some(function (item) { return item.ex.id === exId; })) return;
      var m = metricFor(exId, workout);
      if (m) list.push({ ex: { id: exId, name: 'Esercizio eliminato' }, m: m, archived: true });
    });
    return list;
  }

  function workoutTotalReps(workout) {
    return Object.keys(workout.entries || {}).reduce(function (sum, exId) {
      return sum + sumReps(workout.entries[exId]);
    }, 0);
  }

  function renderHistory() {
    var search = ui.historySearch.trim().toLowerCase();
    var list = sortedWorkoutsAsc().reverse().filter(function (w) {
      if (!search) return true;
      return fmtLong(w.date).toLowerCase().indexOf(search) !== -1 ||
        w.date.indexOf(search) !== -1 ||
        (w.note || '').toLowerCase().indexOf(search) !== -1;
    });
    $('#historyCount').textContent = list.length;
    $('#btnToggleHistory').textContent = ui.historyAllOpen ? 'Comprimi tutto' : 'Espandi tutto';

    if (!list.length) {
      $('#historyList').innerHTML = '<div class="card empty-state"><h2>Nessun allenamento trovato</h2><p>Prova a cambiare la ricerca o registra una nuova seduta.</p></div>';
      return;
    }

    $('#historyList').innerHTML = list.map(function (w) {
      var open = ui.historyAllOpen ? (ui.historyExpanded[w.id] !== false) : (ui.historyExpanded[w.id] === true);
      var entries = workoutEntriesInOrder(w);
      var body = '<div class="history-ex-list">' + (entries.length ? entries.map(function (item) {
        return '<div class="history-ex">' +
          '<span class="history-ex-name' + (item.archived ? ' archived' : '') + '">' + esc(item.ex.name) +
          (item.archived ? ' <small>(eliminato)</small>' : '') + '</span>' +
          '<span class="history-ex-sets">' + esc(item.m.formatted) +
          (item.m.simplified ? ' <span class="simp-tag">semplificato</span>' : '') + '</span>' +
          '</div>';
      }).join('') : '<p class="card-sub">Nessuna ripetizione registrata.</p>') + '</div>' +
        (w.note ? '<div class="history-note">' + esc(w.note) + '</div>' : '') +
        '<div class="history-actions">' +
          '<button type="button" class="btn-ghost small" data-edit-workout="' + esc(w.id) + '">Modifica</button>' +
          '<button type="button" class="btn-ghost small danger-text" data-delete-workout="' + esc(w.id) + '">Elimina</button>' +
        '</div>';

      return '<div class="history-day' + (open ? ' open' : '') + '" data-day="' + esc(w.id) + '">' +
        '<button type="button" class="history-head" data-toggle-day="' + esc(w.id) + '" aria-expanded="' + open + '">' +
          '<div class="history-head-main">' +
            '<div class="history-date">' + esc(fmtLong(w.date)) + '</div>' +
            '<div class="history-sub">' + entries.length + ' esercizi · ' + workoutTotalReps(w) + ' ripetizioni' +
            (w.note ? ' · ' + esc(w.note.slice(0, 48)) + (w.note.length > 48 ? '…' : '') : '') + '</div>' +
          '</div>' +
          '<svg class="history-chevron" width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M6 9l6 6 6-6" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>' +
        '</button>' +
        (open ? '<div class="history-body">' + body + '</div>' : '') +
        '</div>';
    }).join('');
  }

  /* ============ RENDER: SEZIONE 3 (ESERCIZI) ============ */
  function renderManage() {
    var active = activeExercises();
    $('#manageExerciseCount').textContent = active.length;
    var list = $('#exerciseManageList');
    if (!active.length) {
      list.innerHTML = '<div class="card empty-state"><h2>Nessun esercizio attivo</h2><p>Aggiungi un esercizio per iniziare a registrare gli allenamenti.</p></div>';
    } else {
      list.innerHTML = active.map(function (ex, idx) {
        var rec = exerciseRecord(ex.id);
        return '<div class="manage-item' + (ex.hidden ? ' hidden-ex' : '') + '" data-manage="' + esc(ex.id) + '">' +
          '<span class="drag-handle" draggable="true" data-drag="' + esc(ex.id) + '" title="Trascina per riordinare" aria-label="Trascina per riordinare">' +
            '<svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><circle cx="9" cy="6" r="1.6"/><circle cx="15" cy="6" r="1.6"/><circle cx="9" cy="12" r="1.6"/><circle cx="15" cy="12" r="1.6"/><circle cx="9" cy="18" r="1.6"/><circle cx="15" cy="18" r="1.6"/></svg>' +
          '</span>' +
          '<span class="manage-index">' + (idx + 1) + '</span>' +
          '<div class="manage-info">' +
            '<div class="manage-name">' + esc(ex.name) + (ex.hidden ? ' <small style="color:#8a9588">(nascosto)</small>' : '') + '</div>' +
            '<div class="manage-meta">' + ex.sets + ' serie' +
              (rec != null ? ' · record ' + rec : '') +
              (ex.showSimplified === false ? ' · senza S' : '') +
              (ex.showRecord === false ? ' · record nascosto' : '') +
            '</div>' +
          '</div>' +
          '<div class="manage-actions">' +
            '<button type="button" class="icon-btn info-circle" data-guide="' + esc(ex.id) + '" title="Guida" aria-label="Guida di ' + esc(ex.name) + '">i</button>' +
            '<button type="button" class="icon-btn" data-hide-ex="' + esc(ex.id) + '" title="' + (ex.hidden ? 'Mostra' : 'Nascondi') + '" aria-label="' + (ex.hidden ? 'Mostra' : 'Nascondi') + ' ' + esc(ex.name) + '">' +
              (ex.hidden
                ? '<svg width="16" height="16" viewBox="0 0 24 24" fill="none"><path d="M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6S2 12 2 12z" stroke="currentColor" stroke-width="1.8"/><circle cx="12" cy="12" r="2.7" stroke="currentColor" stroke-width="1.8"/></svg>'
                : '<svg width="16" height="16" viewBox="0 0 24 24" fill="none"><path d="M3 3l18 18M10.6 6.3A11 11 0 0 1 12 6c6.5 0 10 6 10 6a16 16 0 0 1-3.8 4.4M9.5 9.6A3 3 0 0 0 12 15c.9 0 1.7-.4 2.3-1M6.2 6.3C2.8 8.2 2 12 2 12s3.5 6 10 6c1.3 0 2.5-.2 3.6-.6" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/></svg>') +
            '</button>' +
            '<button type="button" class="icon-btn" data-edit-ex="' + esc(ex.id) + '" title="Modifica" aria-label="Modifica ' + esc(ex.name) + '">' +
              '<svg width="16" height="16" viewBox="0 0 24 24" fill="none"><path d="M4 20h4l10-10-4-4L4 16v4z" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><path d="M13.5 6.5l4 4" stroke="currentColor" stroke-width="1.8"/></svg></button>' +
            '<button type="button" class="icon-btn danger" data-delete-ex="' + esc(ex.id) + '" title="Elimina" aria-label="Elimina ' + esc(ex.name) + '">' +
              '<svg width="16" height="16" viewBox="0 0 24 24" fill="none"><path d="M5 7h14M9 7V5h6v2M7 7l1 12h8l1-12M10 11v5M14 11v5" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg></button>' +
          '</div>' +
        '</div>';
      }).join('');
    }

    var deleted = state.exercises.filter(function (ex) { return ex._deleted; }).concat((state.archived || []).filter(function (ex) { return ex._deleted; }));
    // archived contains deleted ones; also keep backwards compat
    var archivedBox = $('#archivedExercisesList');
    var archivedItems = (state.archived || []);
    if (!archivedItems.length) {
      archivedBox.innerHTML = '<p class="card-sub">Nessun esercizio eliminato.</p>';
    } else {
      archivedBox.innerHTML = archivedItems.map(function (ex) {
        var rec = exerciseRecord(ex.id);
        return '<div class="manage-item deleted-ex">' +
          '<div class="manage-info" style="padding-left:8px">' +
            '<div class="manage-name">' + esc(ex.name) + '</div>' +
            '<div class="manage-meta">Eliminato' + (rec != null ? ' · record ' + rec : '') + ' · resta visibile nella dashboard/storico se ci sono dati</div>' +
          '</div>' +
          '<div class="manage-actions">' +
            '<button type="button" class="btn-ghost small" data-restore-ex="' + esc(ex.id) + '">Ripristina</button>' +
          '</div>' +
        '</div>';
      }).join('');
    }
  }

  function moveExercise(id, delta) {
    var idx = state.exercises.findIndex(function (ex) { return ex.id === id; });
    var target = idx + delta;
    if (idx < 0 || target < 0 || target >= state.exercises.length) return;
    var item = state.exercises.splice(idx, 1)[0];
    state.exercises.splice(target, 0, item);
    saveState();
    renderAll();
  }

  function reorderExercise(id, targetId) {
    if (id === targetId) return;
    var from = state.exercises.findIndex(function (ex) { return ex.id === id; });
    var to = state.exercises.findIndex(function (ex) { return ex.id === targetId; });
    if (from < 0 || to < 0) return;
    var item = state.exercises.splice(from, 1)[0];
    state.exercises.splice(to, 0, item);
    saveState();
    renderAll();
  }

  function openExerciseForm(id) {
    ui.editingExerciseId = id || null;
    var ex = id ? getExercise(id) : null;
    $('#editModalTitle').textContent = ex ? 'Modifica esercizio' : 'Nuovo esercizio';
    $('#editName').value = ex ? ex.name : '';
    $('#editSets').value = String(ex ? ex.sets : 3);
    $('#editMuscles').value = ex ? (ex.muscles || '') : '';
    $('#editTips').value = ex ? (ex.tips || []).join('\n') : '';
    $('#editErrors').value = ex ? (ex.errors || []).join('\n') : '';
    $('#editIntro').value = ex ? (ex.intro || '') : '';
    $('#editImages').value = ex ? (ex.images || []).join('\n') : '';
    $('#editRecord').value = (ex && ex.record != null) ? String(ex.record) : '';
    $('#editShowRecord').checked = ex ? ex.showRecord !== false : true;
    $('#editShowSimplified').checked = ex ? ex.showSimplified !== false : true;
    $('#btnDeleteExercise').classList.toggle('hidden', !ex);
    openModal('editOverlay');
    if (!ex) setTimeout(function () { $('#editName').focus(); }, 100);
  }

  function saveExerciseForm(e) {
    e.preventDefault();
    var name = $('#editName').value.trim();
    if (!name) return;
    var sets = clamp(parseInt($('#editSets').value, 10) || 3, 1, 8);
    var muscles = $('#editMuscles').value.trim();
    var intro = $('#editIntro').value.trim();
    var tips = $('#editTips').value.split('\n').map(function (s) { return s.trim(); }).filter(Boolean);
    var errors = $('#editErrors').value.split('\n').map(function (s) { return s.trim(); }).filter(Boolean);
    var images = $('#editImages').value.split('\n').map(function (s) { return s.trim(); }).filter(Boolean);
    var recRaw = $('#editRecord').value.trim();
    var record = recRaw === '' ? null : clamp(parseInt(recRaw, 10) || 0, 0, 999);
    var showRecord = $('#editShowRecord').checked;
    var showSimplified = $('#editShowSimplified').checked;
    if (ui.editingExerciseId) {
      var ex = getExercise(ui.editingExerciseId);
      if (ex) {
        ex.name = name;
        ex.sets = sets;
        ex.muscles = muscles;
        ex.intro = intro;
        ex.tips = tips;
        ex.errors = errors;
        ex.images = images;
        ex.record = record;
        ex.showRecord = showRecord;
        ex.showSimplified = showSimplified;
        Object.keys(state.drafts).forEach(function (date) {
          ensureDraftEntries(state.drafts[date]);
          var arr = state.drafts[date].entries[ex.id] || [];
          var last = arr.length ? arr[arr.length - 1] : null;
          while (arr.length < sets) arr.push(isUniform(arr) ? arr[0] : last);
          state.drafts[date].entries[ex.id] = arr;
        });
      }
      toast('Esercizio aggiornato');
    } else {
      var created = {
        id: uid('ex'),
        name: name,
        sets: sets,
        guide: 'generic',
        muscles: muscles,
        intro: intro,
        tips: tips,
        errors: errors,
        images: images,
        record: record,
        showRecord: showRecord,
        showSimplified: showSimplified,
        hidden: false
      };
      state.exercises.push(created);
      Object.keys(state.drafts).forEach(function (date) { ensureDraftEntries(state.drafts[date]); });
      toast('Esercizio aggiunto');
    }
    saveState();
    closeModal('editOverlay');
    renderAll();
  }

  function deleteExercise(id) {
    var ex = getExercise(id);
    if (!ex) return;
    confirmDialog('Eliminare "' + ex.name + '"?',
      'L\'esercizio verrà spostato negli "Esercizi eliminati" (in basso) e non comparirà più nelle nuove sedute. I dati già registrati restano nello storico e nella dashboard.',
      function () {
        state.exercises = state.exercises.filter(function (item) { return item.id !== id; });
        var copy = deepClone(ex);
        copy._deleted = true;
        if (!state.archived.some(function (item) { return item.id === id; })) state.archived.push(copy);
        Object.keys(state.drafts).forEach(function (date) {
          if (state.drafts[date] && state.drafts[date].entries) delete state.drafts[date].entries[id];
          if (state.drafts[date] && Array.isArray(state.drafts[date].simplified)) {
            state.drafts[date].simplified = state.drafts[date].simplified.filter(function (x) { return x !== id; });
          }
        });
        if (ui.selectedTrend === id) ui.selectedTrend = null;
        delete ui.manualExpand[id];
        saveState();
        renderAll();
        toast('Esercizio spostato tra gli eliminati');
      });
  }

  function restoreExercise(id) {
    var ex = (state.archived || []).find(function (item) { return item.id === id; });
    if (!ex) return;
    state.archived = state.archived.filter(function (item) { return item.id !== id; });
    var copy = deepClone(ex);
    delete copy._deleted;
    if (!state.exercises.some(function (item) { return item.id === id; })) state.exercises.push(copy);
    saveState();
    renderAll();
    toast('Esercizio ripristinato');
  }

  function toggleHideExercise(id) {
    var ex = getExercise(id);
    if (!ex || ex._deleted) return;
    ex.hidden = !ex.hidden;
    saveState();
    renderAll();
    toast(ex.hidden ? 'Esercizio nascosto dalla sezione Allenamento' : 'Esercizio visibile');
  }

  /* ============ BACKUP ============ */
  function exportBackup() {
    var payload = {
      app: 'Allenamenti',
      version: 1,
      exportedAt: new Date().toISOString(),
      exercises: state.exercises,
      archived: state.archived,
      workouts: state.workouts,
      drafts: state.drafts,
      historyImported: true
    };
    var blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = 'allenamenti-backup-' + todayISO() + '.json';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
    $('#backupStatus').textContent = 'Backup esportato il ' + fmtLong(todayISO()) + '.';
  }

  function importBackup(file) {
    if (!file) return;
    var reader = new FileReader();
    reader.onload = function () {
      try {
        var data = JSON.parse(reader.result);
        if (!data || !Array.isArray(data.exercises) || !Array.isArray(data.workouts)) {
          throw new Error('Formato non valido');
        }
        confirmDialog('Importare il backup?',
          'I dati attuali su questo dispositivo verranno sostituiti con ' + data.workouts.length + ' allenamenti e ' + data.exercises.length + ' esercizi.',
          function () {
            state = normalizeState(data);
            state.uiDate = todayISO();
            ui.manualExpand = {};
            ui.selectedTrend = null;
            saveState();
            renderAll();
            toast('Backup importato');
          });
      } catch (err) {
        $('#backupStatus').textContent = 'File non valido: scegli un backup JSON esportato da questa app.';
      }
    };
    reader.readAsText(file);
  }

  /* ============ RENDER TOTALE ============ */
  function scrollChartsToEnd() {
    $$('.chart-scroll').forEach(function (el) { el.scrollLeft = el.scrollWidth; });
  }

  function renderAll() {
    renderLog();
    renderDashboard();
    renderManage();
    requestAnimationFrame(scrollChartsToEnd);
  }

  /* ============ EVENTI ============ */
  function bindEvents() {
    $$('.nav-btn').forEach(function (btn) {
      btn.addEventListener('click', function () { setView(btn.dataset.target); });
    });
    document.addEventListener('click', function (e) {
      var go = e.target.closest('[data-go]');
      if (go) setView(go.dataset.go);
      var close = e.target.closest('[data-close]');
      if (close) closeModal(close.dataset.close);
      var guide = e.target.closest('[data-guide]');
      if (guide) openGuide(guide.dataset.guide);
    });
    $$('.modal-overlay').forEach(function (overlay) {
      overlay.addEventListener('click', function (e) {
        if (e.target === overlay) closeModal(overlay.id);
      });
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') closeAllModals();
    });

    /* Data e azioni seduta */
    $('#workoutDate').addEventListener('change', function (e) {
      var val = e.target.value;
      if (!/^\d{4}-\d{2}-\d{2}$/.test(val)) return;
      state.uiDate = val;
      ui.manualExpand = {};
      $('#saveFeedback').textContent = '';
      saveState();
      renderLog();
    });
    $('#btnToday').addEventListener('click', function () {
      state.uiDate = todayISO(); ui.manualExpand = {}; renderLog();
    });
    $('#btnYesterday').addEventListener('click', function () {
      state.uiDate = shiftISO(todayISO(), -1); ui.manualExpand = {}; renderLog();
    });
    $('#workoutDateActions').addEventListener('click', function (e) {
      if (e.target.closest('#btnNewWorkout')) {
        var date = state.uiDate || todayISO();
        state.drafts[date] = makeEmptyDraft(date);
        ensureDraftEntries(state.drafts[date]);
        ui.manualExpand = {};
        saveState();
        renderLog();
        toast('Pronta una nuova seduta per questa data');
      }
      if (e.target.closest('#btnCopyLast')) {
        var last = sortedWorkoutsAsc().slice(-1)[0];
        if (!last) return;
        var d = state.uiDate || todayISO();
        var draft = draftFor(d);
        draft.entries = deepClone(last.entries || {});
        draft.simplified = Array.isArray(last.simplified) ? last.simplified.slice() : [];
        ensureDraftEntries(draft);
        ui.manualExpand = {};
        saveState();
        renderLog();
        toast('Ripetizioni copiate dall\'ultima seduta');
      }
    });
    $('#workoutNote').addEventListener('input', function (e) {
      draftFor(state.uiDate || todayISO()).note = e.target.value;
      saveState();
    });

    /* Input ripetizioni */
    var logList = $('#exerciseLogList');
    logList.addEventListener('input', function (e) {
      var target = e.target;
      if (target.matches('[data-rep-all]')) {
        handleRepInput(target.dataset.repAll, 0, target.value, true);
      } else if (target.matches('[data-rep]')) {
        handleRepInput(target.dataset.rep, parseInt(target.dataset.idx, 10), target.value, false);
      }
    });
    logList.addEventListener('blur', function (e) {
      var target = e.target;
      if (!target.matches('[data-rep-all], [data-rep]')) return;
      var val = parseReps(target.value);
      target.value = val == null ? '' : val;
    }, true);
    logList.addEventListener('click', function (e) {
      var step = e.target.closest('[data-step]');
      if (step) { changeSetCount(step.dataset.ex, parseInt(step.dataset.step, 10)); return; }
      var expand = e.target.closest('[data-expand]');
      if (expand) {
        var id = expand.dataset.expand;
        ui.manualExpand[id] = !ui.manualExpand[id];
        renderLog();
        return;
      }
      var simp = e.target.closest('[data-simplify]');
      if (simp) {
        var sid = simp.dataset.simplify;
        var draft = draftFor(state.uiDate || todayISO());
        var list = draft.simplified || (draft.simplified = []);
        var pos = list.indexOf(sid);
        if (pos === -1) list.push(sid); else list.splice(pos, 1);
        saveState();
        renderLog();
        return;
      }
      var pick = e.target.closest('[data-pick]');
      if (pick) {
        openRepPicker(pick.dataset.pick, parseInt(pick.dataset.idx, 10), pick.dataset.all === '1');
      }
    });
    $('#btnSaveWorkout').addEventListener('click', saveWorkout);
    $('#btnResetDraft').addEventListener('click', function () {
      var date = state.uiDate || todayISO();
      var fresh = makeEmptyDraft(date);
      ensureDraftEntries(fresh);
      state.drafts[date] = fresh;
      ui.manualExpand = {};
      $('#saveFeedback').textContent = '';
      saveState();
      renderLog();
      toast('Campi azzerati');
    });

    /* Dashboard */
    $('#trendChips').addEventListener('click', function (e) {
      var chip = e.target.closest('[data-trend]');
      if (!chip) return;
      ui.selectedTrend = chip.dataset.trend;
      renderDashboard();
    });
    $('#trendList').addEventListener('click', function (e) {
      var row = e.target.closest('[data-trend]');
      if (!row) return;
      ui.selectedTrend = row.dataset.trend;
      renderDashboard();
      $('#trendDetail').scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    });
    $('#historySearch').addEventListener('input', function (e) {
      ui.historySearch = e.target.value;
      renderHistory();
    });
    $('#btnToggleHistory').addEventListener('click', function () {
      ui.historyAllOpen = !ui.historyAllOpen;
      ui.historyExpanded = {};
      renderHistory();
    });
    $('#historyList').addEventListener('click', function (e) {
      var toggle = e.target.closest('[data-toggle-day]');
      if (toggle) {
        var id = toggle.dataset.toggleDay;
        var day = document.querySelector('[data-day="' + CSS.escape(id) + '"]');
        var currentlyOpen = day && day.classList.contains('open');
        ui.historyExpanded[id] = !currentlyOpen;
        renderHistory();
        return;
      }
      var editBtn = e.target.closest('[data-edit-workout]');
      if (editBtn) {
        var w = state.workouts.find(function (item) { return item.id === editBtn.dataset.editWorkout; });
        if (!w) return;
        state.uiDate = w.date;
        var draft = draftFor(w.date);
        draft.editingId = w.id;
        draft.note = w.note || '';
        draft.entries = deepClone(w.entries || {});
        draft.simplified = Array.isArray(w.simplified) ? w.simplified.slice() : [];
        ensureDraftEntries(draft);
        ui.manualExpand = {};
        saveState();
        setView('log');
        toast('Seduta caricata: puoi modificarla e aggiornare');
        return;
      }
      var delBtn = e.target.closest('[data-delete-workout]');
      if (delBtn) {
        var wid = delBtn.dataset.deleteWorkout;
        var target = state.workouts.find(function (item) { return item.id === wid; });
        if (!target) return;
        confirmDialog('Eliminare questa seduta?',
          'L\'allenamento del ' + fmtLong(target.date) + ' verrà rimosso definitivamente dallo storico e dalla dashboard.',
          function () {
            state.workouts = state.workouts.filter(function (item) { return item.id !== wid; });
            Object.keys(state.drafts).forEach(function (date) {
              if (state.drafts[date].editingId === wid) state.drafts[date].editingId = null;
            });
            saveState();
            renderAll();
            toast('Allenamento eliminato');
          });
      }
    });

    /* Gestione esercizi */
    $('#btnAddExercise').addEventListener('click', function () { openExerciseForm(null); });
    $('#editExerciseForm').addEventListener('submit', saveExerciseForm);
    $('#btnDeleteExercise').addEventListener('click', function () {
      var id = ui.editingExerciseId;
      closeModal('editOverlay');
      if (id) deleteExercise(id);
    });

    var manageList = $('#exerciseManageList');
    manageList.addEventListener('click', function (e) {
      var guide = e.target.closest('[data-guide]');
      if (guide) { openGuide(guide.dataset.guide); return; }
      var hide = e.target.closest('[data-hide-ex]');
      if (hide) { toggleHideExercise(hide.dataset.hideEx); return; }
      var edit = e.target.closest('[data-edit-ex]');
      if (edit) { openExerciseForm(edit.dataset.editEx); return; }
      var del = e.target.closest('[data-delete-ex]');
      if (del) deleteExercise(del.dataset.deleteEx);
    });
    var archivedList = $('#archivedExercisesList');
    archivedList.addEventListener('click', function (e) {
      var restore = e.target.closest('[data-restore-ex]');
      if (restore) restoreExercise(restore.dataset.restoreEx);
    });
    manageList.addEventListener('dragstart', function (e) {
      var handle = e.target.closest('[data-drag]');
      if (!handle) { e.preventDefault(); return; }
      ui.dragId = handle.dataset.drag;
      if (e.dataTransfer) {
        e.dataTransfer.effectAllowed = 'move';
        e.dataTransfer.setData('text/plain', ui.dragId);
      }
      var row = handle.closest('.manage-item');
      if (row) row.classList.add('dragging');
    });
    manageList.addEventListener('dragover', function (e) {
      if (!ui.dragId) return;
      var row = e.target.closest('[data-manage]');
      if (!row) return;
      e.preventDefault();
      $$('.manage-item.drag-over', manageList).forEach(function (r) { r.classList.remove('drag-over'); });
      if (row.dataset.manage !== ui.dragId) row.classList.add('drag-over');
    });
    manageList.addEventListener('drop', function (e) {
      var row = e.target.closest('[data-manage]');
      if (!ui.dragId || !row) return;
      e.preventDefault();
      var id = ui.dragId;
      ui.dragId = null;
      reorderExercise(id, row.dataset.manage);
    });
    manageList.addEventListener('dragend', function () {
      ui.dragId = null;
      $$('.manage-item', manageList).forEach(function (r) { r.classList.remove('dragging', 'drag-over'); });
    });

    /* Backup */
    $('#btnExport').addEventListener('click', exportBackup);
    $('#importBackupInput').addEventListener('change', function (e) {
      importBackup(e.target.files && e.target.files[0]);
      e.target.value = '';
    });

    /* Conferma */
    $('#confirmOk').addEventListener('click', function () {
      var fn = ui.confirmAction;
      ui.confirmAction = null;
      closeModal('confirmOverlay');
      if (typeof fn === 'function') fn();
    });

    /* Picker ripetizioni */
    var wheel = $('#repWheel');
    var wheelTimer = null;
    wheel.addEventListener('scroll', function () {
      clearTimeout(wheelTimer);
      wheelTimer = setTimeout(syncWheelSelection, 60);
    }, { passive: true });
    wheel.addEventListener('click', function (e) {
      var item = e.target.closest('.wheel-item');
      if (!item) return;
      var val = parseInt(item.dataset.val, 10);
      if (ui.picker) ui.picker.value = val;
      scrollWheelTo(val, true);
    });
    $('#pickerConfirm').addEventListener('click', function () {
      if (!ui.picker) return;
      handleRepInput(ui.picker.exId, ui.picker.idx, String(ui.picker.value), ui.picker.isAll);
      ui.picker = null;
      closeModal('pickerOverlay');
    });
  }

  /* ============ INIT ============ */
  state = loadState();
  refreshAutoRecords();
  state.uiDate = todayISO();
  ensureDraftEntries(draftFor(state.uiDate));
  if (!state.drafts[state.uiDate].note && $('#workoutNote')) $('#workoutNote').value = '';
  bindEvents();
  renderAll();
})();
