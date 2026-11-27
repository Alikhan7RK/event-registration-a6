import { normalizeCode, validateCode } from "./validation.js";

function seatsLeftOf(event) {
  return Math.max(0, event.capacity - event.registered.length);
}

function cloneState(state) {
  return {
    ...state,
    events: state.events.map((e) => ({ ...e, registered: [...e.registered] })),
  };
}

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;
const MAX_ECHO_LENGTH = 30;
// C0 controls, DEL, C1 controls, and bidi embedding/override/isolate/mark characters.
const UNSAFE_CHARS = /[\u0000-\u001F\u007F-\u009F\u061C\u200E\u200F\u202A-\u202E\u2066-\u2069]/g;

function isIsoDate(value) {
  return typeof value === "string" && ISO_DATE.test(value);
}

/** Removes control/bidi characters and truncates to MAX_ECHO_LENGTH code points plus "…". */
function sanitizeForMessage(raw) {
  const chars = Array.from(raw.replace(UNSAFE_CHARS, ""));
  if (chars.length <= MAX_ECHO_LENGTH) return chars.join("");
  return chars.slice(0, MAX_ECHO_LENGTH).join("") + "…";
}

function reject(state, reasonCode, message, event) {
  return {
    status: "REJECTED",
    reasonCode,
    message,
    seatsLeft: event ? seatsLeftOf(event) : null,
    state: cloneState(state),
  };
}

/**
 * Pure registration function. Never mutates `state`; always returns a new state object.
 * Dates are ISO "YYYY-MM-DD" strings, so string comparison equals date comparison.
 */
export function register(state, eventId, rawCode, today) {
  const event = state.events.find((e) => e.id === eventId);

  // 1. Unknown event
  if (!event) {
    return reject(state, "UNKNOWN_EVENT", `Unknown event "${String(eventId)}".`, null);
  }

  // 2. Code format
  const code = normalizeCode(rawCode);
  if (!validateCode(code)) {
    const typed = typeof rawCode === "string" ? sanitizeForMessage(rawCode) : "";
    return reject(
      state,
      "INVALID_CODE",
      `Invalid participant code "${typed}". Expected format S-123.`,
      event
    );
  }

  // 3a. Dates must be well-formed before comparing (fail closed)
  if (!isIsoDate(today) || !isIsoDate(event.deadline)) {
    return reject(
      state,
      "INVALID_DATE",
      `Cannot check the deadline for ${event.name}: dates must be in YYYY-MM-DD format.`,
      event
    );
  }

  // 3. Deadline (deadline day itself is still open)
  if (today > event.deadline) {
    return reject(
      state,
      "REGISTRATION_CLOSED",
      `Registration for ${event.name} closed on ${event.deadline}.`,
      event
    );
  }

  // 4. Duplicate
  if (event.registered.includes(code)) {
    return reject(state, "DUPLICATE", `${code} is already registered for ${event.name}.`, event);
  }

  // 5. Capacity
  if (event.registered.length >= event.capacity) {
    return reject(state, "EVENT_FULL", `${event.name} is full.`, event);
  }

  // 6. Success
  const newState = cloneState(state);
  const target = newState.events.find((e) => e.id === eventId);
  target.registered.push(code);
  const seatsLeft = seatsLeftOf(target);

  return {
    status: "REGISTERED",
    reasonCode: "REGISTERED",
    message: `${code} registered for ${event.name}. Seats left: ${seatsLeft}.`,
    seatsLeft,
    state: newState,
  };
}
