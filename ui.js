export class UI {
  constructor() {
    this.phaseLabel = document.getElementById("phase-label");
    this.dayLabel = document.getElementById("day-label");
    this.moneyLabel = document.getElementById("money-label");
    this.logContent = document.getElementById("log-content");
    this.choicesPanel = document.getElementById("choices-panel");
    this.choicesTitle = document.getElementById("choices-title");
    this.choicesButtons = document.getElementById("choices-buttons");
  }

  setTopBar({ phase, day, money }) {
    if (phase) this.phaseLabel.textContent = `Phase: ${phase}`;
    if (day !== undefined) this.dayLabel.textContent = `Day ${day}`;
    if (money !== undefined) this.moneyLabel.textContent = `$${money}`;
  }

  log(text, emphasize = false) {
    const p = document.createElement("p");
    p.className = "log-line";
    p.innerHTML = emphasize ? `<strong>${text}</strong>` : text;
    this.logContent.appendChild(p);
    this.logContent.scrollTop = this.logContent.scrollHeight;
  }

  async choose(title, options) {
    this.choicesPanel.classList.remove("hidden");
    this.choicesTitle.textContent = title;
    this.choicesButtons.innerHTML = "";

    return new Promise((resolve) => {
      options.forEach((opt) => {
        const btn = document.createElement("button");
        btn.className = "choice-btn";
        btn.textContent = opt.label;
        btn.addEventListener("click", () => {
          this.choicesPanel.classList.add("hidden");
          resolve(opt.value);
        });
        this.choicesButtons.appendChild(btn);
      });
    });
  }
}
