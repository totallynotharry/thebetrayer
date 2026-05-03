import * as THREE from "https://unpkg.com/three@0.165.0/build/three.module.js";

export class SceneController {
  constructor(canvas) {
    this.canvas = canvas;
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x07090f);
    this.scene.fog = new THREE.Fog(0x06080f, 10, 46);

    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.setSize(window.innerWidth, window.innerHeight);

    this.camera = new THREE.PerspectiveCamera(50, window.innerWidth / window.innerHeight, 0.1, 100);
    this.target = new THREE.Vector3(0, 1, 0);
    this.cameraPosTarget = new THREE.Vector3(0, 11, 17);
    this.camera.position.copy(this.cameraPosTarget);

    this.clock = new THREE.Clock();
    this.characters = new Map();
    this.speakingId = null;
    this.accusedId = null;
    this.orbitMode = false;
    this.shakeTime = 0;

    this.createRoom();
    window.addEventListener("resize", () => this.resize());
    this.animate();
  }

  createRoom() {
    const ambient = new THREE.AmbientLight(0x6d7896, 0.7);
    this.scene.add(ambient);

    const tableSpot = new THREE.SpotLight(0xfff2cd, 2.4, 55, Math.PI / 4, 0.4, 1.4);
    tableSpot.position.set(0, 16, 0);
    tableSpot.target.position.set(0, 0, 0);
    this.scene.add(tableSpot, tableSpot.target);

    const rimLight = new THREE.DirectionalLight(0x7ab7ff, 0.7);
    rimLight.position.set(-8, 7, -14);
    this.scene.add(rimLight);

    const floor = new THREE.Mesh(
      new THREE.CircleGeometry(30, 80),
      new THREE.MeshStandardMaterial({ color: 0x131722, roughness: 0.9, metalness: 0.04 })
    );
    floor.rotation.x = -Math.PI / 2;
    this.scene.add(floor);

    const table = new THREE.Mesh(
      new THREE.CylinderGeometry(5.2, 5.8, 0.9, 64),
      new THREE.MeshStandardMaterial({ color: 0x2d2b31, roughness: 0.6, metalness: 0.25 })
    );
    table.position.y = 0.5;
    this.scene.add(table);
  }

  addCharacters(players) {
    const radius = 8.5;
    players.forEach((p, i) => {
      const g = new THREE.Group();
      const angle = (i / players.length) * Math.PI * 2;
      const x = Math.cos(angle) * radius;
      const z = Math.sin(angle) * radius;
      g.position.set(x, 0, z);
      g.lookAt(0, 1, 0);

      const bodyMat = new THREE.MeshStandardMaterial({ color: new THREE.Color(p.color), emissive: new THREE.Color(p.color).multiplyScalar(0.2), roughness: 0.6, metalness: 0.05 });
      const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.58, 1.25, 5, 10), bodyMat);
      body.position.y = 1.45;

      const head = new THREE.Mesh(
        new THREE.SphereGeometry(0.44, 24, 24),
        new THREE.MeshStandardMaterial({ color: 0xf4dcc4, roughness: 0.5, metalness: 0.03 })
      );
      head.position.y = 2.55;

      const glow = new THREE.PointLight(p.color, 0.45, 6, 2);
      glow.position.y = 2.1;

      const label = this.makeLabel(p.name);
      label.position.y = 3.7;
      g.add(body, head, glow, label);
      this.scene.add(g);

      this.characters.set(p.id, { group: g, bodyMat, glow, homePos: g.position.clone() });
    });
  }

  makeLabel(name) {
    const c = document.createElement("canvas");
    c.width = 280; c.height = 90;
    const ctx = c.getContext("2d");
    ctx.fillStyle = "rgba(8,12,18,0.68)";
    ctx.fillRect(10, 15, 260, 60);
    ctx.strokeStyle = "rgba(255,255,255,0.32)";
    ctx.strokeRect(10, 15, 260, 60);
    ctx.fillStyle = "#f4f7ff";
    ctx.font = "bold 32px Arial";
    ctx.textAlign = "center";
    ctx.fillText(name, 140, 55);
    const tex = new THREE.CanvasTexture(c);
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true }));
    sprite.scale.set(2.8, 0.9, 1);
    return sprite;
  }

  setDead(id) {
    const c = this.characters.get(id);
    if (!c) return;
    c.bodyMat.color.set(0xa31414);
    c.bodyMat.emissive.set(0x000000);
    c.group.position.y = -0.38;
    c.glow.intensity = 0.06;
  }

  highlightSpeaker(id, accusedId = null) {
    this.speakingId = id;
    this.accusedId = accusedId;
  }

  setCameraMode(mode, focusPos = null) {
    this.orbitMode = mode === "orbit";
    if (mode === "wide") {
      this.cameraPosTarget.set(0, 11, 17);
      this.target.set(0, 1, 0);
    }
    if (mode === "speak" && focusPos) {
      this.cameraPosTarget.copy(focusPos.clone().add(new THREE.Vector3(2.1, 2.8, 3.4)));
      this.target.copy(focusPos.clone().add(new THREE.Vector3(0, 1.5, 0)));
    }
    if (mode === "eliminate" && focusPos) {
      this.cameraPosTarget.copy(focusPos.clone().add(new THREE.Vector3(0.9, 1.8, 2.2)));
      this.target.copy(focusPos.clone().add(new THREE.Vector3(0, 1.2, 0)));
      this.shakeTime = 0.9;
    }
  }

  getCharacterPosition(id) {
    const c = this.characters.get(id);
    return c ? c.group.position.clone() : new THREE.Vector3(0, 0, 0);
  }

  animate = () => {
    const dt = this.clock.getDelta();
    requestAnimationFrame(this.animate);

    if (this.orbitMode) {
      const t = performance.now() * 0.00016;
      this.cameraPosTarget.set(Math.cos(t) * 17, 10.2, Math.sin(t) * 17);
      this.target.set(0, 1, 0);
    }

    this.camera.position.lerp(this.cameraPosTarget, 1 - Math.exp(-3 * dt));

    if (this.shakeTime > 0) {
      this.shakeTime -= dt;
      const k = this.shakeTime * 0.13;
      this.camera.position.x += (Math.random() - 0.5) * k;
      this.camera.position.y += (Math.random() - 0.5) * k;
    }

    this.characters.forEach((c, id) => {
      const isSpeaker = id === this.speakingId;
      const isAccused = id === this.accusedId;
      c.glow.intensity = THREE.MathUtils.lerp(c.glow.intensity, isSpeaker ? 1.5 : isAccused ? 0.9 : 0.45, 0.1);
      c.group.position.y = THREE.MathUtils.lerp(c.group.position.y, c.group.position.y < 0 ? -0.38 : 0, 0.1);
    });

    this.camera.lookAt(this.target);
    this.renderer.render(this.scene, this.camera);
  };

  resize() {
    this.camera.aspect = window.innerWidth / window.innerHeight;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(window.innerWidth, window.innerHeight);
  }
}
