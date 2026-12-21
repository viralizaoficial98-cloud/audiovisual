import { test } from "node:test";
import assert from "node:assert/strict";
import { estimatePodcast, formatDatePt, formatKz } from "@/lib/format";
import { buildMessage, mailtoLink, whatsappLink } from "@/lib/whatsapp";
import { isEmail, isFutureOrToday, isPhone, validateContact } from "@/lib/validation";
import { clamp, ease, range, sampleKeys } from "@/animation/math";
import { LIGHTS, PHASES, STUDIO_STEPS } from "@/animation/phases";
import { CAMERA_KEYS } from "@/scene/CameraRig";
import { RAW_DISCLAIMER, editPackages, rawRecording } from "@/content/pricing";
import { PHOTO_UNIT_PRICE, photoPackages } from "@/content/photography";
import { findOffer, offersByService } from "@/content/offers";
import { emptyReservation, reservationMessage, validateReservation } from "@/lib/reservation";

test("preço da sala: 40.000 Kz por hora", () => {
  assert.equal(formatKz(estimatePodcast(1)), "40.000 Kz");
  assert.equal(formatKz(estimatePodcast(2)), "80.000 Kz");
  assert.equal(formatKz(estimatePodcast(3)), "120.000 Kz");
  assert.equal(estimatePodcast(0), 0);
  assert.equal(formatDatePt("2026-12-05"), "05/12/2026");
});

test("links de WhatsApp e e-mail", () => {
  assert.equal(whatsappLink(), "https://wa.me/244973581978");
  const l = whatsappLink("Olá & bom dia");
  assert.ok(l.startsWith("https://wa.me/244973581978?text="));
  assert.equal(decodeURIComponent(l.split("text=")[1]), "Olá & bom dia");
  assert.ok(mailtoLink("Assunto teste").startsWith("mailto:comercial@viralizahost.com?subject=Assunto%20teste"));
  const msg = buildMessage("Título", [["Nome", "Ana"], ["Empresa", ""], ["Horas", 2]]);
  assert.equal(msg, "*Título*\n\n*Nome:* Ana\n*Horas:* 2");
});

test("validações", () => {
  assert.ok(isEmail("a@b.co"));
  assert.ok(!isEmail("a@b"));
  assert.ok(isPhone("923 456 789"));
  assert.ok(isPhone("+244 973 581 978"));
  assert.ok(!isPhone("123"));
  const today = new Date(2026, 10, 19);
  assert.ok(isFutureOrToday("2026-11-19", today));
  assert.ok(!isFutureOrToday("2026-11-18", today));
  const ok = { ...emptyReservation("profissional"), name: "Ana Silva", phone: "923456789", date: "2099-01-01", time: "10:00" };
  assert.deepEqual(validateReservation(ok), {});
  const bad = validateReservation({ ...ok, name: "", date: "2000-01-01", time: "", offerId: "" });
  assert.deepEqual(Object.keys(bad).sort(), ["date", "name", "offerId", "time"]);
  assert.ok(validateContact({ name: "Ana", email: "", phone: "", subject: "x", message: "olá olá olá" }).email);
});

test("fases da timeline são contínuas e ordenadas", () => {
  const order = [PHASES.exploded, PHASES.camera, PHASES.lights, PHASES.studio, PHASES.reveal];
  assert.equal(order[0].start, 0);
  assert.equal(order[order.length - 1].end, 1);
  for (let i = 1; i < order.length; i++) assert.equal(order[i].start, order[i - 1].end);
  for (const [a, b] of Object.values(LIGHTS)) assert.ok(a < b && a >= PHASES.lights.start - 0.01 && b <= PHASES.lights.end + 0.001);
  for (const [a, b] of Object.values(STUDIO_STEPS)) assert.ok(a < b && a >= PHASES.studio.start && b <= PHASES.reveal.start + 0.02);
  for (let i = 1; i < CAMERA_KEYS.length; i++) assert.ok(CAMERA_KEYS[i].at > CAMERA_KEYS[i - 1].at);
});

test("matemática da animação é reversível (pura)", () => {
  assert.equal(range(0.5, 0, 1), 0.5);
  assert.equal(range(-1, 0, 1), 0);
  assert.equal(clamp(2), 1);
  for (const f of Object.values(ease)) {
    assert.ok(Math.abs(f(0)) < 1e-9 && Math.abs(f(1) - 1) < 1e-9);
  }
  const keys = [{ at: 0, v: [0] }, { at: 0.5, v: [10] }, { at: 1, v: [20] }];
  const out = [0];
  const a = sampleKeys(keys, 0.3, out)[0];
  sampleKeys(keys, 0.9, out);
  assert.equal(sampleKeys(keys, 0.3, out)[0], a, "mesmo p → mesmo estado (ida e volta)");
  assert.equal(sampleKeys(keys, 1, out)[0], 20);
});

test("montagem magnética: blocos ordenados, contíguos e mapeamento scroll↔cena reversível", async () => {
  const { ASSEMBLY, sceneToScroll, scrollToScene, LIGHTS: L, PHASES: P } = await import("@/animation/phases");
  const order = [ASSEMBLY.rest, ASSEMBLY.lift, ASSEMBLY.structure, ASSEMBLY.electronics, ASSEMBLY.lens, ASSEMBLY.body, ASSEMBLY.reveal];
  assert.equal(order[0][0], 0);
  for (let i = 1; i < order.length; i++) assert.ok(order[i][0] <= order[i - 1][1] + 1e-9 && order[i][0] >= order[i - 1][0], "blocos encadeados");
  assert.equal(ASSEMBLY.reveal[1], P.camera.end, "a revelação termina com a fase da câmara");
  assert.ok(L.cameraMove[0] >= ASSEMBLY.reveal[1], "a câmara só parte para o tripé depois de montada");
  let prev = -1;
  for (let i = 0; i <= 100; i++) {
    const t = i / 100;
    const p = scrollToScene(t);
    assert.ok(p >= prev, "monótono");
    prev = p;
    assert.ok(Math.abs(sceneToScroll(p) - t) < 1e-9, "inverso exacto");
  }
});

test("fase LUZ: 6 sub-fases contíguas, dentro da fase e depois da câmara", async () => {
  const { LIGHT_PHASES: LP, PHASES: P, ASSEMBLY, lightAt, scrollToScene } = await import("@/animation/phases");
  const seq = [LP.disassembled, LP.activation, LP.supports, LP.equipment, LP.power, LP.reveal];
  assert.equal(seq[0][0], P.lights.start);
  assert.equal(seq[seq.length - 1][1], P.lights.end);
  for (let i = 1; i < seq.length; i++) assert.ok(Math.abs(seq[i][0] - seq[i - 1][1]) < 1e-9);
  assert.ok(P.lights.start >= ASSEMBLY.reveal[1], "a luz começa depois de a câmara estar montada");
  assert.equal(lightAt(0), 0.4);
  assert.equal(lightAt(1), 0.55);
  // a câmara mantém o mesmo comprimento de scroll (≈ 370vh do banner de 1120vh)
  assert.ok(Math.abs(scrollToScene(0.3307) - 0.4) < 1e-9);
  assert.ok(Math.abs(0.3307 * 1120 - 370.4) < 0.5);
});

test("fase ESTÚDIO: 0,55→0,90 com marcos 0/25/50/75/100% e banner final até 1", async () => {
  const { PHASES: P, STUDIO_STEPS: S, studioAt, scrollToScene, sceneToScroll } = await import("@/animation/phases");
  assert.equal(P.studio.start, 0.55);
  assert.equal(P.studio.end, 0.9);
  assert.deepEqual([P.reveal.start, P.reveal.end], [0.9, 1]);
  assert.equal(studioAt(0), 0.55);
  assert.ok(Math.abs(studioAt(1) - 0.9) < 1e-12);
  for (const [a, b] of Object.values(S)) assert.ok(a >= P.studio.start - 1e-9 && b <= P.studio.end + 1e-9 && a < b);
  assert.ok(S.logo[1] <= S.finalLight[1], "o logotipo é a última peça e encaixa antes do fim da iluminação");
  // a fase LUZ termina na mesma posição de scroll em vh (≈ 646vh) que na versão aprovada
  assert.ok(Math.abs(sceneToScroll(0.55) * 1120 - 646.1) < 0.6);
  assert.ok(Math.abs(scrollToScene(sceneToScroll(0.725)) - 0.725) < 1e-9);
});

test("tabela de preços: gravação bruta e pacotes", () => {
  assert.deepEqual(rawRecording.map((r) => [r.label, r.price]), [
    ["1 hora de gravação", 40000],
    ["2 horas de gravação", 80000],
    ["3 horas de gravação", 120000],
    ["Hora adicional", 40000],
  ]);
  assert.deepEqual(editPackages.map((p) => [p.id, p.price, p.videos]), [
    ["essencial", 100000, 3],
    ["profissional", 200000, 6],
    ["premium", 300000, 9],
    ["empresarial", 400000, 12],
  ]);
  assert.equal(editPackages.filter((p) => p.featured).map((p) => p.id).join(), "profissional");
  assert.ok(RAW_DISCLAIMER.startsWith("Os valores apresentados incluem apenas a gravação bruta no estúdio."));
});

const formatKzList = (a: number[]) => a.map(formatKz);

test("fotografia: 10/20/30 fotografias a 2.500 Kz, edição incluída", () => {
  assert.equal(PHOTO_UNIT_PRICE, 2500);
  assert.deepEqual(photoPackages.map((p) => [p.id, p.photos, p.price]), [
    ["minimo", 10, 25000],
    ["medio", 20, 50000],
    ["maximo", 30, 75000],
  ]);
  assert.deepEqual(formatKzList(photoPackages.map((p) => p.price)), ["25.000 Kz", "50.000 Kz", "75.000 Kz"]);
  for (const o of offersByService.fotografia) assert.ok(o.includes.some((i) => /edição/i.test(i)), "edição incluída");
});

test("ofertas por serviço: estúdio e podcast partilham os preços; pacote não multiplica horas", () => {
  assert.deepEqual(offersByService.estudio.map((o) => [o.id, o.price]), offersByService.podcast.map((o) => [o.id, o.price]));
  assert.equal(findOffer("estudio", "bruta-2h")?.price, 80000);
  assert.equal(findOffer("podcast", "premium")?.price, 300000);
  assert.equal(findOffer("fotografia", "premium"), undefined);
  assert.equal(findOffer("fotografia", "medio")?.price, 50000);
});

test("mensagem de reserva por WhatsApp: pedido, nunca confirmação", () => {
  const d = { ...emptyReservation("medio"), name: "Ana Silva", phone: "923456789", date: "2099-06-15", time: "10:30", notes: "Retratos" };
  const m = reservationMessage("fotografia", d);
  for (const s of ["Pedido de reserva", "Sessão fotográfica", "Pacote Médio", "50.000 Kz", "20 fotografias editadas", "Ana Silva", "923456789", "15/06/2099", "10:30", "Retratos", "aguardo a confirmação"]) assert.ok(m.includes(s), s);
  assert.ok(!/reserva confirmada/i.test(m));
  const v = reservationMessage("estudio", { ...d, offerId: "profissional" });
  assert.ok(v.includes("Pacote Profissional") && v.includes("200.000 Kz") && v.includes("6 vídeos editados"));
});

test("níveis de qualidade: ordem, descida e nunca abaixo de 'low'", async () => {
  const { tierAtLeast, lowerTier } = await import("@/lib/quality");
  assert.ok(tierAtLeast("ultra", "high") && tierAtLeast("high", "high") && !tierAtLeast("medium", "high"));
  assert.equal(lowerTier("ultra"), "high");
  assert.equal(lowerTier("high"), "medium");
  assert.equal(lowerTier("medium"), "low");
  assert.equal(lowerTier("low"), "low");
});

test("sonda inicial do hero: o script inline contém as regras de decisão", async () => {
  const { HERO_PROBE_SCRIPT, SOFTWARE_GPU_RE } = await import("@/lib/heroProbe");
  assert.ok(SOFTWARE_GPU_RE.test("Google SwiftShader") && !SOFTWARE_GPU_RE.test("NVIDIA GeForce RTX 3060"));
  for (const s of ["prefers-reduced-motion", "saveData", "data-hero", "__heroProbe", "WEBGL_lose_context", "quality=(ultra|high|medium|low)"]) assert.ok(HERO_PROBE_SCRIPT.includes(s), s);
  // é código válido (executa sem lançar num ambiente sem DOM → apanha o erro internamente)
  assert.doesNotThrow(() => new Function(HERO_PROBE_SCRIPT)());
});

test("ranhuras GLB: registo vazio por defeito (nada externo é carregado)", async () => {
  const src = (await import("node:fs")).readFileSync("src/scene/models/slots.tsx", "utf8");
  assert.ok(/export const GLB_MODELS[^=]*=\s*\{\s*\};/.test(src), "GLB_MODELS deve estar vazio até haver um modelo validado");
});

test("movimento suave: ritmo contínuo entre fases e câmara sem arranques bruscos", async () => {
  const { scrollToScene, sceneToScroll, HERO_DURATION_S } = await import("@/animation/phases");
  // o mapa tempo → cena é monótono e o seu ritmo (derivada) varia de forma contínua
  let prev = 0;
  let prevRate = -1;
  let maxJump = 0;
  const N = 4000;
  for (let i = 0; i <= N; i++) {
    const p = scrollToScene(i / N);
    assert.ok(p >= prev - 1e-12, "monótono");
    if (i > 0) {
      const rate = (p - prev) * N;
      if (prevRate >= 0) maxJump = Math.max(maxJump, Math.abs(rate - prevRate));
      prevRate = rate;
    }
    prev = p;
  }
  assert.ok(maxJump < 0.01, `ritmo contínuo (salto máx ${maxJump.toFixed(4)})`);
  assert.ok(Math.abs(sceneToScroll(scrollToScene(0.5)) - 0.5) < 1e-9);

  // câmara: velocidade (posição + alvo) com aceleração limitada; para suavemente no fim
  const out = [0, 0, 0, 0, 0, 0, 0];
  let last: number[] | null = null;
  let lastSpeed = 0;
  let maxAcc = 0;
  let endSpeed = 0;
  const M = 3400;
  const dt = HERO_DURATION_S / M;
  for (let i = 0; i <= M; i++) {
    sampleKeys(CAMERA_KEYS, scrollToScene(i / M), out);
    if (last) {
      const s = (Math.hypot(out[0] - last[0], out[1] - last[1], out[2] - last[2]) + Math.hypot(out[3] - last[3], out[4] - last[4], out[5] - last[5])) / dt;
      maxAcc = Math.max(maxAcc, Math.abs(s - lastSpeed) / dt);
      lastSpeed = s;
      if (i === M) endSpeed = s;
    }
    last = out.slice();
  }
  assert.ok(maxAcc < 700, `aceleração máx da câmara ${maxAcc.toFixed(0)} (antes ≈ 1700)`);
  assert.ok(endSpeed < 0.05, "a câmara pára suavemente no estado final");
});
