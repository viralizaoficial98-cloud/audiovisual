"use client";

import { Component, Suspense, type ComponentType, type ReactNode } from "react";
import { useGLTF } from "@react-three/drei";
import * as THREE from "three";

/**
 * Ranhuras (slots) para modelos GLB optimizados — substituição GRADUAL dos modelos procedurais.
 *
 * Estado actual: `GLB_MODELS` está VAZIO → nada muda, nada é descarregado, o custo é nulo.
 * Para trocar uma peça: coloque o GLB em `public/models/`, registe-o abaixo e valide-o com
 * `node scripts/check-glb.mjs <ficheiro>` (orçamentos de triângulos/peso/texturas).
 * Se o GLB falhar a carregar (rede, formato), a peça procedural continua a ser desenhada.
 * Ver docs/MODELOS-3D.md (inventário, prioridades, orçamentos, licenças).
 */
export type SlotId =
  | "cinema-camera"
  | "armchair"
  | "sofa"
  | "podcast-mic"
  | "headphones"
  | "tv"
  | "studio-camera"
  | "plant"
  | "led-panel"
  | "softbox"
  | "ring-light"
  | "light-stand";

export type GlbEntry = {
  url: string;
  /** Escala uniforme aplicada ao modelo (o procedural usa metros). */
  scale?: number;
  position?: [number, number, number];
  rotation?: [number, number, number];
};

export const GLB_MODELS: Partial<Record<SlotId, GlbEntry>> = {};

function Glb({ entry }: { entry: GlbEntry }) {
  const { scene } = useGLTF(entry.url);
  const obj = scene.clone(true);
  obj.traverse((o) => {
    if ((o as THREE.Mesh).isMesh) {
      o.castShadow = true;
      o.receiveShadow = true;
    }
  });
  return <primitive object={obj} scale={entry.scale ?? 1} position={entry.position} rotation={entry.rotation} />;
}

class SlotBoundary extends Component<{ fallback: ReactNode; children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}

/** Envolve um componente procedural: usa o GLB registado (se existir) com o procedural como reserva. */
export function withSlot<P extends object>(id: SlotId, Procedural: ComponentType<P>) {
  function Slotted(props: P) {
    const entry = GLB_MODELS[id];
    if (!entry) return <Procedural {...props} />;
    const fallback = <Procedural {...props} />;
    return (
      <SlotBoundary fallback={fallback}>
        <Suspense fallback={fallback}>
          <Glb entry={entry} />
        </Suspense>
      </SlotBoundary>
    );
  }
  Slotted.displayName = `Slot(${id})`;
  return Slotted;
}
