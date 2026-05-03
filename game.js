const NAMES = ["You", "Ari", "Blake", "Cora", "Damon", "Elise", "Flynn", "Gia", "Holt", "Iris"];
const COLORS = ["#ffd166", "#ef476f", "#06d6a0", "#118ab2", "#f78c6b", "#8e7dff", "#73d2de", "#ff66c4", "#c7f464", "#ff9f1c"];

const personalities = ["aggressive", "calm", "defensive"];
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

export class Game {
  constructor(scene, ui) {
    this.scene = scene;
    this.ui = ui;
    this.day = 1;
    this.money = 0;
    this.players = [];
    this.over = false;
  }

  initPlayers() {
    this.players = NAMES.map((name, i) => ({
      id: i,
      name,
      color: COLORS[i],
      alive: true,
      role: "Faithful",
      personality: personalities[(i + 1) % personalities.length],
      accusedBy: new Set(),
      trust: new Set(),
      suspicions: {},
    }));

    this.players.forEach((p) => {
      this.players.forEach((o) => {
        if (o.id !== p.id) p.suspicions[o.id] = Math.random() * 0.5;
      });
    });

    const everyone = [...this.players];
    const betrayer = everyone[Math.floor(Math.random() * everyone.length)];
    betrayer.role = "Betrayer";
    let sheriff = everyone[Math.floor(Math.random() * everyone.length)];
    while (sheriff.id === betrayer.id) sheriff = everyone[Math.floor(Math.random() * everyone.length)];
    sheriff.role = "Sheriff";
  }

  alivePlayers() { return this.players.filter((p) => p.alive); }

  getRolePlayer(role) { return this.players.find((p) => p.role === role); }

  async start() {
    this.initPlayers();
    this.scene.addCharacters(this.players);
    this.ui.log("The dinner bells ring. Ten faces sit under one unforgiving light.", true);

    while (!this.over && this.day <= 6) {
      await this.missionPhase();
      if (this.over) break;
      await this.conversationPhase();
      if (this.over) break;
      await this.roundTablePhase();
      if (this.over) break;
      await this.nightPhase();
      this.day += 1;
    }

    if (!this.over) {
      this.ui.log("Final dawn: no clear traitor exposed. The Betrayer slips into legend.", true);
      this.ui.setTopBar({ phase: "Game Over" });
    }
  }

  async missionPhase() {
    this.scene.setCameraMode("wide");
    this.ui.setTopBar({ phase: "Mission", day: this.day, money: this.money });
    const gain = 800 + Math.floor(Math.random() * 700);
    this.money += gain;
    this.ui.log(`Day ${this.day}: The mission succeeds, adding $${gain} to the prize pot.`);
    this.ui.setTopBar({ money: this.money });
    await wait(1400);
  }

  async conversationPhase() {
    this.ui.setTopBar({ phase: "Conversations" });
    const alive = this.alivePlayers();
    const rounds = Math.min(4, alive.length);

    for (let i = 0; i < rounds; i++) {
      const speaker = alive[Math.floor(Math.random() * alive.length)];
      const targetPool = alive.filter((p) => p.id !== speaker.id);
      const target = targetPool[Math.floor(Math.random() * targetPool.length)];
      speaker.suspicions[target.id] += 0.18 + Math.random() * 0.18;
      target.accusedBy.add(speaker.id);

      const line = this.dialogueFor(speaker, target);
      this.scene.highlightSpeaker(speaker.id, target.id);
      this.scene.setCameraMode("speak", this.scene.getCharacterPosition(speaker.id));
      this.ui.log(`<strong>${speaker.name}:</strong> ${line}`);
      await wait(1700);
      this.scene.highlightSpeaker(null, null);

      if (speaker.role === "Sheriff" && speaker.alive && Math.random() < 0.19) {
        await this.sheriffDecision(speaker);
        if (this.over) return;
      }
    }

    const human = this.players[0];
    if (human.alive && human.role === "Sheriff") {
      await this.sheriffDecision(human);
      if (this.over) return;
    }

    this.scene.setCameraMode("wide");
    await wait(700);
  }

  dialogueFor(speaker, target) {
    if (speaker.personality === "aggressive") return `I keep watching ${target.name}. Every word sounds rehearsed.`;
    if (speaker.personality === "defensive") return `People are pushing my name, but ${target.name} keeps steering the heat away.`;
    return `I'm uncertain, but ${target.name} felt off during the mission. Maybe I'm wrong.`;
  }

  async sheriffDecision(sheriff) {
    const human = this.players[0];
    if (!human.alive || sheriff.id !== 0) return;
    const alive = this.alivePlayers().filter((p) => p.id !== 0);
    const pick = await this.ui.choose("Sheriff Ability: accuse as Betrayer?", alive.map((p) => ({ label: p.name, value: p.id })).concat([{ label: "Hold for now", value: -1 }]));
    if (pick === -1) return;
    const target = this.players[pick];
    this.ui.log(`You invoke Sheriff authority and name ${target.name}.`, true);
    await wait(900);
    if (target.role === "Betrayer") {
      this.ui.log(`${target.name} is revealed as the Betrayer. Faithful win instantly!`, true);
      this.over = true;
      this.ui.setTopBar({ phase: "Faithful Victory" });
    } else {
      sheriff.alive = false;
      this.scene.setDead(sheriff.id);
      this.ui.log(`Wrong call. The Sheriff falls immediately.`);
      await this.checkWinConditions();
    }
  }

  async roundTablePhase() {
    this.ui.setTopBar({ phase: "Round Table" });
    this.scene.setCameraMode("orbit");
    this.ui.log("Candles flicker. Votes are cast one by one.");
    await wait(1200);

    const alive = this.alivePlayers();
    const votes = new Map();
    for (const voter of alive) {
      const target = this.pickVoteTarget(voter);
      votes.set(target.id, (votes.get(target.id) || 0) + 1);
      this.ui.log(`${voter.name} votes for ${target.name}.`);
      await wait(450);
    }

    const [eliminatedId] = [...votes.entries()].sort((a, b) => b[1] - a[1])[0];
    const eliminated = this.players[eliminatedId];

    this.ui.log("Silence... the table awaits the verdict.", true);
    await wait(1300);

    eliminated.alive = false;
    this.scene.setCameraMode("eliminate", this.scene.getCharacterPosition(eliminated.id));
    this.scene.setDead(eliminated.id);
    this.ui.log(`${eliminated.name} is eliminated (${eliminated.role}).`, true);
    await wait(1800);

    await this.checkWinConditions();
    this.scene.setCameraMode("wide");
  }

  pickVoteTarget(voter) {
    const aliveTargets = this.alivePlayers().filter((p) => p.id !== voter.id);
    let best = aliveTargets[0];
    let score = -999;
    for (const t of aliveTargets) {
      let s = voter.suspicions[t.id] || 0;
      if (voter.accusedBy.has(t.id)) s += 0.22;
      if (voter.trust.has(t.id)) s -= 0.3;
      if (voter.personality === "aggressive") s += 0.1;
      if (s > score) {
        score = s;
        best = t;
      }
    }
    return best;
  }

  async nightPhase() {
    this.ui.setTopBar({ phase: "Night" });
    this.ui.log("Night falls. Footsteps in the corridor...", true);
    await wait(1600);

    const betrayer = this.getRolePlayer("Betrayer");
    if (!betrayer.alive) return;

    const victims = this.alivePlayers().filter((p) => p.id !== betrayer.id);
    victims.sort((a, b) => (betrayer.suspicions[b.id] || 0) - (betrayer.suspicions[a.id] || 0));
    const victim = victims[0];
    victim.alive = false;

    this.scene.setCameraMode("eliminate", this.scene.getCharacterPosition(victim.id));
    this.scene.setDead(victim.id);
    this.ui.log(`${victim.name} is found gone at dawn.`, true);
    await wait(1500);
    await this.checkWinConditions();
    this.scene.setCameraMode("wide");
  }

  async checkWinConditions() {
    const betrayer = this.getRolePlayer("Betrayer");
    const alive = this.alivePlayers();
    if (!betrayer.alive) {
      this.ui.log("The Betrayer has been removed. Faithful victory!", true);
      this.ui.setTopBar({ phase: "Faithful Victory" });
      this.over = true;
      return;
    }
    const faithfulCount = alive.filter((p) => p.role !== "Betrayer").length;
    if (faithfulCount <= 1) {
      this.ui.log("Numbers collapse. The Betrayer seizes the game.", true);
      this.ui.setTopBar({ phase: "Betrayer Victory" });
      this.over = true;
    }
  }
}
