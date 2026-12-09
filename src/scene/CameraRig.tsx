"use client";

import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { useThree } from "@react-three/fiber";
import { clamp, lerp, range, sampleKeys } from "@/animation/math";
import { useAnim } from "./parts/driver";
import { HERO_ASSEMBLY as H } from "./layout";

/**
 * Câmara virtual. Keyframes [posição, alvo, fov] interpolados por Catmull-Rom em
 * função do progresso: aproximação macro na montagem da câmara, recuo para revelar
 * a iluminação, travelling para trás enquanto o estúdio é construído e dolly-out final.
 */
type K = { at: number; v: [number, number, number, number, number, number, number] };

const k = (at: number, pos: [number, number, number], tgt: [number, number, number], fov: number): K => ({ at, v: [...pos, ...tgt, fov] });
const h = (dx: number, dy: number, dz: number): [number, number, number] => [H[0] + dx, H[1] + dy, H[2] + dz];

export const CAMERA_KEYS: K[] = [
  // peças pousadas no chão — plano largo, ligeiramente picado
  k(0.0, h(0.05, 0.78, 2.15), h(-0.02, -0.4, 0.05), 40),
  k(0.06, h(0.12, 0.66, 2.0), h(-0.02, -0.32, 0.04), 39),
  // levitação: a câmara desce ao nível da constelação
  k(0.12, h(0.25, 0.3, 1.8), h(-0.08, 0.02, 0), 38),
  // estrutura interna e electrónica: aproximação
  k(0.18, h(0.34, 0.2, 1.38), h(-0.02, 0.0, 0), 36),
  k(0.24, h(0.2, 0.14, 1.12), h(0.02, 0.0, 0), 35),
  // conjunto óptico: vista frontal-esquerda, ao longo do eixo da lente
  k(0.29, h(-0.55, 0.12, 1.25), h(-0.3, 0.0, 0.05), 36),
  // painéis e acessórios (câmara à direita, espaço para o texto)
  k(0.335, h(0.0, 0.24, 1.5), h(-0.3, 0.04, 0), 37),
  k(0.362, h(0.0, 0.16, 1.32), h(-0.26, 0.05, 0), 36),
  // revelação: a câmara roda para a frente; aproximação à lente
  k(0.39, h(-0.2, 0.16, 1.5), h(-0.24, 0.1, 0.2), 35),
  k(0.4, h(0.0, 0.2, 1.55), h(-0.1, 0.08, 0.1), 36),
  k(0.42, [3.0, 1.85, 4.7], [3.25, 1.3, 0.9], 40),
  // FASE LUZ — flat-lay visto de cima, levitação, suportes, equipamentos, acendimento, revelação
  k(0.432, [2.3, 3.25, 4.5], [2.2, 0.0, -0.25], 42),
  k(0.445, [2.4, 2.5, 4.9], [2.15, 0.4, -0.35], 41),
  k(0.46, [2.15, 1.75, 5.1], [2.1, 0.8, -0.5], 40),
  k(0.475, [2.0, 1.55, 4.8], [2.1, 1.1, -0.6], 40),
  k(0.495, [2.3, 1.7, 4.3], [2.1, 1.5, -0.7], 40),
  k(0.5125, [2.0, 1.5, 4.1], [2.1, 1.45, -0.7], 40),
  k(0.535, [2.15, 1.42, 5.4], [2.15, 1.25, -0.7], 38),
  k(0.545, [2.2, 1.42, 5.95], [2.2, 1.28, -0.8], 36),
  k(0.55, [2.2, 1.44, 6.15], [2.2, 1.28, -0.85], 36),
  // (mesmo valor do antigo keyframe 0.63: preserva a tangente — e portanto o movimento —
  //  da pausa aprovada no fim da fase LUZ)
  k(0.556, [1.7, 2.1, 7.3], [1.4, 1.45, -2.0], 42),
  // FASE ESTÚDIO — sala vazia vista de cima, levitação, montagem, composição Podcast Parte3
  k(0.572, [2.0, 3.7, 9.4], [2.0, 0.4, 0.6], 44),
  k(0.6, [2.0, 3.3, 9.2], [2.0, 0.9, -0.6], 44),
  k(0.64, [2.0, 2.9, 8.2], [2.0, 1.5, -1.8], 44),
  k(0.6875, [2.0, 2.45, 7.0], [2.0, 1.6, -2.4], 44),
  k(0.74, [2.0, 2.15, 6.0], [2.0, 1.6, -2.7], 45),
  k(0.8125, [2.0, 1.95, 5.2], [2.0, 1.6, -2.9], 46),
  k(0.87, [2.0, 1.85, 4.75], [2.0, 1.6, -3.0], 46),
  // 100% + BANNER FINAL — aproximação cinematográfica suave e estabilização
  k(0.9, [2.0, 1.8, 4.55], [2.0, 1.62, -3.0], 46),
  k(0.955, [2.0, 1.76, 4.2], [2.0, 1.66, -3.0], 45.5),
  k(1.0, [2.0, 1.76, 4.17], [2.0, 1.66, -3.0], 45.5),
];

const DESIGN_ASPECT = 16 / 9;

/**
 * Zonas de segurança dos textos: em cada fase com título, o cenário é deslocado (view offset da
 * câmara — sem mexer na montagem) para o lado oposto ao texto. [x, y] em fracção do ecrã;
 * x > 0 move o cenário para a direita, y > 0 para cima. As janelas coincidem com OVERLAY_TIMING.
 * Layouts (os mesmos da CSS em globals.css → "HERO"): vertical, compacto (altura ≤ 520 px) e normal.
 */
type Shift = [number, number];
const VIEW_SHIFT: Record<"portrait" | "squat" | "wide", Record<"camera" | "lights" | "studio" | "reveal", Shift>> = {
  portrait: { camera: [0, -0.13], lights: [0, -0.13], studio: [0, -0.12], reveal: [0, 0.16] },
  squat: { camera: [0.14, 0], lights: [-0.11, 0], studio: [0.13, 0], reveal: [0.17, 0] },
  wide: { camera: [0.05, 0], lights: [-0.04, -0.13], studio: [0.05, 0], reveal: [0, 0.1] },
};
const bump = (p: number, a: number, b: number, c: number, d: number) => range(p, a, b) - range(p, c, d);
export function layoutOf(w: number, h: number): "portrait" | "squat" | "wide" {
  if (w <= h) return "portrait";
  return h <= 520 && w / h >= 1.1 ? "squat" : "wide";
}

export function CameraRig({ parallax = true }: { parallax?: boolean }) {
  const camera = useThree((s) => s.camera) as THREE.PerspectiveCamera;
  const size = useThree((s) => s.size);
  const out = useMemo(() => new Array(7).fill(0), []);
  const pos = useMemo(() => new THREE.Vector3(), []);
  const tgt = useMemo(() => new THREE.Vector3(), []);
  const pointer = useRef({ x: 0, y: 0, sx: 0, sy: 0 });
  const view = useRef({ x: 0, y: 0, w: 0, h: 0 });

  useEffect(() => {
    if (!parallax) return;
    const onMove = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return;
      pointer.current.x = (e.clientX / window.innerWidth) * 2 - 1;
      pointer.current.y = (e.clientY / window.innerHeight) * 2 - 1;
    };
    window.addEventListener("pointermove", onMove, { passive: true });
    return () => window.removeEventListener("pointermove", onMove);
  }, [parallax]);

  useAnim((p, _t, dt) => {
    sampleKeys(CAMERA_KEYS, p, out);
    pos.set(out[0], out[1], out[2]);
    tgt.set(out[3], out[4], out[5]);
    let fov = out[6];

    // Ecrãs mais estreitos que 16:9: alarga o FOV até um limite e recua o resto,
    // com menos recuo dentro da sala (para não sair pelas paredes).
    const aspect = size.width / Math.max(1, size.height);
    if (aspect < DESIGN_ASPECT) {
      const need = DESIGN_ASPECT / aspect;
      const inRoom = range(p, 0.38, 0.5);
      // dentro da sala alarga-se mais o FOV e quase não se recua (para não sair pelas paredes)
      const fovGain = Math.min(need, lerp(1.8, 2.1, inRoom));
      fov = THREE.MathUtils.radToDeg(2 * Math.atan(Math.tan(THREE.MathUtils.degToRad(fov / 2)) * fovGain));
      const rest = need / fovGain;
      if (rest > 1) {
        // fases da câmara e da LUZ: recua o necessário para manter o mesmo campo de visão
        // horizontal do desktop (nada fica cortado); dentro da sala recua o suficiente para os
        // equipamentos laterais (softboxes, câmaras nos tripés) caberem no ecrã vertical, sem
        // sair da sala (expoente 0.45, validado de 320×568 a 430×932)
        // (+12% na câmara/luzes: as peças mais próximas, como a lente, ficam dentro do ecrã)
        const d = Math.pow(rest, lerp(1.0, 0.45, inRoom)) * (1 + 0.12 * (1 - inRoom));
        pos.sub(tgt).multiplyScalar(d).add(tgt);
      }
      // no telemóvel o set de podcast é o protagonista: centra a câmara nele
      const focusX = (1.7 - tgt.x) * inRoom * 0.7;
      pos.x += focusX;
      tgt.x += focusX;
      fov = clamp(fov, 20, 78);
    }

    // parallax subtil do rato (desktop)
    const pt = pointer.current;
    const s = 1 - Math.exp(-dt * 3);
    pt.sx += (pt.x - pt.sx) * s;
    pt.sy += (pt.y - pt.sy) * s;
    const dist = pos.distanceTo(tgt);
    pos.x += pt.sx * 0.035 * dist;
    pos.y -= pt.sy * 0.02 * dist;

    // deslocamento do cenário para libertar a zona do texto da fase actual
    const sh = VIEW_SHIFT[layoutOf(size.width, size.height)];
    const wc = bump(p, 0.3, 0.34, 0.385, 0.415);
    const wl = bump(p, 0.505, 0.518, 0.534, 0.543);
    const ws = bump(p, 0.6, 0.63, 0.69, 0.715);
    const wr = range(p, 0.92, 0.975);
    // telemóveis verticais baixos (ex.: 320×568): o bloco de título/botões ocupa mais ecrã → sobe mais o cenário
    const tallBoost = layoutOf(size.width, size.height) === "portrait" ? Math.max(0, (700 - size.height) / 700) * 0.45 : 0;
    const sx = wc * sh.camera[0] + wl * sh.lights[0] + ws * sh.studio[0] + wr * sh.reveal[0];
    const sy = wc * sh.camera[1] + wl * sh.lights[1] + ws * sh.studio[1] + wr * (sh.reveal[1] + tallBoost);
    const v = view.current;
    const [vx, vy] = [-sx * size.width, sy * size.height];
    if (Math.abs(vx - v.x) > 0.25 || Math.abs(vy - v.y) > 0.25 || v.w !== size.width || v.h !== size.height) {
      Object.assign(v, { x: vx, y: vy, w: size.width, h: size.height });
      if (Math.abs(vx) < 0.25 && Math.abs(vy) < 0.25) camera.clearViewOffset();
      else camera.setViewOffset(size.width, size.height, vx, vy, size.width, size.height);
    }

    camera.position.copy(pos);
    if (Math.abs(camera.fov - fov) > 1e-3) {
      camera.fov = fov;
      camera.updateProjectionMatrix();
    }
    camera.lookAt(tgt);
  });

  return null;
}
