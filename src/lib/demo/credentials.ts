/**
 * Validação das credenciais do demo — APENAS servidor.
 * DEMO_PASSWORD_HASH formato: scrypt:<sal base64url>:<hash base64url>
 * (gerar com `node scripts/demo-password-hash.mjs`). DEMO_PASSWORD (texto)
 * só é aceite FORA de produção e se não houver hash (QA-05).
 */
import { createHash, scrypt, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";

const scryptAsync = promisify(scrypt) as (
  password: string,
  salt: Buffer,
  keylen: number
) => Promise<Buffer>;

const SCRYPT_KEYLEN = 64;

function sameString(a: string, b: string): boolean {
  const ha = createHash("sha256").update(a).digest();
  const hb = createHash("sha256").update(b).digest();
  return timingSafeEqual(ha, hb);
}

export function plainPasswordAllowed(): boolean {
  return process.env.NODE_ENV !== "production";
}

async function checkPassword(password: string): Promise<boolean> {
  const hash = process.env.DEMO_PASSWORD_HASH;
  if (hash) {
    const [algo, saltB64, keyB64] = hash.split(":");
    if (algo !== "scrypt" || !saltB64 || !keyB64) return false;
    const expected = Buffer.from(keyB64, "base64url");
    if (expected.length !== SCRYPT_KEYLEN) return false;
    // Assíncrono: não bloqueia o event loop (QA-03).
    const derived = await scryptAsync(password, Buffer.from(saltB64, "base64url"), SCRYPT_KEYLEN);
    return timingSafeEqual(derived, expected);
  }
  const plain = process.env.DEMO_PASSWORD;
  if (plain && plainPasswordAllowed()) return sameString(password, plain);
  return false;
}

export async function checkDemoCredentials(user: string, password: string): Promise<boolean> {
  const expectedUser = process.env.DEMO_USER;
  if (!expectedUser) return false;
  // Avaliar ambos sempre (sem atalho) para não revelar qual falhou.
  const userOk = sameString(user, expectedUser);
  const passOk = await checkPassword(password);
  return userOk && passOk;
}

/* -------------------------------------------------------------------------
 * Limite de tentativas (QA-02) — atraso progressivo, sem bloqueio total.
 *
 * Cada "balde" conta tentativas (reservadas antes de verificar, para que
 * pedidos em paralelo também contem) numa janela de 15 min; um login com
 * sucesso devolve a sua tentativa. Acima do limiar, cada nova
 * tentativa tem de esperar pela sua vez: o intervalo entre tentativas cresce
 * 1 s, 2 s, 4 s… até 30 s. Os lugares são reservados (não há paralelismo que
 * contorne o atraso); se a espera necessária passar de 30 s, a tentativa é
 * recusada de imediato, sem verificar a palavra-passe (sem gastar CPU).
 *
 * Baldes:
 *  - global  (limiar 20): apanha ataques distribuídos/XFF forjado;
 *  - utilizador (limiar 5): por hash do utilizador submetido;
 *  - IP (limiar 5): SÓ quando o IP é de confiança (DEMO_TRUSTED_PROXIES ≥ 1).
 * ------------------------------------------------------------------------- */

const WINDOW_MS = 15 * 60 * 1000;
const BASE_MS = 1000;
const MAX_INTERVAL_MS = 30 * 1000;
const MAX_WAIT_MS = 30 * 1000;

export const LIMITS = { global: 20, user: 5, ip: 5 } as const;

type Bucket = { fails: number[]; nextSlot: number };
const STATE_KEY = Symbol.for("siept.demo.loginBuckets");
const gs = globalThis as unknown as Record<symbol, Map<string, Bucket> | undefined>;
const buckets: Map<string, Bucket> = (gs[STATE_KEY] ??= new Map<string, Bucket>());

export type LimitKey = { key: string; threshold: number };

function bucket(key: string, now: number): Bucket {
  let b = buckets.get(key);
  if (!b) {
    b = { fails: [], nextSlot: 0 };
    buckets.set(key, b);
  }
  while (b.fails.length && now - b.fails[0] > WINDOW_MS) b.fails.shift();
  return b;
}

function intervalFor(fails: number, threshold: number): number {
  if (fails < threshold) return 0;
  return Math.min(BASE_MS * 2 ** (fails - threshold), MAX_INTERVAL_MS);
}

function sweep(now: number) {
  if (buckets.size < 2000) return;
  for (const [k, b] of buckets) {
    if (k === "global") continue;
    if ((!b.fails.length || now - b.fails[b.fails.length - 1] > WINDOW_MS) && b.nextSlot < now) {
      buckets.delete(k);
    }
  }
}

/**
 * Reserva a vez desta tentativa em todos os baldes aplicáveis.
 * Devolve quanto esperar antes de verificar, ou `retryAfterS` se recusada.
 */
export function reserveAttempt(
  keys: LimitKey[],
  now = Date.now()
): { waitMs: number } | { retryAfterS: number } {
  sweep(now);
  const plan = keys.map(({ key, threshold }) => {
    const b = bucket(key, now);
    const start = Math.max(now, b.nextSlot);
    return { b, start, interval: intervalFor(b.fails.length, threshold) };
  });
  const waitMs = Math.max(0, ...plan.map((p) => p.start - now));
  if (waitMs > MAX_WAIT_MS) return { retryAfterS: Math.ceil(waitMs / 1000) };
  const slot = now + waitMs;
  for (const p of plan) {
    p.b.fails.push(now); // conta já, antes de verificar
    if (p.interval > 0) p.b.nextSlot = Math.max(p.b.nextSlot, slot + p.interval);
  }
  return { waitMs };
}

/** Falha: a tentativa já foi contada na reserva. */
export function registerFailure(_keys: LimitKey[]): void {}

/** Sucesso: limpa utilizador/IP e devolve a tentativa ao balde global. */
export function registerSuccess(keys: LimitKey[]): void {
  for (const { key } of keys) {
    if (key === "global") buckets.get(key)?.fails.pop();
    else buckets.delete(key);
  }
}

export function userKey(user: string): string {
  return "user:" + createHash("sha256").update(user.trim().toLowerCase()).digest("base64url").slice(0, 22);
}

/**
 * IP do cliente só quando há proxies de confiança configurados.
 * DEMO_TRUSTED_PROXIES = número de proxies à frente da app que ACRESCENTAM o
 * IP ao X-Forwarded-For (ex.: 1 para Apache/LiteSpeed → Passenger). O IP de
 * confiança é a N-ésima entrada a contar da direita; as anteriores podem ser
 * forjadas pelo cliente. Sem configuração (0), não se usa IP nenhum: o Next
 * (App Router) não expõe o IP do socket a Server Actions.
 */
export function trustedClientIp(xff: string | null): string | null {
  const n = Number.parseInt(process.env.DEMO_TRUSTED_PROXIES ?? "0", 10);
  if (!Number.isFinite(n) || n < 1) return null;
  const list = (xff ?? "").split(",").map((s) => s.trim()).filter(Boolean);
  if (list.length < n) return null;
  const ip = list[list.length - n];
  return /^[0-9a-fA-F:.]{2,45}$/.test(ip) ? ip : null;
}
