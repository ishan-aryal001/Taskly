// Profile page: change name / phone / email / language / password, delete account, log out.
(function () {
  const $ = (id) => document.getElementById(id);
  let user = null;
  let picker = null;

  const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

  async function start() {
    user = await Auth.requireLogin();
    if (!user) return;

    const info = $('infoForm');
    info.elements.name.value = user.name; // (form.name would be the form's own attribute)
    info.elements.email.value = user.email;
    picker = new CountryPicker($('countryPicker'), { iso: 'NP' });
    picker.setByDial(user.phone.countryCode);
    info.elements.phone.value = user.phone.number;
    I18n.fillLangSelect(info.elements.language, user.language);

    // The language changes the page instantly and is saved to the account right away.
    info.elements.language.addEventListener('change', async (e) => {
      await I18n.setLang(e.target.value, { save: true });
      Ui.toast(I18n.t('profile.saved'), 'ok', 1800);
    });
    document.addEventListener('languagechange', () => (info.elements.language.value = I18n.lang));

    // ---- save details ----
    info.addEventListener('submit', async (e) => {
      e.preventDefault();
      Ui.clearErrors(info);
      const name = info.elements.name.value.trim();
      const email = info.elements.email.value.trim().toLowerCase();
      const number = info.elements.phone.value.trim();
      let ok = true;
      const bad = (f, c) => { Ui.fieldError(info, f, c); ok = false; };
      if (name.length < 2 || name.length > 80) bad('name', 'NAME_INVALID');
      if (!EMAIL_RE.test(email)) bad('email', 'EMAIL_INVALID');
      if (!Countries.validatePhone(picker.dial, number)) bad('phone', 'PHONE_INVALID');
      if (!ok) return;

      const btn = info.querySelector('button[type=submit]');
      Ui.busy(btn, true, 'common.loading');
      try {
        const data = await Api.put('/user/profile', { name, email, phone: { countryCode: picker.dial, number }, language: info.elements.language.value });
        user = data.user;
        Api.saveUser(user);
        info.elements.phone.value = user.phone.number; // shown in the cleaned-up form
        Ui.toast(I18n.t('profile.saved'), 'ok');
      } catch (err) {
        Ui.showServerError(info, err);
      }
      Ui.busy(btn, false);
    });

    // ---- change password ----
    const pw = $('passwordForm');
    Ui.bindPassword($('pwCurWrap'));
    Ui.bindPassword($('pwWrap'), $('strength'));
    pw.addEventListener('submit', async (e) => {
      e.preventDefault();
      Ui.clearErrors(pw);
      const cur = pw.elements.currentPassword.value;
      const next = pw.elements.newPassword.value;
      let ok = true;
      if (!cur) { Ui.fieldError(pw, 'currentPassword', 'PASSWORD_REQUIRED'); ok = false; }
      if (!Ui.passwordOk(next)) { Ui.fieldError(pw, 'newPassword', 'PASSWORD_WEAK'); ok = false; }
      if (!ok) return;
      const btn = pw.querySelector('button[type=submit]');
      Ui.busy(btn, true, 'common.loading');
      try {
        await Api.put('/user/password', { currentPassword: cur, newPassword: next });
        pw.reset();
        pw.querySelector('#strength i').style.width = '0';
        pw.querySelector('.strength-label').textContent = '';
        Ui.toast(I18n.t('profile.passwordChanged'), 'ok');
      } catch (err) {
        // a wrong current password belongs under that field
        if (err.code === 'CURRENT_PASSWORD_WRONG') Ui.fieldError(pw, 'currentPassword', err.code);
        else Ui.showServerError(pw, err);
      }
      Ui.busy(btn, false);
    });

    $('logoutBtn').onclick = () => Auth.logout();
    $('deleteBtn').onclick = openDeleteModal;
  }

  // Delete account: confirmation dialog that asks for the password.
  function openDeleteModal() {
    const back = document.createElement('div');
    back.className = 'modal-backdrop';
    back.innerHTML =
      '<form class="modal" novalidate><h2></h2><p class="hint"></p><div class="form-error" hidden></div>' +
      '<div class="field"><div class="pw-wrap" id="delPwWrap"><input class="input" type="password" name="password" autocomplete="current-password"><button type="button" class="pw-toggle"></button></div>' +
      '<div class="field-error" data-error-for="password"></div></div>' +
      '<div class="modal-actions"><button type="button" class="btn btn-ghost" data-no></button><button type="submit" class="btn btn-danger"></button></div></form>';
    const form = back.querySelector('form');
    form.querySelector('h2').textContent = I18n.t('profile.deleteButton');
    form.querySelector('.hint').textContent = I18n.t('profile.deleteWarning') + ' ' + I18n.t('profile.deletePrompt');
    form.querySelector('[data-no]').textContent = I18n.t('common.cancel');
    const del = form.querySelector('button[type=submit]');
    del.textContent = I18n.t('common.delete');
    Ui.bindPassword(form.querySelector('#delPwWrap'));
    const close = () => back.remove();
    form.querySelector('[data-no]').onclick = close;
    back.addEventListener('mousedown', (e) => e.target === back && close());
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      Ui.clearErrors(form);
      const password = form.elements.password.value;
      if (!password) return Ui.fieldError(form, 'password', 'PASSWORD_REQUIRED');
      Ui.busy(del, true, 'common.loading');
      try {
        await Api.del('/user', { password });
        Api.clearSession();
        Ui.toast(I18n.t('profile.deleted'), 'ok');
        setTimeout(() => (location.href = 'signup.html'), 1200);
      } catch (err) {
        Ui.busy(del, false);
        if (err.code === 'CURRENT_PASSWORD_WRONG') Ui.fieldError(form, 'password', err.code);
        else Ui.showServerError(form, err);
      }
    });
    $('modalRoot').appendChild(back);
    form.elements.password.focus();
  }

  Ui.ready.then(start);
})();
