// Datos de la app Gana: Supabase de verdad o la demo (VITE_DEMO=1), con la misma interfaz.

import { createClient } from "@supabase/supabase-js";
import type { Estado, Metodo, Movimiento } from "./logica";

export interface Juego { project_id: string; titulo: string; autor: string | null; imagen: string | null; web: string | null }

export interface Api {
  demo: boolean;
  /** Id del usuario con sesión, o null. */
  usuario(): Promise<string | null>;
  pedirCodigo(email: string): Promise<void>;
  entrar(email: string, codigo: string): Promise<void>;
  salir(): Promise<void>;
  estado(): Promise<Estado>;
  diario(): Promise<{ racha: number; monedas: number }>;
  dispositivo(huella: string): Promise<{ ok: boolean; motivo?: string }>;
  usarCodigo(codigo: string): Promise<void>;
  pedirRetiro(monedas: number, metodo: Metodo, destino: string, marca?: string): Promise<{ id: number; cent: number }>;
  muro(proveedor: string): Promise<string | null>;
  juegos(): Promise<Juego[]>;
  /** Solo demo: simula lo que harían el proveedor de ofertas o AdMob desde el servidor. */
  simular?(tipo: "anuncio" | "oferta" | "encuesta", monedas: number, titulo: string): Promise<void>;
}

const WEB = (import.meta.env.VITE_WEB as string | undefined)?.replace(/\/$/, "") ?? null;

function real(url: string, anon: string): Api {
  const sb = createClient(url, anon, { auth: { persistSession: true, autoRefreshToken: true } });
  const rpc = async <T>(f: string, args: Record<string, unknown> = {}): Promise<T> => {
    const { data, error } = await sb.rpc(f, args);
    if (error) throw new Error(error.message);
    return data as T;
  };
  return {
    demo: false,
    async usuario() { return (await sb.auth.getSession()).data.session?.user.id ?? null; },
    async pedirCodigo(email) {
      const { error } = await sb.auth.signInWithOtp({ email, options: { shouldCreateUser: true } });
      if (error) throw new Error(error.message);
    },
    async entrar(email, codigo) {
      const { error } = await sb.auth.verifyOtp({ email, token: codigo, type: "email" });
      if (error) throw new Error(error.message);
    },
    async salir() { await sb.auth.signOut(); },
    estado: () => rpc<Estado>("gana_estado"),
    diario: () => rpc("gana_diario"),
    dispositivo: (huella) => rpc("gana_dispositivo", { p_huella: huella }),
    async usarCodigo(codigo) { await rpc("gana_usar_codigo", { p_codigo: codigo }); },
    pedirRetiro: (m, metodo, destino, marca) => rpc("gana_pedir_retiro", { p_monedas: m, p_metodo: metodo, p_destino: destino, p_marca: marca ?? null }),
    muro: (p) => rpc<string | null>("gana_muro", { p_proveedor: p }),
    async juegos() {
      const filas = await rpc<{ project_id: string; formato: string; titulo: string; autor: string | null; imagen: string | null }[]>(
        "galeria_lista", { p_formato: "juego", p_orden: "populares", p_limite: 40, p_desde: 0 });
      return filas.map((j) => ({ ...j, web: WEB ? `${WEB}/jugar.html?j=${j.project_id}` : null }));
    },
  };
}

// ------------------------------------------------------------------ demo (todo en este navegador)

interface DatosDemo { disponible: number; retenido: number; ganado: number; racha: number; ultimo: string | null; movs: Movimiento[];
  retiros: Estado["retiros"]; anunciosHoy: number; invitado: boolean; sesion: boolean }

function demo(): Api {
  const K = "gana-demo-v1";
  const hoy = () => new Date().toISOString().slice(0, 10);
  const leer = (): DatosDemo => {
    try { const v = JSON.parse(localStorage.getItem(K) ?? "null"); if (v) return v; } catch { /* nada */ }
    return { disponible: 3420, retenido: 1200, ganado: 4620, racha: 2, ultimo: null, anunciosHoy: 4, invitado: false, sesion: false, retiros: [],
      movs: [
        { monedas: 1200, tipo: "oferta", estado: "retenido", libera_en: new Date(Date.now() + 2 * 86400e3).toISOString(), titulo: "Llega al nivel 15 en Reino de Dragones", created_at: new Date(Date.now() - 3600e3).toISOString() },
        { monedas: 650, tipo: "encuesta", estado: "hecho", libera_en: null, titulo: "Encuesta sobre videojuegos (8 min)", created_at: new Date(Date.now() - 5 * 3600e3).toISOString() },
        { monedas: 32, tipo: "anuncio", estado: "hecho", libera_en: null, titulo: "4 anuncios vistos", created_at: new Date(Date.now() - 7 * 3600e3).toISOString() },
        { monedas: 2700, tipo: "oferta", estado: "hecho", libera_en: null, titulo: "Instala y juega 3 días a Granja Feliz", created_at: new Date(Date.now() - 2 * 86400e3).toISOString() },
        { monedas: 20, tipo: "diario", estado: "hecho", libera_en: null, titulo: "Racha de 2 días", created_at: new Date(Date.now() - 86400e3).toISOString() },
      ] };
  };
  const guardar = (d: DatosDemo) => { try { localStorage.setItem(K, JSON.stringify(d)); } catch { /* nada */ } };
  const apuntar = (d: DatosDemo, monedas: number, tipo: string, titulo: string) => {
    d.disponible += monedas; d.ganado += Math.max(0, monedas);
    d.movs.unshift({ monedas, tipo, estado: "hecho", libera_en: null, titulo, created_at: new Date().toISOString() });
  };
  const espera = () => new Promise((r) => setTimeout(r, 250));
  return {
    demo: true,
    async usuario() { return leer().sesion ? "demo-0000" : null; },
    async pedirCodigo() { await espera(); },
    async entrar(_e, codigo) { await espera(); if (codigo !== "123456") throw new Error("Código incorrecto (en la demo es 123456)."); const d = leer(); d.sesion = true; guardar(d); },
    async salir() { const d = leer(); d.sesion = false; guardar(d); },
    async estado() {
      const d = leer();
      const ayer = new Date(Date.now() - 86400e3).toISOString().slice(0, 10);
      const sigue = d.ultimo === ayer || d.ultimo === hoy();
      return { disponible: d.disponible, retenido: d.retenido, ganado: d.ganado, racha: sigue ? d.racha : (d.ultimo ? 0 : d.racha),
        diario_hecho: d.ultimo === hoy(), diario_hoy: Math.min(10 * ((d.ultimo === ayer || !d.ultimo ? d.racha : 0) + 1), 50),
        codigo: "CHISPA7", invitado: d.invitado, invitados: 3, anuncios_hoy: d.anunciosHoy, anuncios_dia: 30, anuncio_monedas: 8,
        monedas_por_euro: 1000, retiro_minimo: 5000, retiros_activos: true, bloqueado: false,
        proveedores: [{ id: "ayet", nombre: "Ofertas de juegos", tipo: "ofertas" }, { id: "torox", nombre: "Ofertas variadas", tipo: "ofertas" },
          { id: "bitlabs", nombre: "Encuestas", tipo: "encuestas" }],
        movimientos: d.movs.slice(0, 30), retiros: d.retiros };
    },
    async diario() {
      await espera();
      const d = leer();
      if (d.ultimo === hoy()) throw new Error("already_claimed");
      const ayer = new Date(Date.now() - 86400e3).toISOString().slice(0, 10);
      d.racha = d.ultimo === ayer || !d.ultimo ? d.racha + 1 : 1;
      d.ultimo = hoy();
      const m = Math.min(10 * d.racha, 50);
      apuntar(d, m, "diario", `Racha de ${d.racha} días`);
      guardar(d);
      return { racha: d.racha, monedas: m };
    },
    async dispositivo() { return { ok: true }; },
    async usarCodigo(c) { await espera(); if (c.trim().toUpperCase() === "CHISPA7") throw new Error("own_code"); const d = leer(); if (d.invitado) throw new Error("already_invited"); d.invitado = true; guardar(d); },
    async pedirRetiro(m, metodo, destino, marca) {
      await espera();
      const d = leer();
      if (m < 5000) throw new Error("below_minimum");
      if (m > d.disponible) throw new Error("insufficient");
      if (d.retiros.some((r) => r.estado === "pendiente")) throw new Error("pending_exists");
      d.disponible -= m;
      const id = d.retiros.length + 1;
      d.retiros.unshift({ id, monedas: m, cent: m / 10, metodo, marca: marca ?? null, estado: "pendiente", nota: null, created_at: new Date().toISOString() });
      d.movs.unshift({ monedas: -m, tipo: "retiro", estado: "hecho", libera_en: null, titulo: `Retiro de ${(m / 1000).toFixed(2).replace(".", ",")} € por ${metodo}`, created_at: new Date().toISOString() });
      void destino;
      guardar(d);
      return { id, cent: m / 10 };
    },
    async muro() { return null; },
    async juegos() {
      const t = ["Bajo la Luna Roja", "Gata Ramen", "Manguera Loca", "Reino de Dragones", "Caramelo Defensa", "Torre Orca", "Granja Roja", "Caballerito de Nubes"];
      return t.map((titulo, i) => ({ project_id: `demo-${i}`, titulo, autor: ["Ana", "Leo", "Daniel", "Sara"][i % 4], imagen: null, web: null }));
    },
    async simular(tipo, monedas, titulo) {
      const d = leer();
      apuntar(d, monedas, tipo, titulo);
      if (tipo === "anuncio") d.anunciosHoy++;
      guardar(d);
    },
  };
}

export function crearApi(): Api {
  if (import.meta.env.VITE_DEMO === "1") return demo();
  const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
  const anon = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;
  if (!url || !anon) return demo();
  return real(url, anon);
}
