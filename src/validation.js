const CODE_PATTERN = /^S-\d{3}$/;

/** Trims and uppercases raw input. Non-string input becomes "". */
export function normalizeCode(raw) {
  if (typeof raw !== "string") return "";
  return raw.trim().toUpperCase();
}

/** True if an already-normalized code matches S-ddd. */
export function validateCode(code) {
  return typeof code === "string" && CODE_PATTERN.test(code);
}
