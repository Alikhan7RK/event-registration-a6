// Fictional sample data for the Student Event Organizer.

export const SIMULATED_TODAY = "2026-11-28";

const SAMPLE_EVENTS = [
  { id: "E1", name: "Robotics Workshop", capacity: 3, registered: ["S-101", "S-102"], deadline: "2026-12-05" },
  { id: "E2", name: "Chess Night", capacity: 2, registered: ["S-201", "S-202"], deadline: "2026-12-10" },
  { id: "E3", name: "Career Talk", capacity: 50, registered: [], deadline: "2026-11-20" },
  { id: "E4", name: "Hackathon Intro", capacity: 10, registered: [], deadline: "2026-11-28" },
];

/** Returns a fresh deep copy of the sample data: { events: [...] }. */
export function createSampleData() {
  return {
    events: SAMPLE_EVENTS.map((e) => ({ ...e, registered: [...e.registered] })),
  };
}
