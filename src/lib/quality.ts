/**
 * Detecção do nível de qualidade gráfica. A cena adapta resolução, sombras, pós-processamento
 * e quantidade de adereços consoante o nível (a sequência de montagem é igual em todos).
 * Em tempo real, a resolução adaptativa da cena (AdaptiveResolution) ajusta ainda o
 * devicePixelRatio se o ritmo dos frames cair.
 */
import { SOFTWARE_GPU_RE, readHeroProbe } from "./heroProbe";

export type QualityTier = "ultra" | "high" | "medium" | "low";

const ORDER: QualityTier[] = ["low", "medium", "high", "ultra"];
/** O nível `t` é pelo menos `min` (ex.: ultra ⊇ high). */
export const tierAtLeast = (t: QualityTier, min: QualityTier) => ORDER.indexOf(t) >= ORDER.indexOf(min);
/** Nível imediatamente abaixo (o mais baixo mantém-se). */
export const lowerTier = (t: QualityTier): QualityTier => ORDER[Math.max(0, ORDER.indexOf(t) - 1)];

/**
 * Se a animação não correu bem neste separador (resolução mínima e ainda lenta), o nível desce
 * UMA vez e fica registado para a sessão: as visitas seguintes começam já abaixo, sem repetir o
 * período de adaptação. Nunca sobe durante a animação (evita oscilações de qualidade).
 */
const CAP_KEY = "viraliza:tier-cap";
export function rememberTierCap(t: QualityTier) {
  try {
    window.sessionStorage.setItem(CAP_KEY, t);
  } catch {
    /* armazenamento bloqueado: só não persiste */
  }
}
function readTierCap(): QualityTier | null {
  try {
    const v = window.sessionStorage.getItem(CAP_KEY);
    return v && (ORDER as string[]).includes(v) ? (v as QualityTier) : null;
  } catch {
    return null;
  }
}

/** Nome da GPU (quando o navegador o revela), lido no teste de WebGL. */
let gpuName = "";

export function detectWebGL(): boolean {
  if (typeof window === "undefined") return false;
  const probe = readHeroProbe(); // já medido por um script inline, antes da hidratação
  if (probe) {
    gpuName = probe.gpu;
    return probe.webgl;
  }
  try {
    const canvas = document.createElement("canvas");
    const gl = (canvas.getContext("webgl2") || canvas.getContext("webgl")) as WebGLRenderingContext | null;
    if (!gl) return false;
    const ok = typeof gl.getParameter === "function";
    try {
      const dbg = gl.getExtension("WEBGL_debug_renderer_info");
      gpuName = String(gl.getParameter(dbg ? dbg.UNMASKED_RENDERER_WEBGL : gl.RENDERER) ?? "");
    } catch {
      gpuName = "";
    }
    gl.getExtension("WEBGL_lose_context")?.loseContext();
    return ok;
  } catch {
    return false;
  }
}

/** O nível foi imposto por parâmetro (?quality=…) — diagnóstico e testes. */
export function isTierForced(): boolean {
  if (typeof window === "undefined") return false;
  return /[?&]quality=(ultra|high|medium|low)\b/.test(window.location.search);
}

/**
 * As protecções contra congelamentos e ecrãs pretos (prazo da sequência, descida de nível,
 * desempenho inaceitável, perda de contexto) estão SEMPRE activas em produção — também quando a
 * qualidade é escolhida manualmente (?quality=). A única excepção é um navegador automatizado
 * (navigator.webdriver, ex.: Playwright) com a qualidade forçada: os testes precisam de ver a
 * sequência 3D completa num renderizador por software, que seria considerado "lento".
 */
export function guardsSuspended(): boolean {
  if (typeof window === "undefined") return false;
  return isTierForced() && navigator.webdriver === true;
}

/** Características do aparelho (as que o navegador revela). */
function device() {
  const nav = navigator as Navigator & { deviceMemory?: number };
  const ua = nav.userAgent || "";
  return {
    // o Safari (iOS) não revela a memória e pode reportar menos núcleos do que os reais
    ios: /iPad|iPhone|iPod/.test(ua) || (nav.platform === "MacIntel" && nav.maxTouchPoints > 1),
    cores: nav.hardwareConcurrency || 4,
    memory: nav.deviceMemory ?? 8,
    coarse: window.matchMedia("(pointer: coarse)").matches,
    small: Math.min(window.innerWidth, window.innerHeight) < 600,
    software: SOFTWARE_GPU_RE.test(gpuName),
  };
}

/**
 * Aparelho que à partida não consegue reproduzir a montagem 3D → composição final estática.
 * Só sem GPU real (renderização por software). Todos os outros — incluindo telemóveis
 * modestos — recebem a sequência 3D com a qualidade reduzida progressivamente (nível,
 * resolução adaptativa, partículas, sombras, pós-processamento); só se, mesmo na qualidade
 * mínima, a animação ficar abaixo de ~8 fps é que o banner passa à composição estática
 * (ver AdaptiveResolution em HeroScene.tsx).
 */
export function isWeakDevice(): boolean {
  if (typeof window === "undefined") return false;
  return device().software;
}

export function detectTier(): QualityTier {
  if (typeof window === "undefined") return "medium";
  const params = new URLSearchParams(window.location.search);
  const forced = params.get("quality");
  if (forced === "ultra" || forced === "high" || forced === "medium" || forced === "low") return forced;
  const t = baseTier();
  const cap = readTierCap();
  return cap && !tierAtLeast(cap, t) ? cap : t;
}

function baseTier(): QualityTier {
  const d = device();
  // renderização por software (sem GPU real): só o essencial
  if (d.software) return "low";
  // telemóveis e tablets: qualidade optimizada (sem pós-processamento, resolução ≤ 1.25×);
  // "low" só para aparelhos claramente modestos; nunca "high/ultra" (o ecrã táctil é o limite)
  if (d.coarse || d.small) return !d.ios && (d.memory <= 3 || d.cores <= 4) ? "low" : "medium";
  // computadores modestos
  if (d.cores <= 2 || d.memory <= 2) return "low";
  // computadores convencionais: GPU integrada (Intel HD/UHD/Iris, APUs AMD "Radeon Graphics",
  // ARM) ou 4 núcleos → qualidade equilibrada (pós-processamento sim, sombras não).
  if (d.cores <= 4 || /intel(?!.*\barc\b)|radeon\(tm\) graphics|radeon graphics|vega \d+ graphics|mali|adreno|powervr/i.test(gpuName)) return "medium";
  // computadores bons → high (sem sombras dinâmicas nem reflexo no chão: a fluidez vem primeiro).
  // "ultra" (sombras suaves, reflexo, MSAA) só existe se for pedido com ?quality=ultra.
  return "high";
}

export function prefersReducedMotion(): boolean {
  if (typeof window === "undefined") return false;
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

/**
 * Ligação lenta ou "poupar dados": o motor 3D (~1 MB de JavaScript + texturas) não compensa →
 * composição final estática (leve), com todos os botões. Só onde o navegador revela o estado
 * da rede (Chromium); nos outros a cena carrega normalmente, em segundo plano.
 */
export function isSlowConnection(): boolean {
  if (typeof navigator === "undefined") return false;
  const c = (navigator as Navigator & { connection?: { saveData?: boolean; effectiveType?: string } }).connection;
  return !!c && (c.saveData === true || c.effectiveType === "slow-2g" || c.effectiveType === "2g");
}
