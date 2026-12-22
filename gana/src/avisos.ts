// Notificaciones locales: las programa el propio móvil (sin servidor). Se reprograman cada vez que cambia el estado.
import { LocalNotifications } from "@capacitor/local-notifications";
import { esNativo } from "./nativo";
import { planAvisos, type Estado } from "./logica";

const CLAVE = "gana-avisos"; // "si" | "no" | (sin decidir)
const IDS = [1, 2, 3, 4];

export const avisosElegidos = (): boolean => { try { return localStorage.getItem(CLAVE) !== null; } catch { return false; } };
export const avisosActivos = (): boolean => { try { return localStorage.getItem(CLAVE) === "si"; } catch { return false; } };
/** En la demo web se enseña la pregunta y el interruptor (no programa nada: no hay móvil). */
export const avisosPosibles = (): boolean => esNativo() || import.meta.env.VITE_DEMO === "1";

/** Pide permiso (Android 13+ lo muestra el sistema). Devuelve si quedan activos. */
export async function activarAvisos(si: boolean): Promise<boolean> {
  let ok = si;
  if (si && esNativo()) {
    try {
      let p = await LocalNotifications.checkPermissions();
      if (p.display !== "granted") p = await LocalNotifications.requestPermissions();
      ok = p.display === "granted";
    } catch { ok = false; }
  }
  try { localStorage.setItem(CLAVE, ok ? "si" : "no"); } catch { /* sin almacenamiento */ }
  if (!ok) await cancelar();
  return ok;
}

async function cancelar(): Promise<void> {
  if (!esNativo()) return;
  try { await LocalNotifications.cancel({ notifications: IDS.map((id) => ({ id })) }); } catch { /* nada que cancelar */ }
}

/** Borra los avisos pendientes y programa los que tocan con este estado. */
export async function programarAvisos(e: Estado, evento?: { nombre: string; desde: string } | null): Promise<void> {
  if (!esNativo() || !avisosActivos()) return;
  await cancelar();
  const plan = planAvisos(e, new Date(), evento);
  try {
    await LocalNotifications.schedule({ notifications: plan.map((a) => ({
      id: a.id, title: a.titulo, body: a.cuerpo, schedule: { at: a.en, allowWhileIdle: true }, iconColor: "#e8b33a",
    })) });
  } catch { /* sin permiso o el sistema no deja: no pasa nada */ }
}
