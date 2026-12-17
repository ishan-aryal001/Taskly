// The main Tasks page: drawer with lists, task list, add/edit form, search, sort, swipe actions.
(function () {
  // ---------------- state ----------------
  const state = {
    user: null,
    lists: [],
    tasks: [],
    view: 'all', // 'all' | 'finished' | a list id
    search: '',
    loaded: false
  };

  const $ = (id) => document.getElementById(id);
  const SORTS = ['due_alpha', 'due', 'alpha', 'priority', 'created'];
  const REMINDERS = [null, 0, 5, 15, 30, 60, 1440];

  // Small helper to build elements safely (user text always goes through textContent).
  function el(tag, cls, text) {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text !== undefined) e.textContent = text;
    return e;
  }
  const pad = (n) => String(n).padStart(2, '0');
  // Date -> value for <input type="datetime-local"> in the user's local time
  const toLocalInput = (d) => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()) + 'T' + pad(d.getHours()) + ':' + pad(d.getMinutes());
  const settings = () => (state.user && state.user.settings) || {};

  // ---------------- loading data ----------------
  async function loadAll(silent) {
    if (!silent) renderLoading();
    try {
      const [l, t] = await Promise.all([Api.get('/lists'), Api.get('/tasks?sort=' + encodeURIComponent(settings().sortOrder || 'due_alpha'))]);
      state.lists = l.lists;
      state.tasks = t.tasks;
      state.loaded = true;
      if (state.view !== 'all' && state.view !== 'finished' && !state.lists.some((x) => x._id === state.view)) state.view = 'all';
      Notifier.setTasks(state.tasks);
      renderAll();
    } catch (err) {
      renderLoadError(err);
    }
  }

  async function reloadTasks() {
    try {
      const t = await Api.get('/tasks?sort=' + encodeURIComponent(settings().sortOrder || 'due_alpha'));
      state.tasks = t.tasks;
      Notifier.setTasks(state.tasks);
      renderAll();
    } catch (err) {
      Ui.error(err);
    }
  }

  // ---------------- rendering ----------------
  function renderAll() {
    renderNav();
    renderSubtitle();
    renderTasks();
    renderSortMenu();
  }

  function renderLoading() {
    const c = $('content');
    c.innerHTML = '';
    for (let i = 0; i < 4; i++) c.appendChild(el('div', 'skeleton'));
  }

  function renderLoadError(err) {
    const c = $('content');
    c.innerHTML = '';
    const box = el('div', 'load-error');
    box.appendChild(el('div', 'form-error', I18n.errorMessage(err)));
    const retry = el('button', 'btn btn-primary', I18n.t('common.retry'));
    retry.onclick = () => loadAll();
    box.appendChild(retry);
    c.appendChild(box);
  }

  function counts() {
    const open = {}, done = { n: 0 };
    let openAll = 0;
    state.tasks.forEach((t) => {
      if (t.completed) done.n++;
      else {
        openAll++;
        const id = t.list && t.list._id;
        open[id] = (open[id] || 0) + 1;
      }
    });
    return { open, openAll, done: done.n };
  }

  // Each list gets its own colour dot (by position), so lists are recognisable at a glance.
  const DOT_COLORS = ['#2a47d6', '#e2761b', '#1f9d6b', '#c2358a', '#7a4fd0', '#0f8fb5', '#b8860b', '#d1432f'];

  function navItem(icon, label, count, view, color) {
    const b = el('button', 'nav-item' + (state.view === view ? ' active' : ''));
    b.type = 'button';
    if (color) {
      const d = el('span', 'dot');
      d.style.setProperty('--c', color);
      b.appendChild(d);
    } else b.innerHTML = Ui.icon(icon);
    b.appendChild(el('span', 'nav-name', label));
    b.appendChild(el('span', 'count', String(count)));
    b.onclick = () => {
      state.view = view;
      closeDrawer();
      renderAll();
    };
    return b;
  }

  function renderNav() {
    const nav = $('listNav');
    nav.innerHTML = '';
    const c = counts();
    nav.appendChild(navItem('layers', I18n.t('lists.all'), c.openAll, 'all'));
    state.lists.forEach((l, i) => nav.appendChild(navItem('', I18n.listName(l.name), c.open[l._id] || 0, l._id, DOT_COLORS[i % DOT_COLORS.length])));
    nav.appendChild(navItem('checkCircle', I18n.t('lists.finished'), c.done, 'finished'));
  }

  function viewName() {
    if (state.view === 'all') return I18n.t('lists.all');
    if (state.view === 'finished') return I18n.t('lists.finished');
    const l = state.lists.find((x) => x._id === state.view);
    return l ? I18n.listName(l.name) : I18n.t('lists.all');
  }
  function renderSubtitle() {
    $('subtitle').textContent = viewName();
  }

  function visibleTasks() {
    const q = state.search.trim().toLowerCase();
    let list = state.tasks.filter((t) => {
      if (state.view === 'finished') return t.completed;
      if (t.completed) return false;
      return state.view === 'all' || (t.list && t.list._id === state.view);
    });
    if (q) {
      list = list.filter((t) => (t.title + ' ' + (t.notes || '') + ' ' + (t.list ? I18n.listName(t.list.name) : '')).toLowerCase().includes(q));
    }
    if (state.view === 'finished') list = list.slice().sort((a, b) => new Date(b.completedAt || 0) - new Date(a.completedAt || 0));
    return list;
  }

  const startOfDay = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();

  // Splits the (already sorted) tasks into: Overdue, one group per day, and "no date".
  function groupByDay(list) {
    const today = startOfDay(new Date());
    const groups = [];
    const byKey = {};
    list.forEach((t) => {
      let key, g;
      if (!t.dueDate) key = 'nodate';
      else {
        const day = startOfDay(new Date(t.dueDate));
        key = day < today ? 'overdue' : String(day);
      }
      if (!byKey[key]) {
        g = byKey[key] = { key, tasks: [], date: key !== 'nodate' && key !== 'overdue' ? new Date(Number(key)) : null };
        groups.push(g);
      }
      byKey[key].tasks.push(t);
    });
    return groups;
  }

  function dayGroup(g, startIndex) {
    const today = startOfDay(new Date());
    const sec = el('section', 'day' + (g.key === 'overdue' ? ' overdue' : '') + (g.date && g.date.getTime() === today ? ' today' : ''));
    const gut = el('div', 'day-gutter');
    const num = el('span', 'day-num');
    const meta = el('span', 'day-meta');
    if (g.key === 'overdue') {
      num.innerHTML = Ui.icon('alert');
      meta.textContent = I18n.t('task.overdue');
    } else if (g.key === 'nodate') {
      num.innerHTML = Ui.icon('inbox');
      meta.textContent = I18n.t('due.none');
    } else {
      num.textContent = String(g.date.getDate());
      const diff = Math.round((g.date.getTime() - today) / 86400000);
      if (diff === 0) meta.textContent = I18n.t('due.today');
      else if (diff === 1) meta.textContent = I18n.t('due.tomorrow');
      else {
        const loc = I18n.locale();
        meta.textContent = new Intl.DateTimeFormat(loc, { weekday: 'short' }).format(g.date);
        meta.appendChild(document.createElement('br'));
        meta.appendChild(document.createTextNode(new Intl.DateTimeFormat(loc, { month: 'short' }).format(g.date)));
      }
    }
    gut.append(num, meta);
    const rows = el('div', 'day-tasks');
    g.tasks.forEach((t, i) => rows.appendChild(taskCard(t, startIndex + i)));
    sec.append(gut, rows);
    return sec;
  }

  function renderTasks() {
    const c = $('content');
    c.innerHTML = '';
    const list = visibleTasks();

    if (list.length === 0) {
      const box = el('div', 'empty');
      box.innerHTML =
        '<svg class="empty-art" viewBox="0 0 150 150" aria-hidden="true"><circle class="blob" cx="82" cy="78" r="56"/><circle class="ring" cx="72" cy="70" r="56"/><path class="tick" d="M46 72l19 19 38-42"/></svg>';
      if (state.search.trim()) box.appendChild(el('h2', '', I18n.t('empty.search')));
      else if (state.view === 'finished') box.appendChild(el('h2', '', I18n.t('empty.finished')));
      else {
        box.appendChild(el('h2', '', I18n.t('empty.title')));
        const pill = el('button', 'pill');
        pill.type = 'button';
        pill.innerHTML = Ui.icon('plus');
        pill.appendChild(el('span', '', I18n.t('empty.hint')));
        pill.onclick = () => openTaskModal();
        box.appendChild(pill);
      }
      c.appendChild(box);
      return;
    }

    // Big date + how many are open (not in Finished view, not while searching)
    if (state.view !== 'finished' && !state.search.trim()) {
      const hero = el('div', 'hero');
      hero.appendChild(el('h2', 'hero-date', new Intl.DateTimeFormat(I18n.locale(), { weekday: 'long', day: 'numeric', month: 'long' }).format(new Date())));
      hero.appendChild(el('p', 'hero-sub', I18n.t('tasks.open', { n: list.length })));
      c.appendChild(hero);
    }

    // Grouped by day only when sorting by due date; other sort orders show one plain list.
    const sort = settings().sortOrder || 'due_alpha';
    const byDay = state.view !== 'finished' && (sort === 'due_alpha' || sort === 'due');
    if (byDay) {
      let n = 0;
      groupByDay(list).forEach((g) => {
        c.appendChild(dayGroup(g, n));
        n += g.tasks.length;
      });
    } else {
      const flat = el('div', 'flat');
      list.forEach((t, i) => flat.appendChild(taskCard(t, i)));
      c.appendChild(flat);
    }
  }

  function chip(icon, text, extra) {
    const s = el('span', 'chip' + (extra ? ' ' + extra : ''));
    if (icon) s.innerHTML = Ui.icon(icon);
    s.appendChild(document.createTextNode(text));
    return s;
  }

  function taskCard(t, index) {
    const wrap = el('div', 'task-wrap');
    wrap.dataset.id = t._id;
    wrap.style.setProperty('--i', Math.min(index || 0, 12));

    const bgL = el('div', 'task-bg left');
    bgL.style.opacity = 0;
    bgL.innerHTML = Ui.icon('check');
    bgL.style.justifyContent = 'flex-start';
    const bgR = el('div', 'task-bg right');
    bgR.style.opacity = 0;
    bgR.style.justifyContent = 'flex-end';
    bgR.innerHTML = Ui.icon('trash');
    wrap.append(bgL, bgR);

    const card = el('div', 'task' + (t.completed ? ' completed' : ''));

    const check = el('button', 'check' + (t.completed ? ' done' : ''));
    check.type = 'button';
    check.innerHTML = Ui.icon('check');
    check.setAttribute('aria-label', I18n.t('task.complete'));
    check.setAttribute('aria-pressed', t.completed ? 'true' : 'false');
    check.onclick = () => toggleTask(t);

    const body = el('div', 'task-body');
    body.onclick = () => {
      if (String(window.getSelection()).length) return; // let people select text
      openTaskModal(t);
    };
    body.appendChild(el('div', 'task-title', t.title));
    if (t.notes) body.appendChild(el('div', 'task-notes', t.notes));

    const chips = el('div', 'chips');
    if (t.list && state.view !== t.list._id) chips.appendChild(chip('tag', I18n.listName(t.list.name)));
    if (t.dueDate) {
      const overdue = !t.completed && new Date(t.dueDate) < new Date();
      const c = chip('clock', I18n.formatDue(t.dueDate, settings().timeFormat), overdue ? 'overdue' : '');
      if (overdue) c.title = I18n.t('task.overdue');
      chips.appendChild(c);
    }
    const prio = chip(null, I18n.t('priority.' + t.priority), 'prio-' + t.priority);
    prio.insertBefore(Object.assign(document.createElement('span'), { className: 'bars', innerHTML: '<i></i><i></i><i></i>' }), prio.firstChild);
    chips.appendChild(prio);
    if (t.repeat && t.repeat !== 'none') chips.appendChild(chip('repeat', I18n.t('repeat.' + t.repeat)));
    if (t.reminderMinutesBefore !== null && t.reminderMinutesBefore !== undefined) chips.appendChild(chip('bell', I18n.t('remind.' + t.reminderMinutesBefore)));
    body.appendChild(chips);

    const actions = el('div', 'task-actions');
    const edit = el('button', 'icon-btn');
    edit.type = 'button';
    edit.innerHTML = Ui.icon('edit');
    edit.setAttribute('aria-label', I18n.t('common.edit'));
    edit.onclick = () => openTaskModal(t);
    const del = el('button', 'icon-btn del');
    del.type = 'button';
    del.innerHTML = Ui.icon('trash');
    del.setAttribute('aria-label', I18n.t('common.delete'));
    del.onclick = () => deleteTask(t);
    actions.append(edit, del);

    card.append(check, body, actions);
    wrap.appendChild(card);
    attachSwipe(card, bgL, bgR, t);
    return wrap;
  }

  // Swipe right = complete, swipe left = delete (touch screens only; buttons work everywhere).
  function attachSwipe(card, bgL, bgR, t) {
    let startX = 0, startY = 0, dx = 0, dragging = false, active = false;
    card.addEventListener('pointerdown', (e) => {
      if (e.pointerType === 'mouse' || e.target.closest('button')) return;
      active = true;
      dragging = false;
      startX = e.clientX;
      startY = e.clientY;
      dx = 0;
    });
    card.addEventListener('pointermove', (e) => {
      if (!active) return;
      const mx = e.clientX - startX, my = e.clientY - startY;
      if (!dragging && Math.abs(mx) > 12 && Math.abs(mx) > Math.abs(my)) {
        dragging = true;
        card.classList.add('dragging');
        card.setPointerCapture(e.pointerId);
      }
      if (!dragging) return;
      dx = mx;
      card.style.transform = 'translateX(' + dx + 'px)';
      bgL.style.opacity = dx > 0 ? Math.min(dx / 90, 1) : 0;
      bgR.style.opacity = dx < 0 ? Math.min(-dx / 90, 1) : 0;
    });
    const end = () => {
      if (!active) return;
      active = false;
      card.classList.remove('dragging');
      card.style.transform = '';
      bgL.style.opacity = 0;
      bgR.style.opacity = 0;
      if (dragging && dx > 90) toggleTask(t);
      else if (dragging && dx < -90) deleteTask(t);
      dragging = false;
    };
    card.addEventListener('pointerup', end);
    card.addEventListener('pointercancel', end);
  }

  // ---------------- task actions ----------------
  async function toggleTask(t) {
    try {
      // Show the highlighter swipe first, then move the task away.
      const row = document.querySelector('[data-id="' + t._id + '"]');
      if (row && !t.completed) {
        row.querySelector('.task').classList.add('completed');
        row.querySelector('.check').classList.add('done');
      }
      const wait = row && !t.completed ? new Promise((r) => setTimeout(r, 520)) : Promise.resolve();
      const [data] = await Promise.all([Api.patch('/tasks/' + t._id + '/toggle'), wait]);
      Ui.toast(I18n.t(data.task.completed ? 'task.completed' : 'task.restored'), 'ok');
      if (data.next) Ui.toast(I18n.t('task.nextAdded'));
      await reloadTasks();
      if (data.next && settings().scrollToRepeated) {
        const node = document.querySelector('[data-id="' + data.next._id + '"]');
        if (node) {
          node.scrollIntoView({ behavior: 'smooth', block: 'center' });
          node.querySelector('.task').classList.add('flash'); // briefly highlight the new occurrence
        }
      }
    } catch (err) {
      Ui.error(err);
      renderTasks(); // undo the optimistic highlighter animation
    }
  }

  async function deleteTask(t) {
    if (!(await Ui.confirm(I18n.t('task.deleteConfirm'), { danger: true, okText: I18n.t('common.delete') }))) return;
    try {
      await Api.del('/tasks/' + t._id);
      Ui.toast(I18n.t('task.deleted'));
      await reloadTasks();
    } catch (err) {
      Ui.error(err);
    }
  }

  // ---------------- add / edit task modal ----------------
  function option(value, label, selected) {
    const o = el('option', '', label);
    o.value = value;
    if (selected) o.selected = true;
    return o;
  }

  function closeModal() {
    $('modalRoot').innerHTML = '';
    document.body.classList.remove('no-scroll');
  }

  function openModal(node) {
    const back = el('div', 'modal-backdrop');
    back.appendChild(node);
    back.addEventListener('mousedown', (e) => e.target === back && closeModal());
    $('modalRoot').innerHTML = '';
    $('modalRoot').appendChild(back);
    document.body.classList.add('no-scroll');
  }

  function openTaskModal(task) {
    const editing = !!task;
    const modal = el('form', 'modal');
    modal.noValidate = true;
    modal.appendChild(el('h2', '', I18n.t(editing ? 'task.edit' : 'task.add')));
    modal.appendChild(el('div', 'form-error')).hidden = true;

    const field = (labelKey, control, errName) => {
      const f = el('div', 'field');
      const lab = el('label', '', I18n.t(labelKey));
      f.append(lab, control);
      if (errName) {
        const e = el('div', 'field-error');
        e.dataset.errorFor = errName;
        f.appendChild(e);
      }
      return f;
    };

    const title = el('input', 'input');
    title.name = 'title';
    title.maxLength = 200;
    title.placeholder = I18n.t('task.titlePlaceholder');
    title.value = editing ? task.title : '';
    modal.appendChild(field('task.title', title, 'title'));

    const notes = el('textarea', 'input');
    notes.name = 'notes';
    notes.maxLength = 2000;
    notes.value = editing ? task.notes || '' : '';
    modal.appendChild(field('task.notes', notes));

    // list
    const listSel = el('select', 'input');
    listSel.name = 'list';
    const defaultList = state.lists.find((l) => l.isDefault) || state.lists[0];
    const wantedList = editing ? task.list && task.list._id : state.view !== 'all' && state.view !== 'finished' ? state.view : defaultList && defaultList._id;
    state.lists.forEach((l) => listSel.appendChild(option(l._id, I18n.listName(l.name), l._id === wantedList)));
    modal.appendChild(field('task.list', listSel));

    // due date + quick buttons
    const due = el('input', 'input');
    due.type = 'datetime-local';
    due.name = 'dueDate';
    due.value = editing && task.dueDate ? toLocalInput(new Date(task.dueDate)) : '';
    const dueField = field('task.due', due, 'dueDate');
    const quick = el('div', 'quick');
    const setDay = (offsetDays, nextWeek) => {
      let base = due.value ? new Date(due.value) : null;
      const d = new Date();
      if (nextWeek) {
        const first = settings().firstDayOfWeek === 'sunday' ? 0 : 1;
        let add = (first - d.getDay() + 7) % 7;
        if (add === 0) add = 7;
        d.setDate(d.getDate() + add);
      } else d.setDate(d.getDate() + offsetDays);
      if (base) d.setHours(base.getHours(), base.getMinutes(), 0, 0);
      else if (offsetDays === 0 && !nextWeek) d.setHours(d.getHours() + 1, 0, 0, 0);
      else d.setHours(9, 0, 0, 0);
      due.value = toLocalInput(d);
      syncReminder();
    };
    [['quick.today', () => setDay(0)], ['quick.tomorrow', () => setDay(1)], ['quick.nextWeek', () => setDay(0, true)], ['quick.clear', () => { due.value = ''; syncReminder(); }]].forEach(([k, fn]) => {
      const b = el('button', '', I18n.t(k));
      b.type = 'button';
      b.onclick = fn;
      quick.appendChild(b);
    });
    dueField.insertBefore(quick, dueField.querySelector('.field-error'));
    modal.appendChild(dueField);

    // priority + repeat
    const prio = el('select', 'input');
    prio.name = 'priority';
    ['low', 'medium', 'high'].forEach((p) => prio.appendChild(option(p, I18n.t('priority.' + p), (editing ? task.priority : 'medium') === p)));
    const rep = el('select', 'input');
    rep.name = 'repeat';
    ['none', 'daily', 'weekly', 'monthly'].forEach((r) => rep.appendChild(option(r, I18n.t('repeat.' + r), (editing ? task.repeat : 'none') === r)));
    const grid = el('div', 'grid-2');
    grid.append(field('task.priority', prio), field('task.repeat', rep));
    modal.appendChild(grid);

    // reminder
    const remind = el('select', 'input');
    remind.name = 'reminder';
    const curRem = editing && task.reminderMinutesBefore !== undefined ? task.reminderMinutesBefore : null;
    REMINDERS.forEach((m) => remind.appendChild(option(m === null ? '' : String(m), I18n.t(m === null ? 'remind.none' : 'remind.' + m), curRem === m)));
    const remField = field('task.remind', remind);
    const remHint = el('div', 'hint', I18n.t('remind.needsDate'));
    remField.appendChild(remHint);
    modal.appendChild(remField);
    function syncReminder() {
      const has = !!due.value;
      remind.disabled = !has;
      remHint.hidden = has;
      if (!has) remind.value = '';
      else if (remind.value === '' && !editing) remind.value = '0'; // sensible default once a date is set
    }
    due.addEventListener('input', syncReminder);
    syncReminder();

    // buttons
    const actions = el('div', 'modal-actions');
    if (editing) {
      const delBtn = el('button', 'icon-btn icon-del');
      delBtn.type = 'button';
      delBtn.innerHTML = Ui.icon('trash');
      delBtn.setAttribute('aria-label', I18n.t('common.delete'));
      delBtn.onclick = async () => {
        closeModal();
        await deleteTask(task);
      };
      actions.appendChild(delBtn);
    }
    const cancel = el('button', 'btn btn-ghost', I18n.t('common.cancel'));
    cancel.type = 'button';
    cancel.onclick = closeModal;
    const save = el('button', 'btn btn-primary', I18n.t('common.save'));
    save.type = 'submit';
    actions.append(cancel, save);
    modal.appendChild(actions);

    modal.addEventListener('submit', async (e) => {
      e.preventDefault();
      Ui.clearErrors(modal);
      if (!title.value.trim()) {
        title.classList.add('invalid');
        modal.querySelector('[data-error-for="title"]').textContent = I18n.errorMessage('TITLE_REQUIRED');
        title.focus();
        return;
      }
      const payload = {
        title: title.value.trim(),
        notes: notes.value,
        list: listSel.value,
        dueDate: due.value ? new Date(due.value).toISOString() : null,
        priority: prio.value,
        repeat: rep.value,
        reminderMinutesBefore: due.value && remind.value !== '' ? Number(remind.value) : null
      };
      Ui.busy(save, true);
      try {
        if (editing) await Api.put('/tasks/' + task._id, payload);
        else await Api.post('/tasks', payload);
        closeModal();
        Ui.toast(I18n.t('task.saved'), 'ok');
        await reloadTasks();
        maybeAskNotifications(payload);
      } catch (err) {
        Ui.busy(save, false);
        Ui.showServerError(modal, err);
      }
    });

    openModal(modal);
    title.focus();
  }

  // The first time a task gets a reminder, politely ask for notification permission.
  async function maybeAskNotifications(payload) {
    if (payload.reminderMinutesBefore === null || !settings().notificationsEnabled || !Notifier.supported()) return;
    if (Notification.permission === 'denied') {
      if (!sessionStorage.getItem('denied_told')) {
        sessionStorage.setItem('denied_told', '1');
        Ui.toast(I18n.t('notif.denied'), 'error', 8000);
      }
      return;
    }
    if (Notification.permission === 'default' && !sessionStorage.getItem('asked_notif')) {
      sessionStorage.setItem('asked_notif', '1');
      const r = await Notifier.enable();
      if (!r.ok && r.reason === 'denied') Ui.toast(I18n.t('notif.denied'), 'error', 8000);
      if (r.ok && r.reason === 'pushOff') Ui.toast(I18n.t('notif.pushOff'), '', 7000);
    }
  }

  // ---------------- edit lists modal ----------------
  function openListsModal() {
    closeDrawer();
    const modal = el('div', 'modal');
    modal.appendChild(el('h2', '', I18n.t('lists.editTitle')));
    const box = el('div');
    modal.appendChild(box);

    function draw() {
      box.innerHTML = '';
      state.lists.forEach((l) => {
        const row = el('div', 'list-edit-row');
        const input = el('input', 'input');
        input.value = I18n.listName(l.name);
        input.maxLength = 40;
        input.setAttribute('aria-label', I18n.t('lists.rename'));
        // rename when the box loses focus or Enter is pressed
        const commit = async () => {
          const v = input.value.trim();
          if (!v || v === I18n.listName(l.name)) { input.value = I18n.listName(l.name); return; }
          try {
            await Api.put('/lists/' + l._id, { name: v });
            l.name = v;
            Ui.toast(I18n.t('lists.saved'), 'ok');
            renderAll();
          } catch (err) {
            Ui.error(err);
            input.value = I18n.listName(l.name);
          }
        };
        input.addEventListener('change', commit);
        input.addEventListener('keydown', (e) => e.key === 'Enter' && (e.preventDefault(), input.blur()));
        row.appendChild(input);
        if (!l.isDefault) {
          const del = el('button', 'icon-btn');
          del.type = 'button';
          del.innerHTML = Ui.icon('trash');
          del.setAttribute('aria-label', I18n.t('common.delete'));
          del.onclick = async () => {
            if (!(await Ui.confirm(I18n.t('lists.deleteConfirm'), { danger: true, okText: I18n.t('common.delete') }))) return;
            try {
              await Api.del('/lists/' + l._id);
              Ui.toast(I18n.t('lists.deleted'));
              await loadAll(true);
              draw();
            } catch (err) {
              Ui.error(err);
            }
          };
          row.appendChild(del);
        } else {
          const lock = el('span', 'tag', '★');
          row.appendChild(lock);
        }
        box.appendChild(row);
      });
    }
    draw();

    // add a new list
    const addRow = el('div', 'list-edit-row');
    const nameIn = el('input', 'input');
    nameIn.placeholder = I18n.t('lists.namePlaceholder');
    nameIn.maxLength = 40;
    const addBtn = el('button', 'btn btn-primary', I18n.t('common.add'));
    addBtn.type = 'button';
    const add = async () => {
      const v = nameIn.value.trim();
      if (!v) return;
      try {
        await Api.post('/lists', { name: v });
        nameIn.value = '';
        Ui.toast(I18n.t('lists.saved'), 'ok');
        await loadAll(true);
        draw();
      } catch (err) {
        Ui.error(err);
      }
    };
    addBtn.onclick = add;
    nameIn.addEventListener('keydown', (e) => e.key === 'Enter' && (e.preventDefault(), add()));
    addRow.append(nameIn, addBtn);
    modal.appendChild(addRow);

    const actions = el('div', 'modal-actions');
    const close = el('button', 'btn btn-ghost', I18n.t('common.close'));
    close.type = 'button';
    close.onclick = closeModal;
    actions.appendChild(close);
    modal.appendChild(actions);
    openModal(modal);
  }

  // ---------------- sort menu ----------------
  function renderSortMenu() {
    const menu = $('sortMenu');
    menu.innerHTML = '';
    SORTS.forEach((s) => {
      const b = el('button', 'nav-item' + (settings().sortOrder === s || (!settings().sortOrder && s === 'due_alpha') ? ' active' : ''));
      b.type = 'button';
      b.appendChild(el('span', 'nav-name', I18n.t('sort.' + s)));
      b.onclick = async () => {
        menu.hidden = true;
        try {
          const data = await Api.put('/user/settings', { sortOrder: s });
          state.user = data.user;
          Api.saveUser(data.user);
          await reloadTasks();
        } catch (err) {
          Ui.error(err);
        }
      };
      menu.appendChild(b);
    });
  }

  // ---------------- drawer ----------------
  function openDrawer() {
    document.body.classList.add('drawer-open');
  }
  function closeDrawer() {
    document.body.classList.remove('drawer-open');
  }

  // ---------------- start ----------------
  async function start() {
    state.user = await Auth.requireLogin();
    if (!state.user) return;
    $('whoami').textContent = state.user.name;

    $('menuBtn').onclick = openDrawer;
    $('scrim').onclick = closeDrawer;
    $('fab').onclick = () => openTaskModal();
    $('editListsBtn').onclick = openListsModal;
    $('themeBtn').onclick = () => Ui.toggleTheme();
    $('logoutBtn').onclick = () => Auth.logout();
    $('sortBtn').onclick = (e) => {
      e.stopPropagation();
      $('sortMenu').hidden = !$('sortMenu').hidden;
    };
    document.addEventListener('click', (e) => {
      if (!$('sortMenu').contains(e.target)) $('sortMenu').hidden = true;
    });
    $('searchBtn').onclick = () => {
      const bar = $('searchbar');
      bar.hidden = !bar.hidden;
      if (!bar.hidden) $('searchInput').focus();
      else {
        $('searchInput').value = '';
        state.search = '';
        renderTasks();
      }
    };
    $('searchInput').addEventListener('input', (e) => {
      state.search = e.target.value;
      renderTasks();
    });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        closeDrawer();
        $('sortMenu').hidden = true;
        if ($('modalRoot').firstChild) closeModal();
      }
    });
    // Re-draw everything when the language changes (the account language is applied after login).
    document.addEventListener('languagechange', () => {
      if (state.loaded) renderAll();
    });

    await Notifier.init();
    await loadAll();
    // If the browser already allowed notifications, make sure this device is subscribed to push.
    if (settings().notificationsEnabled && Notifier.supported() && Notification.permission === 'granted' && !Notifier.isPushActive()) {
      Notifier.enable();
    }
    Notifier.start();
  }

  Ui.ready.then(start);
})();
