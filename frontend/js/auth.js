// Shared UI helpers (Ui), login helpers (Auth), and the logic of the
// index / login / signup / forgot-password / reset pages.
// Each page has <body data-page="..."> which tells this file which page logic to run.
(function () {
  // ======================================================================
  // Ui: icons, toasts, confirm dialog, theme, small form helpers
  // ======================================================================
  const ICONS = {
    menu: '<line x1="3" y1="6" x2="21" y2="6"/><line x1="3" y1="12" x2="21" y2="12"/><line x1="3" y1="18" x2="21" y2="18"/>',
    search: '<circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/>',
    close: '<line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>',
    plus: '<line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/>',
    check: '<polyline points="20 6 9 17 4 12"/>',
    checkCircle: '<path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/>',
    edit: '<path d="M12 20h9"/><path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"/>',
    trash: '<polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6M14 11v6M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/>',
    settings: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/>',
    user: '<path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>',
    logout: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/>',
    sun: '<circle cx="12" cy="12" r="5"/><line x1="12" y1="1" x2="12" y2="3"/><line x1="12" y1="21" x2="12" y2="23"/><line x1="4.22" y1="4.22" x2="5.64" y2="5.64"/><line x1="18.36" y1="18.36" x2="19.78" y2="19.78"/><line x1="1" y1="12" x2="3" y2="12"/><line x1="21" y1="12" x2="23" y2="12"/><line x1="4.22" y1="19.78" x2="5.64" y2="18.36"/><line x1="18.36" y1="5.64" x2="19.78" y2="4.22"/>',
    moon: '<path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/>',
    sort: '<path d="M3 6h18M6 12h12M10 18h4"/>',
    bell: '<path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/>',
    repeat: '<polyline points="17 1 21 5 17 9"/><path d="M3 11V9a4 4 0 0 1 4-4h14"/><polyline points="7 23 3 19 7 15"/><path d="M21 13v2a4 4 0 0 1-4 4H3"/>',
    tag: '<path d="M20.59 13.41l-7.17 7.17a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82z"/><line x1="7" y1="7" x2="7.01" y2="7"/>',
    eye: '<path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/>',
    eyeOff: '<path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"/><line x1="1" y1="1" x2="23" y2="23"/>',
    clock: '<circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/>',
    back: '<line x1="19" y1="12" x2="5" y2="12"/><polyline points="12 19 5 12 12 5"/>',
    alert: '<circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/>',
    inbox: '<polyline points="22 12 16 12 14 15 10 15 8 12 2 12"/><path d="M5.45 5.11L2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11z"/>',
    layers: '<polygon points="12 2 2 7 12 12 22 7 12 2"/><polyline points="2 17 12 22 22 17"/><polyline points="2 12 12 17 22 12"/>'
  };

  const Ui = {
    icon(name) {
      return '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true">' + (ICONS[name] || '') + '</svg>';
    },
    // Replaces <span data-icon="menu"></span> with the SVG icon.
    hydrateIcons(root) {
      (root || document).querySelectorAll('[data-icon]').forEach((el) => {
        el.innerHTML = Ui.icon(el.dataset.icon);
      });
    },

    // ---------- toast messages ----------
    toast(message, type, ms) {
      let box = document.getElementById('toasts');
      if (!box) {
        box = document.createElement('div');
        box.id = 'toasts';
        box.className = 'toasts';
        box.setAttribute('role', 'status');
        box.setAttribute('aria-live', 'polite');
        document.body.appendChild(box);
      }
      const el = document.createElement('div');
      el.className = 'toast ' + (type || '');
      el.textContent = message;
      box.appendChild(el);
      setTimeout(() => {
        el.classList.add('leaving');
        setTimeout(() => el.remove(), 300);
      }, ms || 3500);
    },
    error(err) {
      Ui.toast(I18n.errorMessage(err), 'error', 5000);
    },

    // ---------- confirm dialog (returns a Promise<boolean>) ----------
    confirm(message, opts) {
      opts = opts || {};
      return new Promise((resolve) => {
        const back = document.createElement('div');
        back.className = 'modal-backdrop';
        back.innerHTML =
          '<div class="modal" role="alertdialog" aria-modal="true"><h2></h2><div class="modal-actions">' +
          '<button class="btn btn-ghost" data-no></button><button class="btn ' + (opts.danger ? 'btn-danger' : 'btn-primary') + '" data-yes></button></div></div>';
        back.querySelector('h2').textContent = message;
        back.querySelector('[data-no]').textContent = I18n.t('common.cancel');
        back.querySelector('[data-yes]').textContent = opts.okText || I18n.t('common.confirm');
        const done = (v) => {
          document.removeEventListener('keydown', onKey);
          back.remove();
          resolve(v);
        };
        const onKey = (e) => e.key === 'Escape' && done(false);
        document.addEventListener('keydown', onKey);
        back.addEventListener('click', (e) => e.target === back && done(false));
        back.querySelector('[data-no]').onclick = () => done(false);
        back.querySelector('[data-yes]').onclick = () => done(true);
        document.body.appendChild(back);
        back.querySelector('[data-no]').focus();
      });
    },

    // ---------- theme (dark / light), remembered in localStorage and in the account ----------
    theme() {
      return document.documentElement.dataset.theme || 'dark';
    },
    setTheme(theme, saveToAccount) {
      document.documentElement.dataset.theme = theme;
      localStorage.setItem('theme', theme);
      document.querySelectorAll('[data-theme-icon]').forEach((el) => (el.innerHTML = Ui.icon(theme === 'dark' ? 'sun' : 'moon')));
      const meta = document.querySelector('meta[name="theme-color"]');
      if (meta) meta.content = theme === 'dark' ? '#0d1523' : '#e7ecf1';
      if (saveToAccount && Api.getToken()) {
        Api.put('/user/settings', { theme }).then((d) => Api.saveUser(d.user)).catch(() => {});
      }
    },
    toggleTheme() {
      Ui.setTheme(Ui.theme() === 'dark' ? 'light' : 'dark', true);
    },

    // ---------- forms ----------
    // Disables a button and shows a "loading" label while a request runs.
    busy(btn, on, busyKey) {
      if (!btn) return;
      if (on) {
        btn.dataset.label = btn.textContent;
        btn.disabled = true;
        if (busyKey) btn.textContent = I18n.t(busyKey);
      } else {
        btn.disabled = false;
        if (btn.dataset.label) btn.textContent = btn.dataset.label;
      }
    },
    clearErrors(form) {
      form.querySelectorAll('.invalid').forEach((el) => el.classList.remove('invalid'));
      form.querySelectorAll('.field-error').forEach((el) => (el.textContent = ''));
      const top = form.querySelector('.form-error');
      if (top) top.hidden = true;
    },
    // Shows an error under the field named "name" (matches data-error-for="name").
    fieldError(form, field, code) {
      const slot = form.querySelector('[data-error-for="' + field + '"]');
      if (!slot) return false;
      slot.textContent = I18n.errorMessage(code);
      const input = form.querySelector('[name="' + field + '"]');
      if (input) input.classList.add('invalid');
      return true;
    },
    formError(form, errOrCode) {
      const top = form.querySelector('.form-error');
      if (!top) return Ui.error(errOrCode);
      top.textContent = I18n.errorMessage(errOrCode);
      top.hidden = false;
    },
    // Puts each server "fields" error under its input; shows the rest at the top.
    showServerError(form, err) {
      let handled = false;
      (err.fields || []).forEach((f) => {
        if (Ui.fieldError(form, f.field, f.code)) handled = true;
      });
      if (!handled) Ui.formError(form, err);
    },
    passwordScore(pw) {
      let s = 0;
      if (pw.length >= 8) s++;
      if (pw.length >= 12) s++;
      if (/[A-Za-z]/.test(pw) && /\d/.test(pw)) s++;
      if (/[^A-Za-z0-9]/.test(pw) || (/[a-z]/.test(pw) && /[A-Z]/.test(pw))) s++;
      return Math.min(s, 4);
    },
    passwordOk(pw) {
      return pw.length >= 8 && pw.length <= 100 && /[A-Za-z]/.test(pw) && /\d/.test(pw);
    },
    // Wires up the show/hide button and (optionally) the strength bar inside a .pw-wrap container.
    bindPassword(wrap, strengthEl) {
      const input = wrap.querySelector('input');
      const btn = wrap.querySelector('.pw-toggle');
      const sync = () => {
        const shown = input.type === 'text';
        btn.innerHTML = Ui.icon(shown ? 'eyeOff' : 'eye');
        btn.setAttribute('aria-label', I18n.t(shown ? 'auth.hide' : 'auth.show'));
      };
      btn.addEventListener('click', () => {
        input.type = input.type === 'password' ? 'text' : 'password';
        sync();
      });
      document.addEventListener('languagechange', sync);
      sync();
      if (strengthEl) {
        const bar = strengthEl.querySelector('i');
        const label = strengthEl.querySelector('.strength-label');
        const colors = ['#ff6b81', '#ff6b81', '#ffb84d', '#3ddc97', '#3ddc97'];
        const names = ['weak', 'weak', 'fair', 'good', 'strong'];
        const update = () => {
          const pw = input.value;
          const score = pw ? Ui.passwordScore(pw) : 0;
          bar.style.width = (pw ? Math.max(score, 1) * 25 : 0) + '%';
          bar.style.background = colors[score];
          label.textContent = pw ? I18n.t('auth.strength.' + names[score]) : '';
        };
        input.addEventListener('input', update);
        document.addEventListener('languagechange', update);
        update();
      }
    }
  };

  // ======================================================================
  // Auth: session helpers
  // ======================================================================
  const Auth = {
    timezone() {
      try {
        return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
      } catch (e) {
        return 'UTC';
      }
    },
    // Pages that need a login call this first. Returns the user, or null (and redirects).
    async requireLogin() {
      if (!Api.getToken()) {
        location.replace('login.html');
        return null;
      }
      try {
        const data = await Api.get('/auth/me');
        Api.saveUser(data.user);
        Auth.applyUserPrefs(data.user);
        return data.user;
      } catch (err) {
        if (err.code === 'NETWORK_ERROR') {
          // Server unreachable: keep going with the saved copy so the page can show a friendly error.
          return Api.getUser();
        }
        return null; // api.js already redirected on 401
      }
    },
    // The account is the source of truth for theme and language.
    async applyUserPrefs(user) {
      if (user.settings && user.settings.theme) Ui.setTheme(user.settings.theme, false);
      if (user.language && user.language !== I18n.lang) await I18n.setLang(user.language, { save: false });
    },
    async startSession(data, remember) {
      Api.saveSession(data.token, data.user, remember);
      await Auth.applyUserPrefs(data.user);
      location.href = 'app.html';
    },
    logout() {
      Api.clearSession();
      location.href = 'login.html';
    }
  };

  // ======================================================================
  // Page logic
  // ======================================================================
  const pages = {
    index() {
      location.replace(Api.getToken() ? 'app.html' : 'login.html');
    },

    login() {
      if (Api.getToken()) return location.replace('app.html');
      const form = document.getElementById('loginForm');
      I18n.fillLangSelect(document.getElementById('langSelect'));
      document.getElementById('langSelect').addEventListener('change', (e) => I18n.setLang(e.target.value));
      Ui.bindPassword(form.querySelector('.pw-wrap'));

      form.addEventListener('submit', async (e) => {
        e.preventDefault();
        Ui.clearErrors(form);
        const identifier = form.identifier.value.trim();
        const password = form.password.value;
        let ok = true;
        if (!identifier) { Ui.fieldError(form, 'identifier', 'IDENTIFIER_REQUIRED'); ok = false; }
        if (!password) { Ui.fieldError(form, 'password', 'PASSWORD_REQUIRED'); ok = false; }
        if (!ok) return;

        const btn = form.querySelector('button[type=submit]');
        Ui.busy(btn, true, 'auth.signingIn');
        try {
          const remember = form.remember.checked;
          const data = await Api.post('/auth/login', { identifier, password, remember, timezone: Auth.timezone() });
          await Auth.startSession(data, remember);
        } catch (err) {
          Ui.busy(btn, false);
          Ui.showServerError(form, err);
        }
      });
    },

    signup() {
      if (Api.getToken()) return location.replace('app.html');
      const form = document.getElementById('signupForm');
      const picker = new CountryPicker(document.getElementById('countryPicker'), { iso: 'NP' }); // Nepal +977 by default
      I18n.fillLangSelect(form.language, I18n.lang);
      form.language.addEventListener('change', (e) => I18n.setLang(e.target.value));
      document.addEventListener('languagechange', () => (form.language.value = I18n.lang));
      Ui.bindPassword(document.getElementById('pwWrap'), document.getElementById('strength'));
      Ui.bindPassword(document.getElementById('pw2Wrap'));

      form.addEventListener('submit', async (e) => {
        e.preventDefault();
        Ui.clearErrors(form);
        const v = {
          name: form.elements.name.value.trim(), // (form.name would be the form's own name attribute)
          email: form.email.value.trim().toLowerCase(),
          number: form.elements.phone.value.trim(),
          password: form.password.value,
          confirm: form.confirmPassword.value
        };
        // ---- checks in the browser (the server checks everything again) ----
        let ok = true;
        const bad = (field, code) => { Ui.fieldError(form, field, code); ok = false; };
        if (v.name.length < 2 || v.name.length > 80) bad('name', 'NAME_INVALID');
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v.email)) bad('email', 'EMAIL_INVALID');
        if (!Countries.validatePhone(picker.dial, v.number)) bad('phone', 'PHONE_INVALID');
        if (!Ui.passwordOk(v.password)) bad('password', 'PASSWORD_WEAK');
        if (v.confirm !== v.password) bad('confirmPassword', 'PASSWORD_MISMATCH');
        if (!ok) return;

        const btn = form.querySelector('button[type=submit]');
        Ui.busy(btn, true, 'auth.creating');
        try {
          const data = await Api.post('/auth/signup', {
            name: v.name,
            email: v.email,
            phone: { countryCode: picker.dial, number: v.number },
            password: v.password,
            language: form.language.value,
            theme: Ui.theme(),
            timezone: Auth.timezone()
          });
          await Auth.startSession(data, true);
        } catch (err) {
          Ui.busy(btn, false);
          Ui.showServerError(form, err);
        }
      });
    },

    forgot() {
      const form = document.getElementById('forgotForm');
      I18n.fillLangSelect(document.getElementById('langSelect'));
      document.getElementById('langSelect').addEventListener('change', (e) => I18n.setLang(e.target.value));
      form.addEventListener('submit', async (e) => {
        e.preventDefault();
        Ui.clearErrors(form);
        const ok = document.getElementById('sentMsg');
        ok.hidden = true;
        const email = form.email.value.trim().toLowerCase();
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) return Ui.fieldError(form, 'email', 'EMAIL_INVALID');
        const btn = form.querySelector('button[type=submit]');
        Ui.busy(btn, true, 'auth.sending');
        try {
          await Api.post('/auth/forgot-password', { email });
          ok.hidden = false;
        } catch (err) {
          Ui.showServerError(form, err);
        }
        Ui.busy(btn, false);
      });
    },

    reset() {
      const form = document.getElementById('resetForm');
      I18n.fillLangSelect(document.getElementById('langSelect'));
      document.getElementById('langSelect').addEventListener('change', (e) => I18n.setLang(e.target.value));
      Ui.bindPassword(document.getElementById('pwWrap'), document.getElementById('strength'));
      Ui.bindPassword(document.getElementById('pw2Wrap'));
      const token = new URLSearchParams(location.search).get('token');
      if (!token) {
        form.hidden = true;
        document.getElementById('noToken').hidden = false;
        return;
      }
      form.addEventListener('submit', async (e) => {
        e.preventDefault();
        Ui.clearErrors(form);
        const password = form.password.value;
        let ok = true;
        if (!Ui.passwordOk(password)) { Ui.fieldError(form, 'password', 'PASSWORD_WEAK'); ok = false; }
        if (form.confirmPassword.value !== password) { Ui.fieldError(form, 'confirmPassword', 'PASSWORD_MISMATCH'); ok = false; }
        if (!ok) return;
        const btn = form.querySelector('button[type=submit]');
        Ui.busy(btn, true, 'common.loading');
        try {
          await Api.post('/auth/reset-password', { token, password });
          form.hidden = true;
          document.getElementById('doneMsg').hidden = false;
        } catch (err) {
          Ui.busy(btn, false);
          Ui.showServerError(form, err);
        }
      });
    }
  };

  // Other pages (app, settings, profile) wait for Ui.ready before they start,
  // so that translations are loaded first:  Ui.ready.then(startMyPage)
  let readyResolve;
  Ui.ready = new Promise((res) => (readyResolve = res));

  window.Ui = Ui;
  window.Auth = Auth;

  // Start the page logic. Pages without a handler here (app, settings, profile) run their own script.
  document.addEventListener('DOMContentLoaded', async () => {
    Ui.hydrateIcons();
    Ui.setTheme(document.documentElement.dataset.theme || 'dark', false);
    await I18n.init();
    // Free Render servers sleep when idle: if the first request is slow, say why (once per page).
    let slowShown = false;
    document.addEventListener('api-slow', () => {
      if (slowShown) return;
      slowShown = true;
      Ui.toast(I18n.t('net.waking'), '', 9000);
    });
    const page = document.body.dataset.page;
    if (pages[page]) pages[page]();
    readyResolve();
  });
})();
