import { describe, it, expect } from "vitest";
import { createSampleData } from "../src/data.js";
import { register } from "../src/registration.js";

const TODAY = "2026-11-28";

// Calls register and, for rejections, asserts the state is unchanged
// (both the input object and the returned state deep-equal the snapshot).
function call(state, eventId, rawCode) {
  const before = structuredClone(state);
  const result = register(state, eventId, rawCode, TODAY);
  expect(state).toEqual(before); // input never mutated
  if (result.status === "REJECTED") {
    expect(result.state).toEqual(before);
  }
  return result;
}

describe("register – sequential scenario (T1–T8, T10 share state)", () => {
  let state = createSampleData();

  it("T1: E1 S-103 -> REGISTERED, seatsLeft 0", () => {
    const r = call(state, "E1", "S-103");
    expect(r.status).toBe("REGISTERED");
    expect(r.reasonCode).toBe("REGISTERED");
    expect(r.seatsLeft).toBe(0);
    expect(r.state.events.find((e) => e.id === "E1").registered).toContain("S-103");
    state = r.state;
  });

  it("T2: E1 S-103 again -> DUPLICATE", () => {
    const r = call(state, "E1", "S-103");
    expect(r.status).toBe("REJECTED");
    expect(r.reasonCode).toBe("DUPLICATE");
    state = r.state;
  });

  it("T3: E1 S-104 -> EVENT_FULL", () => {
    const r = call(state, "E1", "S-104");
    expect(r.status).toBe("REJECTED");
    expect(r.reasonCode).toBe("EVENT_FULL");
    state = r.state;
  });

  it("T4: E2 S-105 -> EVENT_FULL", () => {
    const r = call(state, "E2", "S-105");
    expect(r.status).toBe("REJECTED");
    expect(r.reasonCode).toBe("EVENT_FULL");
    state = r.state;
  });

  it("T5: E3 S-106 -> REGISTRATION_CLOSED", () => {
    const r = call(state, "E3", "S-106");
    expect(r.status).toBe("REJECTED");
    expect(r.reasonCode).toBe("REGISTRATION_CLOSED");
    state = r.state;
  });

  it('T6: E4 "" -> INVALID_CODE', () => {
    const r = call(state, "E4", "");
    expect(r.status).toBe("REJECTED");
    expect(r.reasonCode).toBe("INVALID_CODE");
    state = r.state;
  });

  it('T7: E4 "S-12" -> INVALID_CODE', () => {
    const r = call(state, "E4", "S-12");
    expect(r.status).toBe("REJECTED");
    expect(r.reasonCode).toBe("INVALID_CODE");
    expect(r.message).toContain("S-12");
    state = r.state;
  });

  it('T8: E4 "<script>alert(1)</script>" -> INVALID_CODE', () => {
    const input = "<script>alert(1)</script>";
    const r = call(state, "E4", input);
    expect(r.status).toBe("REJECTED");
    expect(r.reasonCode).toBe("INVALID_CODE");
    expect(r.message).toContain(input);
    state = r.state;
  });

  it('T9: fresh sample data, E1 " s-107 " -> REGISTERED as "S-107"', () => {
    const fresh = createSampleData();
    const r = call(fresh, "E1", " s-107 ");
    expect(r.status).toBe("REGISTERED");
    expect(r.seatsLeft).toBe(0);
    const e1 = r.state.events.find((e) => e.id === "E1");
    expect(e1.registered).toEqual(["S-101", "S-102", "S-107"]);
  });

  it("T10: E4 S-108 -> REGISTERED (deadline day is open)", () => {
    const r = call(state, "E4", "S-108");
    expect(r.status).toBe("REGISTERED");
    expect(r.seatsLeft).toBe(9);
    expect(r.state.events.find((e) => e.id === "E4").registered).toEqual(["S-108"]);
    state = r.state;
  });
});

describe("register – additional checks", () => {
  it("unknown event -> UNKNOWN_EVENT, state unchanged", () => {
    const s = createSampleData();
    const r = call(s, "E99", "S-100");
    expect(r.reasonCode).toBe("UNKNOWN_EVENT");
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
