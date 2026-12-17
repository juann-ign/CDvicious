"use client";

import { useSearchParams } from "next/navigation";
import { chapterIndex, SIGNED_IN_TAB_KEY } from "@/lib/entryNavigation";
import styles from "./Welcome.module.css";

const messages: Record<string, string> = {
  access_denied: "Cancelaste la conexión con Spotify. Podés volver a intentarlo.",
  invalid_state: "La solicitud de acceso venció. Volvé a conectar Spotify.",
  token_exchange_failed: "Spotify no pudo completar la conexión. Revisá que tu cuenta esté autorizada para esta app.",
  session_failed: "No se pudo guardar la sesión. Volvé a conectar Spotify.",
};

export function Welcome({ checking, sessionError }: { checking: boolean; sessionError?: boolean }) {
  const params = useSearchParams();
  const target = chapterIndex(params.get("chapter"));
  const login = target === null ? "/api/auth/login" : `/api/auth/login?returnTo=${encodeURIComponent(`/?chapter=${target}`)}`;
  const demo = process.env.NEXT_PUBLIC_DEMO_URL ?? (process.env.NODE_ENV !== "production" ? "http://127.0.0.1:3030" : "");
  const error = params.get("auth_error");
  const wasSignedIn = typeof window !== "undefined" && (() => {
    try { return sessionStorage.getItem(SIGNED_IN_TAB_KEY) === "1"; } catch { return false; }
  })();
  const status = sessionError ? "No se pudo comprobar la conexión. Recargá la página." :
    error ? messages[error] ?? "No se pudo conectar Spotify. Podés volver a intentarlo." :
      wasSignedIn ? "Volvé a conectar Spotify para recuperar tu sesión." : undefined;
  return <main className={styles.scene}>
    <div className={styles.hardware} aria-hidden="true"><i /><span>CDVICIOUS</span><b>▶</b></div>
    <section className={styles.content}>
      <h1>CDvicious</h1>
      <p>Explorá tu colección, abrí una caja y escuchá el álbum con su booklet.</p>
      {checking ? <p role="status">Comprobando sesión…</p> : <>
        {status && <p role="status">{status}</p>}
        <div className={styles.actions}>
          <a href={login}>Conectar Spotify</a>
          {demo && <a href={demo}>Probar demo</a>}
        </div>
      </>}
    </section>
  </main>;
}
