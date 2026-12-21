"use client";

import { useEffect, useRef } from "react";
import * as THREE from "three";
import { useFrame, useThree } from "@react-three/fiber";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import type { QualityTier } from "@/lib/quality";
import { heroState } from "@/animation/heroState";

/**
 * REDUÇÃO DE DRAW CALLS (a cena tem ~700 malhas; cada uma é uma chamada de desenho).
 *
 * 1) Fusão automática ("batching") das peças ASSENTES. Cada grupo nomeado da cena (tripé,
 *    painel LED, cadeira…) é uma unidade. Quando nenhuma das suas malhas se mexe (posição
 *    relativa ao grupo, escala, visibilidade) durante alguns frames — isto é, a peça já foi
 *    montada —, as malhas são fundidas por material numa só malha (UMA draw call por
 *    material, em vez de dezenas). As originais saem do desenho pela camada 1 (nenhuma
 *    animação mexe em camadas), e a malha fundida é filha do grupo: herda o seu movimento e a
 *    sua visibilidade. Se uma peça voltar a mexer-se (recuar a sequência, rever a introdução),
 *    a fusão desfaz-se de imediato e as originais regressam. Os materiais são os MESMOS
 *    objectos → animações de material (emissivo dos LEDs, opacidade) continuam a funcionar.
 *
 * 2) Corte de detalhe: nos níveis mais baixos, as peças minúsculas (parafusos, botões, cabos)
 *    do kit e do estúdio — um pormenor de poucos píxeis a esta distância — deixam de ser
 *    desenhadas (camada 2).
 */

/** Raio mínimo (m, no mundo) para uma peça do kit/estúdio ser desenhada, por nível. */
export const DETAIL_MIN_RADIUS: Record<QualityTier, number> = { low: 0.1, medium: 0.06, high: 0.03, ultra: 0 };
/** Frames sem mexer até uma unidade ser fundida. */
const SETTLE_FRAMES = 24;
const MAX_MERGES_PER_FRAME = 2;
const EPS = 1e-5;
const LAYER_BATCHED = 1;
const LAYER_CULLED = 2;

const defaultBeforeRender = THREE.Object3D.prototype.onBeforeRender;

type Member = { mesh: THREE.Mesh; snap: Float32Array };
type Unit = {
  root: THREE.Object3D;
  members: Member[];
  stable: number;
  merged: THREE.Mesh[] | null;
};

function mergeable(m: THREE.Mesh): boolean {
  if (!m.isMesh || (m as THREE.InstancedMesh).isInstancedMesh || (m as THREE.SkinnedMesh).isSkinnedMesh) return false;
  const mat = m.material as THREE.Material | THREE.Material[];
  if (!mat || Array.isArray(mat) || mat.transparent || (mat as THREE.MeshBasicMaterial).wireframe || mat.visible === false) return false;
  if ((mat as THREE.MeshPhysicalMaterial).transmission > 0) return false;
  if (m.onBeforeRender !== defaultBeforeRender || m.userData.noBatch) return false;
  const g = m.geometry;
  if (!g || !g.attributes.position || g.morphAttributes.position) return false;
  return true;
}

/** Visibilidade da malha dentro da unidade (ela própria e os pais até à raiz da unidade). */
function visibleInside(m: THREE.Object3D, root: THREE.Object3D): boolean {
  for (let o: THREE.Object3D | null = m; o; o = o.parent) {
    if (!o.visible) return false;
    if (o === root) break;
  }
  return true;
}

/**
 * Deteta as unidades, de baixo para cima: cada grupo (nomeado ou não) que tenha ≥ 3 malhas
 * fundíveis AINDA NÃO reclamadas por um sub-grupo forma uma unidade com essas malhas. Assim
 * cada peça (tripé, cadeira…) assenta e funde-se por si, e as malhas soltas de um grupo
 * maior fundem-se quando esse grupo assentar.
 */
function collectUnits(scene: THREE.Object3D): Unit[] {
  const units: Unit[] = [];
  const claimed = new Set<THREE.Object3D>();
  const visit = (o: THREE.Object3D) => {
    o.children.forEach(visit);
    if (o.type !== "Group") return;
    const members: Member[] = [];
    o.traverse((c) => {
      const m = c as THREE.Mesh;
      if (m.isMesh && !claimed.has(m) && mergeable(m)) members.push({ mesh: m, snap: new Float32Array(17) });
    });
    if (members.length < 3) return;
    members.forEach((mb) => claimed.add(mb.mesh));
    units.push({ root: o, members, stable: 0, merged: null });
  };
  scene.children.forEach(visit);
  return units;
}

const inv = new THREE.Matrix4();
const rel = new THREE.Matrix4();

/** Actualiza o instantâneo; devolve true se algo mudou desde o frame anterior. */
function refresh(u: Unit): boolean {
  inv.copy(u.root.matrixWorld).invert();
  let changed = false;
  for (const mb of u.members) {
    rel.multiplyMatrices(inv, mb.mesh.matrixWorld);
    const e = rel.elements;
    const s = mb.snap;
    for (let i = 0; i < 16; i++) {
      if (Math.abs(e[i] - s[i]) > EPS) {
        changed = true;
        s[i] = e[i];
      }
    }
    const v = visibleInside(mb.mesh, u.root) ? 1 : 0;
    if (s[16] !== v) {
      changed = true;
      s[16] = v;
    }
  }
  return changed;
}

function bake(mesh: THREE.Mesh, relMatrix: THREE.Matrix4): THREE.BufferGeometry {
  let g = mesh.geometry.clone();
  for (const k of Object.keys(g.attributes)) if (k !== "position" && k !== "normal" && k !== "uv") g.deleteAttribute(k);
  if (g.index) g = g.toNonIndexed();
  g.applyMatrix4(relMatrix);
  if (relMatrix.determinant() < 0) {
    // espelhada: troca dois vértices de cada triângulo para manter a face exterior
    for (const k of Object.keys(g.attributes)) {
      const a = g.attributes[k] as THREE.BufferAttribute;
      const n = a.itemSize;
      for (let t = 0; t + 2 < a.count; t += 3) {
        for (let c = 0; c < n; c++) {
          const x = a.array[(t + 1) * n + c];
          (a.array as Float32Array)[(t + 1) * n + c] = a.array[(t + 2) * n + c];
          (a.array as Float32Array)[(t + 2) * n + c] = x;
        }
      }
    }
  }
  return g;
}

function merge(u: Unit): boolean {
  inv.copy(u.root.matrixWorld).invert();
  const buckets = new Map<string, Member[]>();
  for (const mb of u.members) {
    if (!mb.snap[16]) continue; // escondida: fica como está
    const m = mb.mesh;
    if (m.layers.mask !== 1) continue; // já cortada/fundida
    const g = m.geometry;
    const key = [(m.material as THREE.Material).uuid, m.renderOrder, g.attributes.normal ? 1 : 0, g.attributes.uv ? 1 : 0, m.castShadow ? 1 : 0, m.receiveShadow ? 1 : 0, m.frustumCulled ? 1 : 0].join("|");
    (buckets.get(key) ?? buckets.set(key, []).get(key)!).push(mb);
  }
  const out: THREE.Mesh[] = [];
  for (const list of buckets.values()) {
    if (list.length < 2) continue;
    const geos = list.map((mb) => {
      rel.multiplyMatrices(inv, mb.mesh.matrixWorld);
      return bake(mb.mesh, rel);
    });
    const merged = mergeGeometries(geos, false);
    geos.forEach((g) => g.dispose());
    if (!merged) continue;
    const first = list[0].mesh;
    const mesh = new THREE.Mesh(merged, first.material as THREE.Material);
    mesh.castShadow = first.castShadow;
    mesh.receiveShadow = first.receiveShadow;
    mesh.renderOrder = first.renderOrder;
    mesh.name = "lote";
    mesh.userData.noBatch = true;
    u.root.add(mesh);
    mesh.matrixWorldNeedsUpdate = true;
    list.forEach((mb) => mb.mesh.layers.set(LAYER_BATCHED));
    (mesh as THREE.Mesh & { __members?: THREE.Mesh[] }).__members = list.map((mb) => mb.mesh);
    out.push(mesh);
  }
  u.merged = out;
  return out.length > 0;
}

function unmerge(u: Unit) {
  if (!u.merged) return;
  for (const mesh of u.merged) {
    ((mesh as THREE.Mesh & { __members?: THREE.Mesh[] }).__members ?? []).forEach((m) => m.layers.set(0));
    mesh.removeFromParent();
    mesh.geometry.dispose();
  }
  u.merged = null;
}

/** Corta (camada 2) as malhas do kit/estúdio abaixo do raio mínimo do nível. Medido com a cena no estado final. */
export function cullDetail(scene: THREE.Object3D, tier: QualityTier) {
  const min = DETAIL_MIN_RADIUS[tier];
  if (min <= 0) return 0;
  const pos = new THREE.Vector3();
  const rot = new THREE.Quaternion();
  const sc = new THREE.Vector3();
  let n = 0;
  scene.traverse((o) => {
    if (o.name !== "kit-iluminacao" && o.name !== "estudio") return;
    o.traverse((c) => {
      const m = c as THREE.Mesh;
      if (!m.isMesh || (m as THREE.InstancedMesh).isInstancedMesh || m.userData.noBatch) return;
      const g = m.geometry;
      if (!g.boundingSphere) g.computeBoundingSphere();
      m.matrixWorld.decompose(pos, rot, sc);
      if (g.boundingSphere && g.boundingSphere.radius * Math.max(sc.x, sc.y, sc.z) < min) {
        m.layers.set(LAYER_CULLED);
        n++;
      }
    });
  });
  return n;
}

/** Fusão automática das peças assentes (ver comentário no topo). */
export function StaticBatcher() {
  // ?nobatch desliga a fusão (diagnóstico e comparação pixel a pixel nos testes)
  const enabled = typeof window === "undefined" || !/[?&]nobatch\b/.test(window.location.search);
  const scene = useThree((s) => s.scene);
  const state = useRef<{ units: Unit[]; prepared: number; frame: number }>({ units: [], prepared: -9, frame: 0 });

  useEffect(() => {
    const st = state.current;
    if (window.location.search.includes("perf")) (window as unknown as { __viralizaBatch?: unknown }).__viralizaBatch = st;
    return () => {
      st.units.forEach(unmerge);
      st.units = [];
    };
  }, [scene]);

  useFrame(() => {
    if (!enabled) return;
    const st = state.current;
    st.frame++;
    // volta a procurar unidades de vez em quando (os estágios 1 e 2 montam-se mais tarde)
    if (st.frame % 30 === 1 || st.prepared !== heroState.prepared) {
      st.prepared = heroState.prepared;
      const known = new Set(st.units.map((u) => u.root));
      for (const u of collectUnits(scene)) if (!known.has(u.root)) st.units.push(u);
    }
    let merges = 0;
    for (const u of st.units) {
      const changed = refresh(u);
      if (changed) {
        u.stable = 0;
        if (u.merged) unmerge(u);
      } else if (!u.merged && ++u.stable >= SETTLE_FRAMES && merges < MAX_MERGES_PER_FRAME) {
        if (merge(u)) merges++;
        else u.stable = -1e9; // nada a fundir
      }
    }
  });
  return null;
}
