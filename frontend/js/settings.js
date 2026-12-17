// Settings page: every control saves immediately to the user's account.
(function () {
  const $ = (id) => document.getElementById(id);
  let user = null;

  const OPTIONS = {
    theme: ['dark', 'light'],
    timeFormat: ['12', '24'],
    firstDay: ['monday', 'sunday'],
    sortOrder: ['due_alpha', 'due', 'alpha', 'priority', 'created'],
    vibrationLevel: ['off', 'low', 'medium', 'high']
  };
  const LABEL = {
    theme: (v) => I18n.t('theme.' + v),
    timeFormat: (v) => I18n.t('timeFormat.' + v),
    firstDay: (v) => I18n.t('day.' + v),
    sortOrder: (v) => I18n.t('sort.' + v),
    vibrationLevel: (v) => I18n.t('vib.' + v)
  };
  // The select's id -> the name of the setting on the server
  const SETTING_NAME = { theme: 'theme', timeFormat: 'timeFormat', firstDay: 'firstDayOfWeek', sortOrder: 'sortOrder', vibrationLevel: 'vibrationLevel' };
  const SWITCHES = ['notificationsEnabled', 'soundEnabled', 'voiceEnabled', 'daySummaryEnabled', 'scrollToRepeated'];

  async function save(patch) {
    try {
      const data = await Api.put('/user/settings', Object.assign({ timezone: Auth.timezone() }, patch));
      user = data.user;
      Api.saveUser(user);
      Ui.toast(I18n.t('settings.saved'), 'ok', 1500);
      return true;
    } catch (err) {
      Ui.error(err);
      return false;
    }
  }

  // Fills the dropdowns in the current language (called again when the language changes).
  function fillSelects() {
    Object.keys(OPTIONS).forEach((id) => {
      const sel = $(id);
      const current = id === 'theme' ? Ui.theme() : user.settings[SETTING_NAME[id]];
      sel.innerHTML = '';
      OPTIONS[id].forEach((v) => {
        const o = document.createElement('option');
        o.value = v;
        o.textContent = LABEL[id](v);
        sel.appendChild(o);
      });
      sel.value = current;
    });
    I18n.fillLangSelect($('language'), I18n.lang);
  }

  function updateStatus() {
    const notice = $('notifStatus');
    const status = Notifier.status();
    const map = { unsupported: 'notif.unsupported', denied: 'notif.denied', push: 'notif.enabled', inapp: 'notif.pushOff', off: 'notif.disabled' };
    notice.textContent = I18n.t(map[status]);
    notice.className = 'notice' + (status === 'denied' || status === 'unsupported' ? ' warn' : '');
    $('enablePushBtn').hidden = status === 'push' || status === 'unsupported';
    $('testPushBtn').hidden = status === 'unsupported' || status === 'denied' || status === 'off';
  }

  async function start() {
    user = await Auth.requireLogin();
    if (!user) return;
    $('appVersion').textContent = window.CONFIG.APP_VERSION;
    await Notifier.init();

    fillSelects();
    SWITCHES.forEach((k) => ($(k).checked = !!user.settings[k]));
    $('daySummaryTime').value = user.settings.daySummaryTime || '08:00';
    updateStatus();
    document.addEventListener('languagechange', () => {
      fillSelects();
      updateStatus();
    });

    // ---- dropdowns ----
    $('theme').addEventListener('change', (e) => {
      Ui.setTheme(e.target.value, false);
      save({ theme: e.target.value });
    });
    $('language').addEventListener('change', async (e) => {
      await I18n.setLang(e.target.value, { save: true }); // updates the page instantly and saves to the account
      user = Api.getUser() || user;
      Ui.toast(I18n.t('settings.saved'), 'ok', 1500);
    });
    ['timeFormat', 'firstDay', 'sortOrder', 'vibrationLevel'].forEach((id) => {
      $(id).addEventListener('change', (e) => save({ [SETTING_NAME[id]]: e.target.value }));
    });

    // ---- switches ----
    SWITCHES.forEach((k) => {
      $(k).addEventListener('change', async (e) => {
        const on = e.target.checked;
        const ok = await save({ [k]: on });
        if (!ok) { e.target.checked = !on; return; }
        if (k === 'notificationsEnabled') {
          if (on) await enableNotifications();
          else await Notifier.disable();
          updateStatus();
        }
      });
    });
    $('daySummaryTime').addEventListener('change', (e) => {
      if (/^([01]\d|2[0-3]):[0-5]\d$/.test(e.target.value)) save({ daySummaryTime: e.target.value });
    });

    // ---- notification buttons ----
    $('enablePushBtn').onclick = async () => {
      await enableNotifications();
      updateStatus();
    };
    $('testPushBtn').onclick = async () => {
      if (Notifier.isPushActive()) {
        try {
          await Api.post('/push/test');
          Ui.toast(I18n.t('notif.testSent'), 'ok');
        } catch (err) {
          Ui.error(err);
        }
      } else {
        // No server push on this device: show the in-app version of the reminder.
        Notifier.fire({ _id: 'test', title: I18n.t('app.name'), dueDate: new Date().toISOString(), reminderMinutesBefore: 0 }, Api.getUser());
      }
    };

    // ---- backup / restore ----
    $('backupBtn').onclick = async () => {
      try {
        const data = await Api.get('/data/backup');
        const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
        const a = document.createElement('a');
        a.href = URL.createObjectURL(blob);
        a.download = 'taskly-backup-' + new Date().toISOString().slice(0, 10) + '.json';
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(a.href), 1000);
        Ui.toast(I18n.t('settings.backupDone'), 'ok');
      } catch (err) {
        Ui.error(err);
      }
    };
    $('restoreBtn').onclick = () => $('restoreFile').click();
    $('restoreFile').addEventListener('change', async (e) => {
      const file = e.target.files[0];
      e.target.value = '';
      if (!file) return;
      let data;
      try {
        data = JSON.parse(await file.text());
        if (!data || !Array.isArray(data.lists) || !Array.isArray(data.tasks)) throw new Error('bad');
      } catch (err) {
        return Ui.toast(I18n.errorMessage('BACKUP_INVALID'), 'error', 5000);
      }
      if (!(await Ui.confirm(I18n.t('settings.restoreConfirm'), { danger: true, okText: I18n.t('settings.restore') }))) return;
      try {
        const r = await Api.post('/data/restore', data);
        Ui.toast(I18n.t('settings.restoreDone', { tasks: r.tasks }), 'ok');
      } catch (err) {
        Ui.error(err);
      }
    });
  }

  // Turns notifications on for this device and explains the result in plain words.
  async function enableNotifications() {
    const r = await Notifier.enable();
    if (r.reason === 'denied') Ui.toast(I18n.t('notif.denied'), 'error', 8000);
    else if (r.reason === 'unsupported') Ui.toast(I18n.t('notif.unsupported'), 'error', 6000);
    else if (r.reason === 'pushOff') Ui.toast(I18n.t('notif.pushOff'), '', 7000);
    else if (r.reason === 'push') Ui.toast(I18n.t('notif.enabled'), 'ok');
  }

  Ui.ready.then(start);
})();
