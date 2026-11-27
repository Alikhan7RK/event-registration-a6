// DOM layer. Uses textContent only; user data never goes through innerHTML.
import { createSampleData, SIMULATED_TODAY } from "./data.js";
import { register } from "./registration.js";

let state = createSampleData();

const todayEl = document.getElementById("today");
const form = document.getElementById("register-form");
const select = document.getElementById("event-select");
const codeInput = document.getElementById("code-input");
const resetBtn = document.getElementById("reset-btn");
const resultEl = document.getElementById("result");
const tbody = document.getElementById("events-body");

function renderSelect() {
  const current = select.value;
  select.replaceChildren();
  for (const event of state.events) {
    const opt = document.createElement("option");
    opt.value = event.id;
    opt.textContent = `${event.id} – ${event.name}`;
    select.appendChild(opt);
  }
  if (current) select.value = current;
}

function cell(label, text, className) {
  const td = document.createElement("td");
  td.dataset.label = label;
  td.textContent = text;
  if (className) td.className = className;
  return td;
}

function renderTable() {
  tbody.replaceChildren();
  for (const event of state.events) {
    const tr = document.createElement("tr");
    const seatsLeft = Math.max(0, event.capacity - event.registered.length);
    tr.append(
      cell("Event", `${event.id} – ${event.name}`),
      cell("Capacity", String(event.capacity)),
      cell("Seats left", String(seatsLeft)),
      cell("Deadline", event.deadline),
      cell("Registered codes", event.registered.length ? event.registered.join(", ") : "—", "codes")
    );
    tbody.appendChild(tr);
  }
}

function showResult(text, ok) {
  resultEl.textContent = text;
  resultEl.className = ok === null ? "" : ok ? "ok" : "err";
}

function render() {
  renderSelect();
  renderTable();
}

form.addEventListener("submit", (e) => {
  e.preventDefault();
  const result = register(state, select.value, codeInput.value, SIMULATED_TODAY);
  state = result.state;
  const ok = result.status === "REGISTERED";
  showResult(`${result.status} (${result.reasonCode}): ${result.message}`, ok);
  if (ok) codeInput.value = "";
  render();
});

resetBtn.addEventListener("click", () => {
  state = createSampleData();
  codeInput.value = "";
  showResult("Data reset to sample data.", null);
  render();
});

todayEl.textContent = SIMULATED_TODAY;
render();
