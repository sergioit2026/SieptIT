"use server";

import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import {
  LIMITS,
  checkDemoCredentials,
  registerFailure,
  registerSuccess,
  reserveAttempt,
  trustedClientIp,
  userKey,
  type LimitKey,
} from "@/lib/demo/credentials";
import {
  DEMO_COOKIE,
  DEMO_LOGIN_PATH,
  DEMO_SESSION_SECONDS,
  createDemoToken,
  demoConfigured,
  demoCookieOptions,
  readDemoSession,
  revokeDemoToken,
} from "@/lib/demo/session";

export type LoginState = { error: string | null };

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

function busyMessage(seconds: number): string {
  return `Muitas tentativas recentes. Aguarde cerca de ${seconds} s e tente novamente.`;
}

export async function demoLogin(_prev: LoginState, formData: FormData): Promise<LoginState> {
  if (!demoConfigured()) {
    return { error: "A demonstração não está configurada neste servidor." };
  }
  const user = String(formData.get("utilizador") ?? "").slice(0, 128);
  const password = String(formData.get("palavra_passe") ?? "").slice(0, 256);

  const ip = trustedClientIp((await headers()).get("x-forwarded-for"));
  const keys: LimitKey[] = [
    { key: "global", threshold: LIMITS.global },
    { key: userKey(user), threshold: LIMITS.user },
    ...(ip ? [{ key: `ip:${ip}`, threshold: LIMITS.ip }] : []),
  ];

  const slot = reserveAttempt(keys);
  if ("retryAfterS" in slot) return { error: busyMessage(slot.retryAfterS) };
  if (slot.waitMs > 0) await wait(slot.waitMs);

  if (!user || !password || !(await checkDemoCredentials(user, password))) {
    registerFailure(keys);
    await wait(300);
    return { error: "Utilizador ou palavra-passe incorrectos." };
  }

  registerSuccess(keys);
  const session = createDemoToken();
  if (!session) return { error: "A demonstração não está configurada neste servidor." };
  const jar = await cookies();
  jar.set(DEMO_COOKIE, session.token, demoCookieOptions(DEMO_SESSION_SECONDS));
  // `entrada=1` faz correr o pré-loader uma única vez por login.
  redirect("/demonstracao?entrada=1");
}

export async function demoLogout(reason?: "fim" | "expirou"): Promise<void> {
  const jar = await cookies();
  // Sem sessão válida (ausente, forjada, expirada ou terminada) a acção não faz
  // nada além de apagar o cookie e mandar para o login.
  const session = await readDemoSession();
  if (session) revokeDemoToken(jar.get(DEMO_COOKIE)?.value);
  jar.set(DEMO_COOKIE, "", demoCookieOptions(0));
  if (!session) redirect(DEMO_LOGIN_PATH);
  redirect(`${DEMO_LOGIN_PATH}?${reason === "expirou" ? "expirou" : "fim"}=1`);
}
