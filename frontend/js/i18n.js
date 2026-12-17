// Translations. All visible text comes from locales/<lang>.json.
// In HTML:  data-i18n="key"  (text),  data-i18n-placeholder="key",  data-i18n-title="key",  data-i18n-aria="key"
// In JS:    I18n.t("key", { n: 3 })
(function () {
  const LANGS = [
    { code: 'ne', label: 'नेपाली', locale: 'ne-NP' },
    { code: 'en', label: 'English', locale: 'en-US' },
    { code: 'zh', label: '中文', locale: 'zh-CN' },
    { code: 'hi', label: 'हिन्दी', locale: 'hi-IN' }
  ];
  const cache = {}; // loaded language files

  async function load(code) {
    if (cache[code]) return cache[code];
    try {
      const res = await fetch('locales/' + code + '.json');
      if (!res.ok) throw new Error('HTTP ' + res.status);
      cache[code] = await res.json();
    } catch (e) {
      console.error('Could not load locales/' + code + '.json (open the site through Live Server, not by double-clicking the file).', e);
      cache[code] = {};
    }
    return cache[code];
  }

  const I18n = {
    langs: LANGS,
    lang: 'en',

    // Picks the saved language (or the logged-in user's, or English), loads it and translates the page.
    async init() {
      const user = window.Api ? Api.getUser() : null;
      const saved = localStorage.getItem('lang');
      const wanted = saved || (user && user.language) || 'en';
      await I18n.setLang(LANGS.some((l) => l.code === wanted) ? wanted : 'en', { save: false });
    },

    // save:true also stores the choice in the user's account (when logged in).
    async setLang(code, opts) {
      opts = opts || {};
      await load('en'); // English is the fallback for any missing key
      await load(code);
      I18n.lang = code;
      localStorage.setItem('lang', code);
      document.documentElement.lang = code;
      I18n.apply(document);
      document.dispatchEvent(new CustomEvent('languagechange', { detail: { lang: code } }));
      if (opts.save && window.Api && Api.getToken()) {
        try {
          const data = await Api.put('/user/profile', { language: code });
          Api.saveUser(data.user);
        } catch (e) {
          /* the UI already changed; saving to the account can fail silently */
        }
      }
    },

    t(key, vars) {
      let s = (cache[I18n.lang] && cache[I18n.lang][key]) || (cache.en && cache.en[key]) || key;
      if (vars) Object.keys(vars).forEach((k) => (s = s.split('{' + k + '}').join(vars[k])));
      return s;
    },

    has(key) {
      return !!((cache[I18n.lang] && cache[I18n.lang][key]) || (cache.en && cache.en[key]));
    },

    // Translates every marked element inside root.
    apply(root) {
      root = root || document;
      root.querySelectorAll('[data-i18n]').forEach((el) => (el.textContent = I18n.t(el.dataset.i18n)));
      root.querySelectorAll('[data-i18n-placeholder]').forEach((el) => el.setAttribute('placeholder', I18n.t(el.dataset.i18nPlaceholder)));
      root.querySelectorAll('[data-i18n-title]').forEach((el) => el.setAttribute('title', I18n.t(el.dataset.i18nTitle)));
      root.querySelectorAll('[data-i18n-aria]').forEach((el) => el.setAttribute('aria-label', I18n.t(el.dataset.i18nAria)));
    },

    // Turns a backend error code (or a thrown error) into text in the current language.
    errorMessage(errOrCode) {
      const code = typeof errOrCode === 'string' ? errOrCode : (errOrCode && errOrCode.code) || 'UNKNOWN';
      if (code === 'NETWORK_ERROR') return I18n.t('err.NETWORK_ERROR') + ' [' + window.CONFIG.API_BASE_URL + ']';
      if (I18n.has('err.' + code)) return I18n.t('err.' + code);
      if (/_INVALID$/.test(code)) return I18n.t('err.INVALID_VALUE');
      return I18n.t('err.UNKNOWN');
    },

    // Default list names are translated; custom names stay as the user typed them.
    listName(name) {
      return I18n.has('lists.' + name) && ['Default', 'Personal', 'Shopping', 'Wishlist', 'Work'].includes(name) ? I18n.t('lists.' + name) : name;
    },

    locale() {
      const l = LANGS.find((x) => x.code === I18n.lang);
      return l ? l.locale : 'en-US';
    },

    // Fills a <select> with the 4 languages (Nepali, English, Chinese, Hindi).
    fillLangSelect(select, selected) {
      select.innerHTML = '';
      LANGS.forEach((l) => {
        const o = document.createElement('option');
        o.value = l.code;
        o.textContent = l.label;
        select.appendChild(o);
      });
      select.value = selected || I18n.lang;
    },

    // ---- Date and time formatting (per language and the 12/24-hour setting) ----
    formatTime(date, timeFormat) {
      return new Intl.DateTimeFormat(I18n.locale(), { hour: 'numeric', minute: '2-digit', hour12: timeFormat !== '24' }).format(date);
    },
    formatDate(date) {
      const sameYear = date.getFullYear() === new Date().getFullYear();
      return new Intl.DateTimeFormat(I18n.locale(), sameYear ? { month: 'short', day: 'numeric' } : { year: 'numeric', month: 'short', day: 'numeric' }).format(date);
    },
    // "Today, 3:30 PM" / "Tomorrow, 9:00 AM" / "Dec 20, 6:00 PM"
    formatDue(value, timeFormat) {
      const d = new Date(value);
      const startOfDay = (x) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
      const diffDays = Math.round((startOfDay(d) - startOfDay(new Date())) / 86400000);
      let dayText;
      if (diffDays === 0) dayText = I18n.t('due.today');
      else if (diffDays === 1) dayText = I18n.t('due.tomorrow');
      else dayText = I18n.formatDate(d);
      return dayText + ', ' + I18n.formatTime(d, timeFormat);
    }
  };

  window.I18n = I18n;
})();
