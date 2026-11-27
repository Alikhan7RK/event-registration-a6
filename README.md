# event-registration-a6

Student Event Organizer – feature **"Register for an event"**. All data is fictional.
The app uses a simulated date of **2026-11-28** (shown in the UI as "Simulated date").

## How to run

```bash
npm install     # installs vite + vitest (devDependencies only)
npm run dev     # start the Vite dev server, open the printed URL
npm test        # run the unit tests once (vitest run)
```

## Project structure

| File | Responsibility |
|------|----------------|
| `src/data.js` | Sample data; `createSampleData()` returns a fresh deep copy; `SIMULATED_TODAY` |
| `src/validation.js` | `normalizeCode(raw)`, `validateCode(code)` |
| `src/registration.js` | Pure `register(state, eventId, rawCode, today)` |
| `src/ui.js`, `index.html` | DOM layer (form, result area, events table) |
| `tests/registration.test.js` | Vitest tests T1–T10 plus immutability checks |

## Contract

```js
register(state, eventId, rawCode, today)
  -> { status, reasonCode, message, seatsLeft, state }
```

- `state` – `{ events: [{ id, name, capacity, registered: string[], deadline: "YYYY-MM-DD" }] }`
- `today` – `"YYYY-MM-DD"`
- `status` – `"REGISTERED"` or `"REJECTED"`
- `reasonCode` – one of the codes below
- `message` – human-readable text
- `seatsLeft` – seats left in the event after the call (`null` for an unknown event)
- `state` – always a **new** object; the input state is never mutated. On rejection it is deep-equal to the input.

### Rules (checked in this order)

| # | Condition | reasonCode |
|---|-----------|------------|
| 1 | Event id not found | `UNKNOWN_EVENT` |
| 2 | Code = trim + uppercase of input; does not match `/^S-\d{3}$/` (message repeats what the user typed, with control/bidi characters removed and cut to 30 characters + "…") | `INVALID_CODE` |
| 3a | `today` or the event's `deadline` is not a `YYYY-MM-DD` string (fails closed; state unchanged) | `INVALID_DATE` |
| 3 | `today > deadline` (the deadline day itself is open) | `REGISTRATION_CLOSED` |
| 4 | Code already registered for the event | `DUPLICATE` |
| 5 | Registered count `>=` capacity | `EVENT_FULL` |
| 6 | Otherwise: code added, seats left decreases by 1 | `REGISTERED` |

### Sample data

| Id | Event | Capacity | Registered | Deadline |
|----|-------|----------|------------|----------|
| E1 | Robotics Workshop | 3 | S-101, S-102 | 2026-12-05 |
| E2 | Chess Night | 2 | S-201, S-202 | 2026-12-10 |
| E3 | Career Talk | 50 | – | 2026-11-20 |
| E4 | Hackathon Intro | 10 | – | 2026-11-28 |

## Security

The UI writes all values with `textContent` / DOM APIs; user input is never inserted with `innerHTML`.
The participant code input has `maxlength="20"`, and the `INVALID_CODE` message strips control and
bidi characters from the echoed input and truncates it to 30 characters.
State lives in memory only; "Reset data" restores the sample data.
