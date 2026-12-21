/**
 * Decisão "composição estática?" ANTES da hidratação. Um pequeno script inline (no <head>) lê
 * movimento reduzido, "poupar dados"/2G e o renderizador WebGL e marca <html data-hero="static">;
 * o HTML do servidor inclui as duas composições e o CSS mostra a certa no primeiro frame.
 * Assim, quem recebe a composição estática não espera pela hidratação do React (antes, o título
 * final só aparecia depois dela → LCP tardio e salto de layout).
 * As regras são as mesmas de CinematicHero/quality.ts; o resultado do teste WebGL é partilhado
 * (window.__heroProbe) para não criar dois contextos.
 */
export const SOFTWARE_GPU_RE = /swiftshader|llvmpipe|softpipe|software|basic render/i;

export type HeroProbe = { webgl: boolean; gpu: string };

export const HERO_PROBE_SCRIPT = `(function(){try{var d=document.documentElement,w=window,f=/[?&]quality=(ultra|high|medium|low)\\b/.test(location.search),rm=w.matchMedia("(prefers-reduced-motion: reduce)").matches,c=navigator.connection,slow=!!c&&(c.saveData===true||/(^|-)2g$/.test(c.effectiveType||"")),gpu="",ok=false;try{var cv=document.createElement("canvas"),gl=cv.getContext("webgl2")||cv.getContext("webgl");if(gl){ok=true;var e=gl.getExtension("WEBGL_debug_renderer_info");gpu=String(gl.getParameter(e?e.UNMASKED_RENDERER_WEBGL:gl.RENDERER)||"");var l=gl.getExtension("WEBGL_lose_context");l&&l.loseContext()}}catch(x){}w.__heroProbe={webgl:ok,gpu:gpu};if(rm||(!f&&(slow||(ok&&${SOFTWARE_GPU_RE.toString()}.test(gpu)))))d.setAttribute("data-hero","static")}catch(x){}})();`;

export function readHeroProbe(): HeroProbe | null {
  if (typeof window === "undefined") return null;
  return (window as unknown as { __heroProbe?: HeroProbe }).__heroProbe ?? null;
}
