// Notifications: Web Push (via service-worker.js) + an in-app fallback that works while the page is open.
(function () {
  const VIBRATION = { off: [], low: [100], medium: [200, 100, 200], high: [400, 150, 400, 150, 400] };
  let registration = null;
  let pushActive = false; // true when this browser is subscribed to server push
  let tasks = [];
  let timer = null;

  function urlBase64ToUint8Array(base64) {
    const padding = '='.repeat((4 - (base64.length % 4)) % 4);
    const raw = atob((base64 + padding).replace(/-/g, '+').replace(/_/g, '/'));
    return Uint8Array.from(raw, (c) => c.charCodeAt(0));
  }

  function beep() {
    try {
      const ctx = new (window.AudioContext || window.webkitAudioContext)();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.frequency.value = 880;
      gain.gain.setValueAtTime(0.15, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.6);
      osc.start();
      osc.stop(ctx.currentTime + 0.6);
    } catch (e) { /* audio not allowed yet */ }
  }

  const Notifier = {
    supported() {
      return 'Notification' in window && 'serviceWorker' in navigator;
    },
    pushSupported() {
      return Notifier.supported() && 'PushManager' in window;
    },
    permission() {
      return Notifier.supported() ? Notification.permission : 'unsupported';
    },

    // Registers the service worker. Needs http://localhost, http://127.0.0.1 or HTTPS.
    async init() {
      if (!('serviceWorker' in navigator)) return;
      try {
        registration = await navigator.serviceWorker.register('service-worker.js');
        await navigator.serviceWorker.ready;
        const sub = Notifier.pushSupported() ? await registration.pushManager.getSubscription() : null;
        pushActive = !!sub && Notification.permission === 'granted';
      } catch (e) {
        console.warn('Service worker could not be registered:', e.message);
      }
    },

    isPushActive() {
      return pushActive;
    },

    // Asks politely, then subscribes this device to push. Returns { ok, reason }.
    //   reason: 'unsupported' | 'denied' | 'declined' | 'pushOff' (granted, but only in-app reminders) | 'error'
    async enable() {
      if (!Notifier.supported()) return { ok: false, reason: 'unsupported' };
      if (Notification.permission === 'denied') return { ok: false, reason: 'denied' };

      if (Notification.permission === 'default') {
        // Our own friendly question first, so the browser's prompt is not a surprise.
        const yes = await Ui.confirm(I18n.t('notif.askTitle') + ' ' + I18n.t('notif.askText'), { okText: I18n.t('notif.allow') });
        if (!yes) return { ok: false, reason: 'declined' };
        const result = await Notification.requestPermission();
        if (result !== 'granted') return { ok: false, reason: 'denied' };
      }
      if (!registration) await Notifier.init();
      if (!Notifier.pushSupported() || !registration) return { ok: true, reason: 'pushOff' };

      try {
        const { publicKey } = await Api.get('/push/public-key');
        let sub = await registration.pushManager.getSubscription();
        if (!sub) {
          sub = await registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: urlBase64ToUint8Array(publicKey) });
        }
        await Api.post('/push/subscribe', { subscription: sub.toJSON() });
        pushActive = true;
        return { ok: true, reason: 'push' };
      } catch (err) {
        if (err.code === 'PUSH_NOT_CONFIGURED') return { ok: true, reason: 'pushOff' };
        console.warn('Push subscribe failed:', err);
        return { ok: true, reason: 'pushOff' };
      }
    },

    async disable() {
      try {
        const sub = registration && (await registration.pushManager.getSubscription());
        if (sub) {
          await Api.del('/push/unsubscribe', { endpoint: sub.endpoint });
          await sub.unsubscribe();
        }
      } catch (e) { /* ignore */ }
      pushActive = false;
    },

    // What the Settings page shows: 'unsupported' | 'denied' | 'push' | 'inapp' | 'off'
    status() {
      if (!Notifier.supported()) return 'unsupported';
      if (Notification.permission === 'denied') return 'denied';
      if (Notification.permission === 'granted') return pushActive ? 'push' : 'inapp';
      return 'off';
    },

    // ---------------- in-app reminders (fallback while the page is open) ----------------
    setTasks(list) {
      tasks = list || [];
    },
    start() {
      if (timer) clearInterval(timer);
      timer = setInterval(Notifier.check, 30000);
      Notifier.check();
    },
    firedMap() {
      try {
        return JSON.parse(localStorage.getItem('fired_reminders') || '{}');
      } catch (e) {
        return {};
      }
    },
    check() {
      const user = Api.getUser();
      if (!user || !user.settings || !user.settings.notificationsEnabled) return;
      if (pushActive) return; // the server sends the push, so we must not notify twice
      const now = Date.now();
      const fired = Notifier.firedMap();
      let changed = false;
      tasks.forEach((t) => {
        if (t.completed || !t.dueDate || t.reminderMinutesBefore === null || t.reminderMinutesBefore === undefined) return;
        const due = new Date(t.dueDate).getTime();
        const remindAt = due - t.reminderMinutesBefore * 60000;
        const key = t._id + ':' + due + ':' + t.reminderMinutesBefore;
        if (remindAt > now || now - remindAt > 24 * 3600000 || fired[key]) return;
        fired[key] = now;
        changed = true;
        Notifier.fire(t, user);
      });
      if (changed) {
        // keep the memory small: drop entries older than 3 days
        Object.keys(fired).forEach((k) => now - fired[k] > 3 * 86400000 && delete fired[k]);
        localStorage.setItem('fired_reminders', JSON.stringify(fired));
      }
    },
    fire(task, user) {
      const s = user.settings;
      const body = task.reminderMinutesBefore === 0 ? I18n.t('reminder.dueNow') : I18n.t('reminder.dueAt', { time: I18n.formatTime(new Date(task.dueDate), s.timeFormat) });
      const title = I18n.t('reminder.title') + ': ' + task.title;
      Ui.toast(title + ' — ' + body, 'ok', 8000);
      if (s.soundEnabled) beep();
      if (navigator.vibrate && VIBRATION[s.vibrationLevel]) navigator.vibrate(VIBRATION[s.vibrationLevel]);
      if (s.voiceEnabled && 'speechSynthesis' in window) {
        const u = new SpeechSynthesisUtterance(title + '. ' + body);
        u.lang = I18n.locale();
        speechSynthesis.speak(u);
      }
      if (Notifier.supported() && Notification.permission === 'granted' && registration) {
        registration.showNotification(title, { body, tag: String(task._id), icon: 'assets/icons/icon-192.png', silent: !s.soundEnabled }).catch(() => {});
      }
    }
  };

  window.Notifier = Notifier;
})();
