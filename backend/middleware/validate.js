// Runs after express-validator rules; turns failures into our error format.
const { validationResult } = require('express-validator');
const { parsePhoneNumberFromString } = require('libphonenumber-js');
const { ApiError } = require('./errorHandler');

function validate(req, res, next) {
  const result = validationResult(req);
  if (result.isEmpty()) return next();
  // Each rule uses an error CODE as its message, so the frontend can translate it.
  const fields = result.array().map((e) => ({ field: e.path, code: e.msg }));
  return next(new ApiError(400, 'VALIDATION_ERROR', 'Some fields are invalid', fields));
}

// Checks a phone number for its country with libphonenumber-js.
// countryCode like "+977", number like "9841234567" (spaces and leading 0 allowed).
// Returns { countryCode, number, e164 } or null when invalid.
function normalizePhone(countryCode, number) {
  const cc = String(countryCode || '').trim();
  const digits = String(number || '').replace(/[^\d]/g, '');
  if (!/^\+\d{1,4}$/.test(cc) || !digits) return null;
  const parsed = parsePhoneNumberFromString(cc + digits);
  if (!parsed || !parsed.isValid()) return null;
  return { countryCode: '+' + parsed.countryCallingCode, number: parsed.nationalNumber, e164: parsed.number };
}

module.exports = { validate, normalizePhone };
