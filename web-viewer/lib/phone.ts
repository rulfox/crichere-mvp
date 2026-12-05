/**
 * India phone input, same rules as the app (mobile shared PhoneNumberInput.kt): digits only, a
 * pasted +91 / 91 / 0 prefix dropped, 10 digits starting 6-9.
 */
const DIAL = "91";
const LENGTH = 10;
const PATTERN = /^[6-9]\d{9}$/;

export function sanitizePhone(raw: string): string {
  const digits = raw.replace(/\D/g, "");
  let national = digits;
  if (raw.trimStart().startsWith("+") && digits.startsWith(DIAL)) national = digits.slice(DIAL.length);
  else if (digits.length === DIAL.length + LENGTH && digits.startsWith(DIAL)) national = digits.slice(DIAL.length);
  else if (digits.length === LENGTH + 1 && digits.startsWith("0")) national = digits.slice(1);
  return national.slice(0, LENGTH);
}

/** `+919876543210`, or null when the number isn't a valid Indian mobile. */
export function toE164(national: string): string | null {
  return PATTERN.test(national) ? `+${DIAL}${national}` : null;
}

/** `98765 43210` (as typed, grouped 5 + 5). */
export function groupPhone(national: string): string {
  return national.length > 5 ? `${national.slice(0, 5)} ${national.slice(5)}` : national;
}

/** `+91 ••••• ••210` for the Suspended screen. */
export function maskPhone(national: string): string {
  return `+${DIAL} ••••• ••${national.slice(-3)}`;
}
