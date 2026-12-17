// All communication with the backend goes through this file.
// Other files call Api.get / Api.post / ... and never use fetch for the API directly.
(function () {
  const TOKEN_KEY = 'todo_token';
  const USER_KEY = 'todo_user';

  // "Remember me" ON  -> localStorage (stays after closing the browser)
  // "Remember me" OFF -> sessionStorage (cleared when the tab closes)
  function storageWithToken() {
    if (localStorage.getItem(TOKEN_KEY)) return localStorage;
    if (sessionStorage.getItem(TOKEN_KEY)) return sessionStorage;
    return null;
  }

  const Api = {
    getToken() {
      const s = storageWithToken();
      return s ? s.getItem(TOKEN_KEY) : null;
    },
    // Saves the login. remember=true uses localStorage, otherwise sessionStorage.
    saveSession(token, user, remember) {
      Api.clearSession();
      const s = remember ? localStorage : sessionStorage;
      s.setItem(TOKEN_KEY, token);
      s.setItem(USER_KEY, JSON.stringify(user));
    },
    clearSession() {
      [localStorage, sessionStorage].forEach((s) => {
        s.removeItem(TOKEN_KEY);
        s.removeItem(USER_KEY);
      });
    },
    getUser() {
      const s = storageWithToken();
      try {
        return s ? JSON.parse(s.getItem(USER_KEY)) : null;
      } catch (e) {
        return null;
      }
    },
    saveUser(user) {
      const s = storageWithToken();
      if (s) s.setItem(USER_KEY, JSON.stringify(user));
    },

    // Core request function. Throws an Error with .code (like "EMAIL_TAKEN"), .status and .fields.
    async request(method, path, body) {
      // Forgot to paste the Render address into js/config.js after deploying?
      if (/YOUR-BACKEND/.test(window.CONFIG.API_BASE_URL)) {
        const e = new Error('API_NOT_CONFIGURED');
        e.code = 'API_NOT_CONFIGURED';
        throw e;
      }
      const headers = { 'Content-Type': 'application/json' };
      const token = Api.getToken();
      if (token) headers.Authorization = 'Bearer ' + token;

      // The free Render plan sleeps when idle and needs up to a minute to wake up: tell the user.
      const slowTimer = setTimeout(() => document.dispatchEvent(new CustomEvent('api-slow')), 5000);
      let res;
      try {
        res = await fetch(window.CONFIG.API_BASE_URL + path, {
          method,
          headers,
          body: body === undefined ? undefined : JSON.stringify(body)
        });
      } catch (networkError) {
        clearTimeout(slowTimer);
        // Server off, wrong API_BASE_URL, or blocked by CORS
        const err = new Error('NETWORK_ERROR');
        err.code = 'NETWORK_ERROR';
        throw err;
      }

      clearTimeout(slowTimer);
      let data = null;
      try {
        data = await res.json();
      } catch (e) {
        /* empty body */
      }

      if (!res.ok) {
        const info = (data && data.error) || {};
        const err = new Error(info.message || 'Request failed');
        err.code = info.code || 'SERVER_ERROR';
        err.status = res.status;
        err.fields = info.fields || [];
        // The login expired: clear it and go to the login page.
        if (res.status === 401 && (err.code === 'TOKEN_INVALID' || err.code === 'AUTH_REQUIRED')) {
          Api.clearSession();
          if (!/login\.html|signup\.html|forgot-password\.html|reset\.html/.test(location.pathname)) {
            location.href = 'login.html';
          }
        }
        throw err;
      }
      return data;
    },

    get: (path) => Api.request('GET', path),
    post: (path, body) => Api.request('POST', path, body || {}),
    put: (path, body) => Api.request('PUT', path, body || {}),
    patch: (path, body) => Api.request('PATCH', path, body || {}),
    del: (path, body) => Api.request('DELETE', path, body)
  };

  window.Api = Api;
})();
