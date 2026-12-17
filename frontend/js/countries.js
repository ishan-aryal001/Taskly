// Every country with its calling code, plus the searchable country-code picker used on
// the Sign Up and Profile pages.
// Data format: "ISO2|English name|dial code (no plus)".
(function () {
  const RAW = [
    'AF|Afghanistan|93','AX|Åland Islands|358','AL|Albania|355','DZ|Algeria|213','AS|American Samoa|1','AD|Andorra|376','AO|Angola|244','AI|Anguilla|1',
    'AG|Antigua and Barbuda|1','AR|Argentina|54','AM|Armenia|374','AW|Aruba|297','AU|Australia|61','AT|Austria|43','AZ|Azerbaijan|994','BS|Bahamas|1',
    'BH|Bahrain|973','BD|Bangladesh|880','BB|Barbados|1','BY|Belarus|375','BE|Belgium|32','BZ|Belize|501','BJ|Benin|229','BM|Bermuda|1','BT|Bhutan|975',
    'BO|Bolivia|591','BQ|Bonaire, Sint Eustatius and Saba|599','BA|Bosnia and Herzegovina|387','BW|Botswana|267','BR|Brazil|55','VG|British Virgin Islands|1',
    'BN|Brunei|673','BG|Bulgaria|359','BF|Burkina Faso|226','BI|Burundi|257','KH|Cambodia|855','CM|Cameroon|237','CA|Canada|1','CV|Cape Verde|238',
    'KY|Cayman Islands|1','CF|Central African Republic|236','TD|Chad|235','CL|Chile|56','CN|China|86','CX|Christmas Island|61','CC|Cocos (Keeling) Islands|61',
    'CO|Colombia|57','KM|Comoros|269','CG|Congo (Republic)|242','CD|Congo (DR)|243','CK|Cook Islands|682','CR|Costa Rica|506','CI|Côte d’Ivoire|225',
    'HR|Croatia|385','CU|Cuba|53','CW|Curaçao|599','CY|Cyprus|357','CZ|Czechia|420','DK|Denmark|45','DJ|Djibouti|253','DM|Dominica|1','DO|Dominican Republic|1',
    'EC|Ecuador|593','EG|Egypt|20','SV|El Salvador|503','GQ|Equatorial Guinea|240','ER|Eritrea|291','EE|Estonia|372','SZ|Eswatini|268','ET|Ethiopia|251',
    'FK|Falkland Islands|500','FO|Faroe Islands|298','FJ|Fiji|679','FI|Finland|358','FR|France|33','GF|French Guiana|594','PF|French Polynesia|689',
    'GA|Gabon|241','GM|Gambia|220','GE|Georgia|995','DE|Germany|49','GH|Ghana|233','GI|Gibraltar|350','GR|Greece|30','GL|Greenland|299','GD|Grenada|1',
    'GP|Guadeloupe|590','GU|Guam|1','GT|Guatemala|502','GG|Guernsey|44','GN|Guinea|224','GW|Guinea-Bissau|245','GY|Guyana|592','HT|Haiti|509',
    'HN|Honduras|504','HK|Hong Kong|852','HU|Hungary|36','IS|Iceland|354','IN|India|91','ID|Indonesia|62','IR|Iran|98','IQ|Iraq|964','IE|Ireland|353',
    'IM|Isle of Man|44','IL|Israel|972','IT|Italy|39','JM|Jamaica|1','JP|Japan|81','JE|Jersey|44','JO|Jordan|962','KZ|Kazakhstan|7','KE|Kenya|254',
    'KI|Kiribati|686','XK|Kosovo|383','KW|Kuwait|965','KG|Kyrgyzstan|996','LA|Laos|856','LV|Latvia|371','LB|Lebanon|961','LS|Lesotho|266','LR|Liberia|231',
    'LY|Libya|218','LI|Liechtenstein|423','LT|Lithuania|370','LU|Luxembourg|352','MO|Macao|853','MG|Madagascar|261','MW|Malawi|265','MY|Malaysia|60',
    'MV|Maldives|960','ML|Mali|223','MT|Malta|356','MH|Marshall Islands|692','MQ|Martinique|596','MR|Mauritania|222','MU|Mauritius|230','YT|Mayotte|262',
    'MX|Mexico|52','FM|Micronesia|691','MD|Moldova|373','MC|Monaco|377','MN|Mongolia|976','ME|Montenegro|382','MS|Montserrat|1','MA|Morocco|212',
    'MZ|Mozambique|258','MM|Myanmar|95','NA|Namibia|264','NR|Nauru|674','NP|Nepal|977','NL|Netherlands|31','NC|New Caledonia|687','NZ|New Zealand|64',
    'NI|Nicaragua|505','NE|Niger|227','NG|Nigeria|234','NU|Niue|683','NF|Norfolk Island|672','KP|North Korea|850','MK|North Macedonia|389',
    'MP|Northern Mariana Islands|1','NO|Norway|47','OM|Oman|968','PK|Pakistan|92','PW|Palau|680','PS|Palestine|970','PA|Panama|507','PG|Papua New Guinea|675',
    'PY|Paraguay|595','PE|Peru|51','PH|Philippines|63','PL|Poland|48','PT|Portugal|351','PR|Puerto Rico|1','QA|Qatar|974','RE|Réunion|262','RO|Romania|40',
    'RU|Russia|7','RW|Rwanda|250','BL|Saint Barthélemy|590','SH|Saint Helena|290','KN|Saint Kitts and Nevis|1','LC|Saint Lucia|1','MF|Saint Martin|590',
    'PM|Saint Pierre and Miquelon|508','VC|Saint Vincent and the Grenadines|1','WS|Samoa|685','SM|San Marino|378','ST|São Tomé and Príncipe|239',
    'SA|Saudi Arabia|966','SN|Senegal|221','RS|Serbia|381','SC|Seychelles|248','SL|Sierra Leone|232','SG|Singapore|65','SX|Sint Maarten|1','SK|Slovakia|421',
    'SI|Slovenia|386','SB|Solomon Islands|677','SO|Somalia|252','ZA|South Africa|27','KR|South Korea|82','SS|South Sudan|211','ES|Spain|34','LK|Sri Lanka|94',
    'SD|Sudan|249','SR|Suriname|597','SJ|Svalbard and Jan Mayen|47','SE|Sweden|46','CH|Switzerland|41','SY|Syria|963','TW|Taiwan|886','TJ|Tajikistan|992',
    'TZ|Tanzania|255','TH|Thailand|66','TL|Timor-Leste|670','TG|Togo|228','TK|Tokelau|690','TO|Tonga|676','TT|Trinidad and Tobago|1','TN|Tunisia|216',
    'TR|Türkiye|90','TM|Turkmenistan|993','TC|Turks and Caicos Islands|1','TV|Tuvalu|688','UG|Uganda|256','UA|Ukraine|380','AE|United Arab Emirates|971',
    'GB|United Kingdom|44','US|United States|1','UY|Uruguay|598','VI|U.S. Virgin Islands|1','UZ|Uzbekistan|998','VU|Vanuatu|678','VA|Vatican City|379',
    'VE|Venezuela|58','VN|Vietnam|84','WF|Wallis and Futuna|681','EH|Western Sahara|212','YE|Yemen|967','ZM|Zambia|260','ZW|Zimbabwe|263'
  ];

  const COUNTRIES = RAW.map((r) => {
    const p = r.split('|');
    return { iso: p[0], name: p[1], dial: p[2] };
  });

  // When several countries share a calling code, this one is chosen when only the code is known.
  const MAIN_FOR_DIAL = { '1': 'US', '7': 'RU', '39': 'IT', '44': 'GB', '47': 'NO', '61': 'AU', '212': 'MA', '262': 'RE', '358': 'FI', '590': 'GP', '599': 'CW' };

  function byIso(iso) {
    return COUNTRIES.find((c) => c.iso === iso);
  }
  function byDial(dial) {
    dial = String(dial || '').replace('+', '');
    return byIso(MAIN_FOR_DIAL[dial]) || COUNTRIES.find((c) => c.dial === dial);
  }
  // Localised country name (falls back to English if the browser lacks the language).
  function localName(c) {
    try {
      return new Intl.DisplayNames([I18n.locale()], { type: 'region' }).of(c.iso) || c.name;
    } catch (e) {
      return c.name;
    }
  }
  function emojiFlag(iso) {
    return iso.replace(/./g, (ch) => String.fromCodePoint(127397 + ch.charCodeAt(0)));
  }
  // Flag picture from flagcdn.com. If it cannot load (offline), the emoji flag is shown instead.
  function flagEl(iso) {
    const img = document.createElement('img');
    img.className = 'cp-flag';
    img.alt = '';
    img.loading = 'lazy';
    img.width = 22;
    img.height = 16;
    img.src = 'https://flagcdn.com/w40/' + iso.toLowerCase() + '.png';
    img.onerror = function () {
      const span = document.createElement('span');
      span.className = 'cp-flag cp-flag-emoji';
      span.textContent = emojiFlag(iso);
      img.replaceWith(span);
    };
    return img;
  }

  // ------------------------------------------------------------------
  // The picker. Usage: const picker = new CountryPicker(containerElement, { iso: 'NP' })
  // picker.dial gives "+977"; picker.setByDial('+91') changes it.
  // ------------------------------------------------------------------
  class CountryPicker {
    constructor(container, opts) {
      opts = opts || {};
      this.container = container;
      this.country = byIso(opts.iso || 'NP') || byIso('NP');
      this.onChange = opts.onChange || function () {};
      this.build();
      document.addEventListener('click', (e) => {
        if (!this.container.contains(e.target)) this.close();
      });
      document.addEventListener('languagechange', () => {
        this.renderButton();
        if (!this.panel.hidden) this.renderList(this.search.value);
      });
    }

    get dial() {
      return '+' + this.country.dial;
    }
    get iso() {
      return this.country.iso;
    }

    setIso(iso) {
      const c = byIso(iso);
      if (c) {
        this.country = c;
        this.renderButton();
      }
    }
    setByDial(dial) {
      const c = byDial(dial);
      if (c) {
        this.country = c;
        this.renderButton();
      }
    }

    build() {
      this.container.classList.add('cp');
      this.container.innerHTML = '';

      this.button = document.createElement('button');
      this.button.type = 'button';
      this.button.className = 'cp-btn';
      this.button.setAttribute('aria-haspopup', 'listbox');
      this.button.addEventListener('click', () => (this.panel.hidden ? this.open() : this.close()));

      this.panel = document.createElement('div');
      this.panel.className = 'cp-panel';
      this.panel.hidden = true;

      this.search = document.createElement('input');
      this.search.type = 'search';
      this.search.className = 'cp-search';
      this.search.autocomplete = 'off';
      this.search.setAttribute('data-i18n-placeholder', 'auth.country.search');
      this.search.placeholder = I18n.t('auth.country.search');
      this.search.addEventListener('input', () => this.renderList(this.search.value));
      this.search.addEventListener('keydown', (e) => this.onKey(e));

      this.list = document.createElement('ul');
      this.list.className = 'cp-list';
      this.list.setAttribute('role', 'listbox');

      this.panel.append(this.search, this.list);
      this.container.append(this.button, this.panel);
      this.renderButton();
    }

    renderButton() {
      this.button.innerHTML = '';
      this.button.append(flagEl(this.country.iso));
      const dial = document.createElement('span');
      dial.className = 'cp-dial';
      dial.textContent = this.dial;
      const caret = document.createElement('span');
      caret.className = 'cp-caret';
      caret.textContent = '▾';
      this.button.append(dial, caret);
      this.button.title = localName(this.country) + ' ' + this.dial;
      this.button.setAttribute('aria-label', I18n.t('auth.country.label') + ': ' + localName(this.country) + ' ' + this.dial);
      this.search.placeholder = I18n.t('auth.country.search');
    }

    renderList(filter) {
      const q = (filter || '').trim().toLowerCase().replace(/^\+/, '');
      this.list.innerHTML = '';
      let shown = 0;
      COUNTRIES.forEach((c) => {
        const local = localName(c);
        const hay = (c.name + ' ' + local + ' ' + c.iso + ' ' + c.dial).toLowerCase();
        if (q && !hay.includes(q)) return;
        shown++;
        const li = document.createElement('li');
        li.className = 'cp-item' + (c.iso === this.country.iso ? ' selected' : '');
        li.setAttribute('role', 'option');
        li.dataset.iso = c.iso;
        const name = document.createElement('span');
        name.className = 'cp-name';
        name.textContent = local;
        const dial = document.createElement('span');
        dial.className = 'cp-itemdial';
        dial.textContent = '+' + c.dial;
        li.append(flagEl(c.iso), name, dial);
        li.addEventListener('click', () => this.choose(c.iso));
        this.list.appendChild(li);
      });
      if (!shown) {
        const li = document.createElement('li');
        li.className = 'cp-empty';
        li.textContent = I18n.t('auth.country.none');
        this.list.appendChild(li);
      }
      const sel = this.list.querySelector('.selected') || this.list.firstElementChild;
      if (sel && sel.classList.contains('cp-item')) sel.classList.add('active');
    }

    onKey(e) {
      const items = Array.from(this.list.querySelectorAll('.cp-item'));
      let idx = items.findIndex((i) => i.classList.contains('active'));
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault();
        if (idx >= 0) items[idx].classList.remove('active');
        idx = e.key === 'ArrowDown' ? Math.min(idx + 1, items.length - 1) : Math.max(idx - 1, 0);
        if (items[idx]) {
          items[idx].classList.add('active');
          items[idx].scrollIntoView({ block: 'nearest' });
        }
      } else if (e.key === 'Enter') {
        e.preventDefault();
        if (items[idx]) this.choose(items[idx].dataset.iso);
      } else if (e.key === 'Escape') {
        this.close();
        this.button.focus();
      }
    }

    choose(iso) {
      this.country = byIso(iso);
      this.renderButton();
      this.close();
      this.onChange(this.country);
    }

    open() {
      this.panel.hidden = false;
      this.search.value = '';
      this.renderList('');
      const sel = this.list.querySelector('.selected');
      if (sel) sel.scrollIntoView({ block: 'center' });
      this.search.focus();
    }
    close() {
      this.panel.hidden = true;
    }
  }

  // Phone check in the browser using libphonenumber-js (loaded from a CDN in the HTML).
  // The server repeats this check, so the browser check is only for quick feedback.
  function validatePhone(dial, number) {
    const digits = String(number || '').replace(/\D/g, '');
    if (!digits) return false;
    if (window.libphonenumber && window.libphonenumber.parsePhoneNumberFromString) {
      const p = window.libphonenumber.parsePhoneNumberFromString(dial + digits);
      return !!(p && p.isValid());
    }
    return digits.length >= 6 && digits.length <= 14; // simple fallback if the CDN could not load
  }

  window.Countries = { list: COUNTRIES, byIso, byDial, validatePhone };
  window.CountryPicker = CountryPicker;
})();
