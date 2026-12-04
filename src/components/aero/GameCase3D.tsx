import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { platformStyle, hueOf } from './index';

/* ---------- Mola simples: dá o "peso" de objeto de verdade ---------- */
class Spring {
  v = 0;
  constructor(public x: number, public target = x, public k = 140, public c = 16) {}
  step(dt: number) {
    const a = -this.k * (this.x - this.target) - this.c * this.v;
    this.v += a * dt;
    this.x += this.v * dt;
  }
  get settled() { return Math.abs(this.x - this.target) < 1e-4 && Math.abs(this.v) < 1e-4; }
  snap(v: number) { this.x = this.target = v; this.v = 0; }
}

/* ---------- Texturas desenhadas em canvas: capa com a faixa da plataforma e lombada ---------- */
const W = 1.35, H = 1.7;           // proporção de um estojo de jogo (135 x 170 mm)
const BACK_D = 0.08, LID_D = 0.06; // metade de trás (bandeja) e tampa
const FONT = '"M PLUS Rounded 1c", "Hind", sans-serif';

function loadImage(src?: string | null): Promise<HTMLImageElement | null> {
  if (!src) return Promise.resolve(null);
  return new Promise(res => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => res(img);
    img.onerror = () => res(null);
    img.src = src;
  });
}

function drawCoverFit(ctx: CanvasRenderingContext2D, img: HTMLImageElement, x: number, y: number, w: number, h: number) {
  const s = Math.max(w / img.width, h / img.height);
  const iw = img.width * s, ih = img.height * s;
  ctx.save();
  ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip();
  ctx.drawImage(img, x + (w - iw) / 2, y + (h - ih) / 2, iw, ih);
  ctx.restore();
}

function drawArtFallback(ctx: CanvasRenderingContext2D, title: string, x: number, y: number, w: number, h: number) {
  const hue = hueOf(title);
  const g = ctx.createRadialGradient(x + w * 0.3, y + h * 0.2, 10, x + w * 0.5, y + h * 0.6, h);
  g.addColorStop(0, `hsl(${hue} 70% 62%)`);
  g.addColorStop(0.6, `hsl(${(hue + 40) % 360} 62% 28%)`);
  g.addColorStop(1, `hsl(${(hue + 60) % 360} 55% 12%)`);
  ctx.fillStyle = g; ctx.fillRect(x, y, w, h);
  ctx.fillStyle = '#fff'; ctx.font = `800 44px ${FONT}`; ctx.textBaseline = 'top';
  ctx.shadowColor = '#000a'; ctx.shadowBlur = 8;
  const words = title.split(/\s+/); let line = ''; let ly = y + h - 160;
  for (const wd of words) {
    const t = line ? `${line} ${wd}` : wd;
    if (ctx.measureText(t).width > w - 60 && line) { ctx.fillText(line, x + 30, ly); ly += 50; line = wd; } else line = t;
  }
  ctx.fillText(line, x + 30, ly);
  ctx.shadowBlur = 0;
}

function makeCoverCanvas(img: HTMLImageElement | null, title: string, band: string, ink: string, label: string) {
  const cw = 540, ch = Math.round(cw * H / W), bh = Math.round(ch * 0.105);
  const c = document.createElement('canvas'); c.width = cw; c.height = ch;
  const ctx = c.getContext('2d')!;
  if (img) drawCoverFit(ctx, img, 0, bh, cw, ch - bh); else drawArtFallback(ctx, title, 0, bh, cw, ch - bh);
  const bg = ctx.createLinearGradient(0, 0, 0, bh);
  bg.addColorStop(0, band); bg.addColorStop(1, band);
  ctx.fillStyle = bg; ctx.fillRect(0, 0, cw, bh);
  ctx.fillStyle = '#ffffff40'; ctx.fillRect(0, 0, cw, 3);
  ctx.fillStyle = '#00000040'; ctx.fillRect(0, bh - 3, cw, 3);
  ctx.fillStyle = ink; ctx.font = `900 34px ${FONT}`; ctx.textBaseline = 'middle';
  ctx.fillText(label.split('').join(String.fromCharCode(8202)), 26, bh / 2 + 2);
  return c;
}

function makeSpineCanvas(title: string, band: string, body: string, ink: string, label: string) {
  const sw = 96, sh = Math.round(sw * H / (BACK_D + LID_D + 0.02));
  const c = document.createElement('canvas'); c.width = sw; c.height = sh;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = body; ctx.fillRect(0, 0, sw, sh);
  const sg = ctx.createLinearGradient(0, 0, sw, 0);
  sg.addColorStop(0, '#0006'); sg.addColorStop(0.4, '#0000'); sg.addColorStop(1, '#fff2');
  ctx.fillStyle = sg; ctx.fillRect(0, 0, sw, sh);
  const bh = Math.round(sh * 0.105);
  ctx.fillStyle = band; ctx.fillRect(0, 0, sw, bh);
  ctx.save(); ctx.translate(sw / 2, bh / 2); ctx.rotate(Math.PI / 2);
  ctx.fillStyle = ink; ctx.font = `900 30px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(label, 0, 0, bh - 10); ctx.restore();
  ctx.save(); ctx.translate(sw / 2, bh + 30); ctx.rotate(Math.PI / 2);
  ctx.fillStyle = '#fffffff0'; ctx.font = `800 44px ${FONT}`; ctx.textBaseline = 'middle';
  ctx.fillText(title, 0, 0, sh - bh - 60); ctx.restore();
  return c;
}

/** Disco com furo central, um pouco de bisel na borda. */
function discGeometry() {
  const s = new THREE.Shape(); s.absarc(0, 0, 0.58, 0, Math.PI * 2, false);
  const hole = new THREE.Path(); hole.absarc(0, 0, 0.075, 0, Math.PI * 2, true); s.holes.push(hole);
  const g = new THREE.ExtrudeGeometry(s, { depth: 0.01, bevelEnabled: true, bevelThickness: 0.002, bevelSize: 0.004, bevelSegments: 2, curveSegments: 96 });
  g.translate(0, 0, -0.005);
  return g;
}

export function webglAvailable() {
  try {
    const c = document.createElement('canvas');
    return !!(c.getContext('webgl2') || c.getContext('webgl'));
  } catch { return false; }
}

/**
 * Estojo de jogo em 3D de verdade (Three.js): chega girando com mola, a tampa
 * abre na dobradiça e o disco iridescente sai girando. Fechar faz o inverso.
 * Arrastar gira o estojo. Só renderiza enquanto algo se move.
 */
export default function GameCase3D({ title, cover, platform, closing }: {
  title: string;
  cover?: string | null;
  platform?: string | null;
  closing?: boolean;
}) {
  const host = useRef<HTMLDivElement>(null);
  const api = useRef<{ close: () => void } | null>(null);

  useEffect(() => {
    const el = host.current!;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const size = { w: el.clientWidth, h: el.clientHeight };
    const st = platformStyle(platform);
    const night = document.documentElement.classList.contains('night');

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'low-power' });
    renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
    renderer.setSize(size.w, size.h);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = night ? 1.0 : 0.95;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    el.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;

    const camera = new THREE.PerspectiveCamera(30, size.w / size.h, 0.1, 50);
    camera.position.set(0.05, 0.35, 6.1);
    camera.lookAt(0.05, -0.02, 0);

    // luz: principal de cima à esquerda (com sombra), contra-luz azul e preenchimento
    const key = new THREE.DirectionalLight(0xffffff, 2.2);
    key.position.set(-2.5, 4, 3.5); key.castShadow = true;
    key.shadow.mapSize.set(1024, 1024); key.shadow.radius = 6;
    Object.assign(key.shadow.camera, { left: -3, right: 3, top: 3, bottom: -3, near: 0.5, far: 15 });
    key.shadow.bias = -0.0005;
    scene.add(key);
    const rim = new THREE.DirectionalLight(0x7fe3ff, night ? 2.4 : 1.4); rim.position.set(3, 1.5, -3); scene.add(rim);
    scene.add(new THREE.HemisphereLight(0xe6f4ff, night ? 0x0b1726 : 0x9cc9ec, night ? 0.5 : 0.8));

    const floor = new THREE.Mesh(new THREE.PlaneGeometry(12, 12), new THREE.ShadowMaterial({ opacity: night ? 0.45 : 0.22 }));
    floor.rotation.x = -Math.PI / 2; floor.position.y = -H / 2 - 0.12; floor.receiveShadow = true;
    scene.add(floor);

    /* ---------- o estojo ---------- */
    const root = new THREE.Group(); scene.add(root);
    const caseG = new THREE.Group(); root.add(caseG);

    const bodyMat = new THREE.MeshPhysicalMaterial({ color: st.body, roughness: 0.32, clearcoat: 1, clearcoatRoughness: 0.12 });
    const trayMat = new THREE.MeshPhysicalMaterial({ color: 0x14181e, roughness: 0.72, clearcoat: 0.25, clearcoatRoughness: 0.5, envMapIntensity: 0.35 });
    const greyMat = new THREE.MeshStandardMaterial({ color: 0x2b333d, roughness: 0.5, metalness: 0.1, envMapIntensity: 0.6 });

    const back = new THREE.Mesh(new RoundedBoxGeometry(W, H, BACK_D, 4, 0.025), bodyMat);
    back.position.z = -BACK_D / 2 + 0.005; back.castShadow = true; caseG.add(back);
    const tray = new THREE.Mesh(new THREE.PlaneGeometry(W - 0.07, H - 0.07), trayMat);
    tray.position.z = 0.0062; caseG.add(tray);
    // pino central e as pétalas que seguram o disco
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.072, 0.016, 40), greyMat);
    hub.rotation.x = Math.PI / 2; hub.position.z = 0.013; caseG.add(hub);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.13, 0.012, 12, 48), greyMat);
    ring.position.z = 0.009; caseG.add(ring);
    // presilhas do encarte
    for (const y of [H / 2 - 0.12, -H / 2 + 0.12]) {
      const clip = new THREE.Mesh(new RoundedBoxGeometry(0.22, 0.05, 0.02, 2, 0.008), greyMat);
      clip.position.set(-W / 2 + 0.2, y, 0.012); caseG.add(clip);
    }

    // lombada (presa na metade de trás)
    const spineTex = new THREE.CanvasTexture(makeSpineCanvas(title, st.band, st.body, st.ink, st.label));
    spineTex.colorSpace = THREE.SRGBColorSpace; spineTex.anisotropy = 4;
    const spineD = BACK_D + LID_D + 0.02;
    const spine = new THREE.Mesh(new THREE.PlaneGeometry(spineD, H - 0.01), new THREE.MeshPhysicalMaterial({ map: spineTex, roughness: 0.35, clearcoat: 1, clearcoatRoughness: 0.1 }));
    spine.rotation.y = -Math.PI / 2; spine.position.set(-W / 2 - 0.004, 0, (LID_D + 0.025 - BACK_D) / 2 + 0.003); caseG.add(spine);

    // tampa: gira na dobradiça da borda esquerda
    const hinge = new THREE.Group(); hinge.position.set(-W / 2, 0, 0.025); caseG.add(hinge);
    const lid = new THREE.Mesh(new RoundedBoxGeometry(W, H, LID_D, 4, 0.025), bodyMat);
    lid.position.set(W / 2, 0, LID_D / 2); lid.castShadow = true; hinge.add(lid);
    const coverCanvas = makeCoverCanvas(null, title, st.band, st.ink, st.label);
    const coverTex = new THREE.CanvasTexture(coverCanvas);
    coverTex.colorSpace = THREE.SRGBColorSpace; coverTex.anisotropy = 8;
    const coverMat = new THREE.MeshPhysicalMaterial({ map: coverTex, roughness: 0.55, clearcoat: 0.8, clearcoatRoughness: 0.08, envMapIntensity: 0.55 });
    const front = new THREE.Mesh(new THREE.PlaneGeometry(W - 0.03, H - 0.03), coverMat);
    front.position.set(W / 2, 0, LID_D + 0.0015); hinge.add(front);
    const inside = new THREE.Mesh(new THREE.PlaneGeometry(W - 0.07, H - 0.07), trayMat);
    inside.rotation.y = Math.PI; inside.position.set(W / 2, 0, -0.0015); hinge.add(inside);
    for (const y of [H / 2 - 0.16, -H / 2 + 0.16]) {
      const tab = new THREE.Mesh(new RoundedBoxGeometry(0.16, 0.06, 0.018, 2, 0.006), greyMat);
      tab.position.set(W - 0.16, y, -0.01); hinge.add(tab);
    }

    // disco iridescente com o rótulo da capa
    const discG = new THREE.Group(); discG.position.z = 0.014; caseG.add(discG);
    const discMat = new THREE.MeshPhysicalMaterial({
      color: 0xdfe7ee, metalness: 0.95, roughness: 0.14, clearcoat: 1, clearcoatRoughness: 0.05,
      iridescence: 1, iridescenceIOR: 1.6, iridescenceThicknessMinimum: 180, iridescenceThicknessMaximum: 820,
    });
    const disc = new THREE.Mesh(discGeometry(), discMat); disc.castShadow = true; discG.add(disc);
    const labelTex = new THREE.CanvasTexture(coverCanvas);
    labelTex.colorSpace = THREE.SRGBColorSpace;
    const label = new THREE.Mesh(new THREE.RingGeometry(0.1, 0.41, 96, 1), new THREE.MeshPhysicalMaterial({ map: labelTex, roughness: 0.55, clearcoat: 0.6 }));
    label.position.z = 0.0076; discG.add(label);
    const innerRing = new THREE.Mesh(new THREE.RingGeometry(0.075, 0.1, 64), new THREE.MeshPhysicalMaterial({ color: 0xc9d4de, roughness: 0.35, metalness: 0.2, transparent: true, opacity: 0.7 }));
    innerRing.position.z = 0.0074; discG.add(innerRing);

    // capa de verdade chegando depois (se houver)
    let disposed = false;
    loadImage(cover).then(img => {
      if (disposed || !img) return;
      const c = makeCoverCanvas(img, title, st.band, st.ink, st.label);
      coverTex.image = c; coverTex.needsUpdate = true;
      labelTex.image = c; labelTex.needsUpdate = true;
      kick();
    });

    /* ---------- movimento ---------- */
    const S = {
      scale: new Spring(0.55, 0.55, 170, 15),
      lift: new Spring(-0.5, -0.5, 150, 16),
      turn: new Spring(1.1, 1.1, 120, 13),     // giro do estojo
      tilt: new Spring(0.18, 0.18, 120, 14),
      lid: new Spring(0, 0, 110, 11),           // ângulo da tampa
      dx: new Spring(0, 0, 90, 13),             // disco saindo
      dz: new Spring(0, 0, 160, 18),
      drag: new Spring(0, 0, 90, 12),
    };
    let spin = 0, spinV = 0, t = 0, last = 0, raf = 0, phase: 'open' | 'close' = 'open';
    const events: [number, () => void][] = [];
    const at = (time: number, fn: () => void) => events.push([time, fn]);

    function openTimeline() {
      events.length = 0; t = 0; phase = 'open';
      at(0, () => { S.scale.target = 1; S.lift.target = 0; S.turn.target = 0.55; S.tilt.target = -0.06; });
      at(0.42, () => { S.lid.target = -2.15; S.turn.target = 0.26; });
      at(0.78, () => { S.dz.target = 0.05; });
      at(0.86, () => { S.dx.target = 1.0; spinV = 16; });
    }
    function closeTimeline() {
      events.length = 0; t = 0; phase = 'close';
      for (const s of Object.values(S)) { s.k *= 1.6; s.c *= 1.25; }
      at(0, () => { S.dx.target = 0; spinV = -9; S.drag.target = 0; });
      at(0.16, () => { S.dz.target = 0; S.lid.target = 0; S.turn.target = 0.55; });
      at(0.34, () => { S.scale.target = 0.6; S.lift.target = -0.35; S.turn.target = 1.0; });
    }

    function apply() {
      root.scale.setScalar(S.scale.x);
      root.position.y = S.lift.x;
      root.rotation.set(S.tilt.x, S.turn.x + S.drag.x, 0);
      hinge.rotation.y = S.lid.x;
      discG.position.set(S.dx.x, S.dx.x * 0.06, 0.014 + S.dz.x);
      discG.rotation.z = spin;
      renderer.domElement.style.opacity = String(Math.max(0, Math.min(1, (S.scale.x - 0.55) / 0.3)));
    }

    function frame(now: number) {
      const dt = Math.min(0.05, last ? (now - last) / 1000 : 1 / 60); last = now;
      t += dt;
      for (let i = events.length - 1; i >= 0; i--) if (events[i][0] <= t) { events[i][1](); events.splice(i, 1); }
      const steps = Math.ceil(dt / (1 / 240));
      for (let i = 0; i < steps; i++) for (const s of Object.values(S)) s.step(dt / steps);
      spin += spinV * dt; spinV *= Math.exp(-2.4 * dt); if (Math.abs(spinV) < 0.02) spinV = 0;
      apply();
      renderer.render(scene, camera);
      const moving = events.length > 0 || spinV !== 0 || Object.values(S).some(s => !s.settled);
      raf = moving ? requestAnimationFrame(frame) : 0;
      if (!moving) last = 0;
    }
    function kick() { if (!raf) raf = requestAnimationFrame(frame); }

    if (reduce) {
      S.scale.snap(1); S.lift.snap(0); S.turn.snap(0.26); S.tilt.snap(-0.06); S.lid.snap(-2.15); S.dx.snap(1); S.dz.snap(0.05);
      apply(); renderer.render(scene, camera);
    } else {
      openTimeline(); kick();
    }

    // arrastar gira o estojo; ao soltar ele volta com mola
    let dragging = false, x0 = 0;
    const cv = renderer.domElement;
    cv.style.touchAction = 'none';
    const down = (e: PointerEvent) => { dragging = true; x0 = e.clientX; cv.setPointerCapture(e.pointerId); };
    const move = (e: PointerEvent) => { if (!dragging) return; S.drag.target = Math.max(-1.2, Math.min(1.2, (e.clientX - x0) * 0.012)); kick(); };
    const up = () => { if (!dragging) return; dragging = false; S.drag.target = 0; kick(); };
    cv.addEventListener('pointerdown', down); cv.addEventListener('pointermove', move);
    cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);

    api.current = {
      close: () => {
        if (reduce) return;
        closeTimeline(); kick();
      },
    };

    return () => {
      disposed = true;
      cancelAnimationFrame(raf);
      cv.removeEventListener('pointerdown', down); cv.removeEventListener('pointermove', move);
      cv.removeEventListener('pointerup', up); cv.removeEventListener('pointercancel', up);
      scene.traverse(o => {
        const m = o as THREE.Mesh;
        if (m.geometry) m.geometry.dispose();
        const mat = m.material as THREE.Material | THREE.Material[] | undefined;
        (Array.isArray(mat) ? mat : mat ? [mat] : []).forEach(x => x.dispose());
      });
      coverTex.dispose(); labelTex.dispose(); spineTex.dispose(); envTex.dispose(); pmrem.dispose();
      renderer.dispose(); renderer.forceContextLoss();
      cv.remove();
    };
  }, [title, cover, platform]);

  useEffect(() => { if (closing) api.current?.close(); }, [closing]);

  return <div ref={host} className="mo3" aria-hidden="true" />;
}
