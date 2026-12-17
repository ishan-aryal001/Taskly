// ===========================================================================
// The ONLY place that knows where the backend lives.
//
//  * On your own computer / Wi-Fi (localhost, 127.0.0.1, 192.168.x.x ...):
//    the backend is expected on the SAME address, port 5000.
//    e.g. page at http://192.168.1.7:5500  ->  API at http://192.168.1.7:5000/api
//    (this is what makes the app work on a phone: "localhost" on a phone means the phone itself!)
//
//  * Everywhere else (your Vercel site): the PRODUCTION_API_URL below is used.
//    After deploying the backend on Render, paste its address here (keep the /api at the end).
// ===========================================================================
(function () {
  var PRODUCTION_API_URL = ' https://taskly-api-49wh.onrender.com/api';
  var LOCAL_API_PORT = 5000;

  var host = window.location.hostname;
  var onThisComputerOrWifi =
    window.location.protocol === 'file:' ||
    host === 'localhost' ||
    host === '127.0.0.1' ||
    /^(192\.168\.\d+\.\d+|10\.\d+\.\d+\.\d+|172\.(1[6-9]|2\d|3[01])\.\d+\.\d+)$/.test(host) ||
    /\.local$/.test(host);

  var api = onThisComputerOrWifi
    ? 'http://' + (host && window.location.protocol !== 'file:' ? host : 'localhost') + ':' + LOCAL_API_PORT + '/api'
    : PRODUCTION_API_URL;

  // Debug helper: in the browser console run  localStorage.setItem('api_base_override','https://...')  to test another server.
  try {
    var override = localStorage.getItem('api_base_override');
    if (override) api = override;
  } catch (e) { /* storage blocked */ }

  window.CONFIG = { API_BASE_URL: api, APP_VERSION: '2.0.0' };
})();
