import { describe, it, expect } from "vitest";
import { createSampleData } from "../src/data.js";
import { register } from "../src/registration.js";

const TODAY = "2026-11-28";

// Calls register and, for rejections, asserts the state is unchanged
// (both the input object and the returned state deep-equal the snapshot).
// Pass `today` explicitly (even undefined) to override TODAY.
function call(state, eventId, rawCode, ...rest) {
  const today = rest.length > 0 ? rest[0] : TODAY;
  const before = structuredClone(state);
  const result = register(state, eventId, rawCode, today);
  expect(state).toEqual(before); // input never mutated
  if (result.status === "REJECTED") {
    expect(result.state).toEqual(before);
  }
  return result;
}

// Builds the state after T1 (E1 S-103 registered, so E1 is full).
function stateAfterT1() {
  const r = register(createSampleData(), "E1", "S-103", TODAY);
  expect(r.status).toBe("REGISTERED");
  return r.state;
}

describe("register – scenario T1–T10 (each test builds its own state)", () => {
  it("T1: E1 S-103 -> REGISTERED, seatsLeft 0", () => {
    const r = call(createSampleData(), "E1", "S-103");
    expect(r.status).toBe("REGISTERED");
    expect(r.reasonCode).toBe("REGISTERED");
    expect(r.seatsLeft).toBe(0);
    expect(r.state.events.find((e) => e.id === "E1").registered).toContain("S-103");
  });

  it("T2: E1 S-103 again -> DUPLICATE", () => {
    const r = call(stateAfterT1(), "E1", "S-103");
    expect(r.status).toBe("REJECTED");
    expect(r.reasonCode).toBe("DUPLICATE");
  });

  it("T3: E1 S-104 -> EVENT_FULL", () => {
    const r = call(stateAfterT1(), "E1", "S-104");
    expect(r.status).toBe("REJECTED");
    expect(r.reasonCode).toBe("EVENT_FULL");
  });

  it("T4: E2 S-105 -> EVENT_FULL", () => {
    const r = call(createSampleData(), "E2", "S-105");
    expect(r.status).toBe("REJECTED");
    expect(r.reasonCode).toBe("EVENT_FULL");
  });

  it("T5: E3 S-106 -> REGISTRATION_CLOSED", () => {
    const r = call(createSampleData(), "E3", "S-106");
    expect(r.status).toBe("REJECTED");
    expect(r.reasonCode).toBe("REGISTRATION_CLOSED");
  });

  it('T6: E4 "" -> INVALID_CODE', () => {
    const r = call(createSampleData(), "E4", "");
    expect(r.status).toBe("REJECTED");
    expect(r.reasonCode).toBe("INVALID_CODE");
  });

  it('T7: E4 "S-12" -> INVALID_CODE', () => {
    const r = call(createSampleData(), "E4", "S-12");
    expect(r.status).toBe("REJECTED");
    expect(r.reasonCode).toBe("INVALID_CODE");
    expect(r.message).toContain("S-12");
  });

  it('T8: E4 "<script>alert(1)</script>" -> INVALID_CODE', () => {
    const input = "<script>alert(1)</script>";
    const r = call(createSampleData(), "E4", input);
    expect(r.status).toBe("REJECTED");
    expect(r.reasonCode).toBe("INVALID_CODE");
    expect(r.message).toContain(input);
  });

  it('T9: fresh sample data, E1 " s-107 " -> REGISTERED as "S-107"', () => {
    const r = call(createSampleData(), "E1", " s-107 ");
    expect(r.status).toBe("REGISTERED");
    expect(r.seatsLeft).toBe(0);
    const e1 = r.state.events.find((e) => e.id === "E1");
    expect(e1.registered).toEqual(["S-101", "S-102", "S-107"]);
  });

  it("T10: E4 S-108 -> REGISTERED (deadline day is open)", () => {
    const r = call(createSampleData(), "E4", "S-108");
    expect(r.status).toBe("REGISTERED");
    expect(r.seatsLeft).toBe(9);
    expect(r.state.events.find((e) => e.id === "E4").registered).toEqual(["S-108"]);
  });
});

describe("register – additional checks", () => {
  it("unknown event -> UNKNOWN_EVENT, seatsLeft null, state unchanged", () => {
    const r = call(createSampleData(), "E99", "S-100");
    expect(r.reasonCode).toBe("UNKNOWN_EVENT");
    expect(r.seatsLeft).toBeNull();
  });

  it("today undefined -> INVALID_DATE, state unchanged", () => {
    const r = call(createSampleData(), "E4", "S-108", undefined);
    expect(r.status).toBe("REJECTED");
    expect(r.reasonCode).toBe("INVALID_DATE");
  });

  it("malformed event deadline -> INVALID_DATE", () => {
    const s = createSampleData();
    s.events[3].deadline = "28.11.2026";
    const r = call(s, "E4", "S-108");
    expect(r.reasonCode).toBe("INVALID_DATE");
  });

  it('E4 with today "2026-11-29" -> REGISTRATION_CLOSED', () => {
    const r = call(createSampleData(), "E4", "S-108", "2026-11-29");
    expect(r.status).toBe("REJECTED");
    expect(r.reasonCode).toBe("REGISTRATION_CLOSED");
  });

  it("100000-character code -> INVALID_CODE with a short message", () => {
    const r = call(createSampleData(), "E4", "A".repeat(100000));
    expect(r.reasonCode).toBe("INVALID_CODE");
    expect(r.message.length).toBeLessThan(120);
    expect(r.message).toContain("A".repeat(30) + "…");
  });

  it("INVALID_CODE message strips control and bidi characters", () => {
    const r = call(createSampleData(), "E4", "ab\u0000\u001F\u202E\u2066cd");
    expect(r.reasonCode).toBe("INVALID_CODE");
    expect(r.message).toContain('"abcd"');
  });

  it('" s-101 " on E1 -> DUPLICATE', () => {
    const r = call(createSampleData(), "E1", " s-101 ");
    expect(r.status).toBe("REJECTED");
    expect(r.reasonCode).toBe("DUPLICATE");
  });

  it("every rejected call leaves state deep-equal to before", () => {
    const s = createSampleData();
    const rejections = [
      ["E99", "S-100"],
      ["E4", ""],
      ["E4", "S-12"],
      ["E4", "<script>alert(1)</script>"],
      ["E3", "S-106"],
      ["E1", "S-101"],
      ["E2", "S-105"],
    ];
    for (const [id, code] of rejections) {
      const before = structuredClone(s);
      const r = register(s, id, code, TODAY);
      expect(r.status).toBe("REJECTED");
      expect(r.state).toEqual(before);
      expect(s).toEqual(before);
    }
  });

  it("successful registration returns a new state object and does not mutate input", () => {
    const s = createSampleData();
    const before = structuredClone(s);
    const r = register(s, "E4", "S-200", TODAY);
    expect(r.state).not.toBe(s);
    expect(s).toEqual(before);
  });

  it("createSampleData returns independent copies", () => {
    const a = createSampleData();
    a.events[0].registered.push("S-999");
    expect(createSampleData().events[0].registered).toEqual(["S-101", "S-102"]);
  });
});
