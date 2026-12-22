// Datos de la app Gana: Supabase de verdad o la demo (VITE_DEMO=1), con la misma interfaz.

import { createClient } from "@supabase/supabase-js";
import type { Estado, Metodo, Movimiento } from "./logica";
import { JUEGOS } from "./juegos/indice";

export interface Juego { project_id: string; titulo: string; autor: string | null; imagen: string | null; web: string | null; original?: boolean;
  descripcion?: string; color?: string }
export interface Nivel { nivel: "bronce" | "plata" | "oro" | "diamante"; bonus: number; siguiente: string | null; falta: number }
export interface Extra { nivel: Nivel; minutos_hoy: number; minutos_dia: number; monedas_minuto: number }
export interface Propia { id: string; titulo: string; descripcion: string; monedas: number; imagen: string | null; url: string | null;
  verificacion: "auto_orquestador" | "codigo" | "manual"; estado: "pendiente" | "aprobada" | "rechazada" | null }
export interface Referidos { invitados: number; activos: number; activo_desde: number; pct: number; dias: number; tramos: { nivel: number; invitados: number; premio: number; pct: number; cobrado: boolean }[] }
export interface Ranking { hasta: string; top: { puesto: number; niveles: number; quien: string; yo: boolean }[]; yo: { puesto: number; niveles: number } | null; jugadores: number }
export interface Album { niveles: Record<string, number>; cobrados: number[]; cromo: number; tramo: number; premio: number }
export interface Bienvenida { cofre: boolean; nivel: boolean; minutos: number; minutos_pide: number; premio: number; cobrada: boolean }
export interface Mision { id: string; periodo: "dia" | "semana"; titulo: string; objetivo: number; premio: number; progreso: number; reclamada: boolean }
export interface Latido { contado: boolean; segundos: number; monedas: number; minutos_hoy: number; minutos_dia: number; multiplicador?: number; racha?: number; doble_hasta?: string | null; hoy?: number }
/** Racha, x2 y lo ganado hoy (lo que enseña el jugador). */
export interface OfertaEnCurso { proveedor: string; titulo: string; pasos: number; monedas: number; retenidas: number; libera_en: string | null; anulados: number; ultimo: string;
  detalle: { titulo: string; monedas: number; estado: string; cuando: string }[] }
export interface Evento { id: string; nombre: string; texto: string; desde: string; hasta: string; pct_minutos: number; pct_niveles: number; en_marcha: boolean }
export interface InfoJugar { racha: number; multiplicador: number; doble_hasta: string | null; hoy: number; logros_hoy: number; logros_dia: number; evento?: Evento | null }
/** Evento de temporada de la demo (las mismas fechas que el servidor). */
export function eventoDemo(ahora = Date.now()): Evento | null {
  const desde = "2026-12-24T00:00:00+01:00", hasta = "2027-01-01T00:00:00+01:00";
  if (ahora >= Date.parse(hasta) || Date.parse(desde) - ahora > 7 * 86400000) return null;
  return { id: "navidad-2026", nombre: "Navidad", texto: "Premios de nivel x2 y +50 % por minuto jugado", desde, hasta, pct_minutos: 50, pct_niveles: 100, en_marcha: ahora >= Date.parse(desde) };
}
/** Extra del evento en marcha (en %), o 0. */
export function extraEvento(ev: Evento | null | undefined, que: "minutos" | "niveles"): number {
  if (!ev || Date.now() < Date.parse(ev.desde) || Date.now() >= Date.parse(ev.hasta)) return 0;
  return que === "minutos" ? ev.pct_minutos : ev.pct_niveles;
}

export interface Api {
  demo: boolean;
  /** Id del usuario con sesión, o null. */
  usuario(): Promise<string | null>;
  pedirCodigo(email: string): Promise<void>;
  entrar(email: string, codigo: string): Promise<void>;
  salir(): Promise<void>;
  /** Borra la cuenta para siempre (con un cobro en curso no deja). */
  borrarCuenta(): Promise<void>;
  estado(): Promise<Estado>;
  diario(): Promise<{ racha: number; monedas: number }>;
  dispositivo(huella: string): Promise<{ ok: boolean; motivo?: string }>;
  senales(p: { emulador: boolean; automatizado: boolean; modelo: string; so: string; zona: string }): Promise<void>;
  usarCodigo(codigo: string): Promise<void>;
  pedirRetiro(monedas: number, metodo: Metodo, destino: string, marca?: string): Promise<{ id: number; cent: number }>;
  muro(proveedor: string): Promise<string | null>;
  juegos(): Promise<Juego[]>;
  extra(): Promise<Extra>;
  jugarEmpezar(juego: string): Promise<{ sesion: number; anuncio_cada: number; minutos_hoy: number; minutos_dia: number }>;
  jugarLatido(sesion: number, toques: number): Promise<Latido>;
  /** Premio fijo por superar un nivel en un juego propio (el servidor comprueba que has jugado ese tiempo). */
  logro(juego: string, nivel: number): Promise<{ monedas: number; motivo: string }>;
  jugarInfo(): Promise<InfoJugar>;
  evento(): Promise<Evento | null>;
  propias(): Promise<Propia[]>;
  /** Ofertas en curso agrupadas por juego (cada paso pagado es un aviso aparte). */
  misOfertas(): Promise<OfertaEnCurso[]>;
  confianza(): Promise<{ confianza: boolean; retiros_pagados: number; necesarios: number }>;
  minimos(): Promise<Record<"tarjeta" | "paypal" | "banco", number>>;
  cobrosRecientes(): Promise<{ quien: string; cent: number; metodo: string; marca: string | null; cuando: string }[]>;
  reclamar(proveedor: string, oferta: string, paso: string, nota: string): Promise<{ id: number }>;
  misReclamaciones(): Promise<{ id: number; proveedor: string; oferta: string; paso: string | null; estado: string; cuando: string }[]>;
  propiaReclamar(id: string, dato?: string): Promise<{ estado: string; monedas: number }>;
  misiones(): Promise<Mision[]>;
  misionReclamar(id: string): Promise<{ monedas: number }>;
  /** Primeros pasos: estado de los tres pasos y bono de bienvenida (una sola vez). */
  bienvenida(): Promise<Bienvenida>;
  bienvenidaReclamar(): Promise<{ monedas: number }>;
  /** Álbum de cromos: nivel máximo por juego propio y premios de tramo ya cobrados. */
  album(): Promise<Album>;
  albumReclamar(tramo: number): Promise<{ monedas: number }>;
  /** Ranking de la semana por niveles superados. Solo de honor (no da monedas). */
  ranking(): Promise<Ranking>;
  /** Invitar por niveles: activos, % actual y premios por tramo. */
  referidos(): Promise<Referidos>;
  referidoTramo(nivel: number): Promise<{ monedas: number }>;
  /** Solo demo: simula lo que harían el proveedor de ofertas o AdMob desde el servidor. */
  simular?(tipo: "anuncio" | "oferta" | "encuesta", monedas: number, titulo: string): Promise<void>;
  /** Solo demo: lo que haría AdMob al terminar un anuncio de «Monedas x2». */
  simularDoble?(): Promise<void>;
}

const WEB = (import.meta.env.VITE_WEB as string | undefined)?.replace(/\/$/, "") ?? null;
/** Juegos propios de PlayPaga (van dentro de la app). */
export const ORIGINALES: Juego[] = [
  ...JUEGOS.map((j) => ({ project_id: j.id, titulo: j.titulo, autor: "PlayPaga", imagen: j.imagen, web: null, original: true, descripcion: j.descripcion, color: j.color })),
];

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
    async borrarCuenta() {
      const { data, error } = await sb.functions.invoke("delete-account", { body: { confirmar: "BORRAR" } });
      if (error) {
        let msg = "No se pudo borrar la cuenta. Inténtalo más tarde.";
        try { const j = await (error as { context?: Response }).context?.json(); if (j?.message) msg = j.message; } catch { /* mensaje genérico */ }
        throw new Error(msg);
      }
      if (!(data as { ok?: boolean })?.ok) throw new Error("No se pudo borrar la cuenta.");
      await sb.auth.signOut();
    },
    estado: () => rpc<Estado>("gana_estado"),
    diario: () => rpc("gana_diario"),
    dispositivo: (huella) => rpc("gana_dispositivo", { p_huella: huella }),
    senales: (p) => rpc("gana_senales_app", { p }),
    async usarCodigo(codigo) { await rpc("gana_usar_codigo", { p_codigo: codigo }); },
    pedirRetiro: (m, metodo, destino, marca) => rpc("gana_pedir_retiro", { p_monedas: m, p_metodo: metodo, p_destino: destino, p_marca: marca ?? null }),
    muro: (p) => rpc<string | null>("gana_muro", { p_proveedor: p }),
    async juegos() {
      const filas = await rpc<{ project_id: string; formato: string; titulo: string; autor: string | null; imagen: string | null }[]>(
        "galeria_lista", { p_formato: "juego", p_orden: "populares", p_limite: 40, p_desde: 0 });
      return [...ORIGINALES, ...filas.map((j) => ({ ...j, web: WEB ? `${WEB}/jugar.html?j=${j.project_id}` : null }))];
    },
    extra: () => rpc<Extra>("gana_estado_extra"),
    jugarEmpezar: (juego) => rpc("gana_jugar_empezar", { p_juego: juego }),
    jugarLatido: (sesion, toques) => rpc<Latido>("gana_jugar_latido", { p_sesion: sesion, p_toques: toques }),
    logro: (juego, nivel) => rpc("gana_logro", { p_juego: juego, p_nivel: nivel }),
    jugarInfo: () => rpc<InfoJugar>("gana_jugar_info"),
    evento: () => rpc<Evento | null>("gana_evento"),
    propias: () => rpc<Propia[]>("gana_propias_lista"),
    misOfertas: () => rpc<OfertaEnCurso[]>("gana_mis_ofertas"),
    confianza: () => rpc("gana_confianza"),
    minimos: () => rpc("gana_minimos"),
    cobrosRecientes: () => rpc("gana_cobros_recientes"),
    reclamar: (proveedor, oferta, paso, nota) => rpc("gana_reclamar", { p_proveedor: proveedor, p_oferta: oferta, p_paso: paso, p_nota: nota }),
    misReclamaciones: () => rpc("gana_mis_reclamaciones"),
    propiaReclamar: (id, dato) => rpc("gana_propia_reclamar", { p_oferta: id, p_dato: dato ?? null }),
    misiones: () => rpc<Mision[]>("gana_misiones_lista"),
    misionReclamar: (id) => rpc("gana_mision_reclamar", { p_mision: id }),
    bienvenida: () => rpc<Bienvenida>("gana_bienvenida_estado"),
    bienvenidaReclamar: () => rpc("gana_bienvenida_reclamar"),
    album: () => rpc<Album>("gana_album"),
    albumReclamar: (tramo) => rpc("gana_album_reclamar", { p_tramo: tramo }),
    ranking: () => rpc<Ranking>("gana_ranking_semana"),
    referidos: () => rpc<Referidos>("gana_referidos_estado"),
    referidoTramo: (nivel) => rpc("gana_referido_tramo_reclamar", { p_nivel: nivel }),
  };
}

// ------------------------------------------------------------------ demo (todo en este navegador)

interface DatosDemo { tramosRef?: number[]; album?: number[]; bienvenida?: boolean; segundos?: number; dobleHasta?: string; logros?: Record<string, number>; pagados?: number; propiasHechas?: Record<string, string>; misionesHechas?: string[]; disponible: number; retenido: number; ganado: number; racha: number; ultimo: string | null; movs: Movimiento[];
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
  const hoyDemo = (d: DatosDemo) => d.movs.filter((m) => m.monedas > 0 && m.created_at.slice(0, 10) === hoy()).reduce((s, m) => s + m.monedas, 0);
  return {
    demo: true,
    async usuario() { return leer().sesion ? "demo-0000" : null; },
    async pedirCodigo() { await espera(); },
    async entrar(_e, codigo) { await espera(); if (codigo !== "123456") throw new Error("Código incorrecto (en la demo es 123456)."); const d = leer(); d.sesion = true; guardar(d); },
    async senales() { /* en la demo no se guarda nada */ },
    async salir() { const d = leer(); d.sesion = false; guardar(d); },
    async borrarCuenta() { try { localStorage.removeItem(K); } catch { /* nada */ } },
    async estado() {
      const d = leer();
      const ayer = new Date(Date.now() - 86400e3).toISOString().slice(0, 10);
      const sigue = d.ultimo === ayer || d.ultimo === hoy();
      return { disponible: d.disponible, retenido: d.retenido, ganado: d.ganado, racha: sigue ? d.racha : (d.ultimo ? 0 : d.racha),
        diario_hecho: d.ultimo === hoy(), diario_hoy: Math.min(10 * ((d.ultimo === ayer || !d.ultimo ? d.racha : 0) + 1), 50),
        codigo: "CHISPA7", invitado: d.invitado, invitados: 3, anuncios_hoy: d.anunciosHoy, anuncios_dia: 30, anuncio_monedas: 8,
        monedas_por_euro: 1000, retiro_minimo: 1000, retiros_activos: true, bloqueado: false,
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
      return [...ORIGINALES, ...t.map((titulo, i) => ({ project_id: `demo-${i}`, titulo, autor: ["Ana", "Leo", "Daniel", "Sara"][i % 4], imagen: null, web: null }))];
    },
    async extra() {
      const d = leer();
      const g = d.ganado;
      const nivel: Nivel = g >= 200000 ? { nivel: "diamante", bonus: 15, siguiente: null, falta: 0 } : g >= 50000 ? { nivel: "oro", bonus: 10, siguiente: "diamante", falta: 200000 - g }
        : g >= 10000 ? { nivel: "plata", bonus: 5, siguiente: "oro", falta: 50000 - g } : { nivel: "bronce", bonus: 0, siguiente: "plata", falta: 10000 - g };
      return { nivel, minutos_hoy: d.pagados ?? 12, minutos_dia: 60, monedas_minuto: 1 };
    },
    async jugarEmpezar() { const d = leer(); return { sesion: 1, anuncio_cada: 180, minutos_hoy: d.pagados ?? 12, minutos_dia: 60 }; },
    async jugarLatido(_s, toques) {
      const d = leer();
      d.pagados ??= 12;
      d.segundos ??= 0;
      const contado = toques >= 3;
      if (contado) d.segundos += 30;
      let monedas = 0;
      const doble = d.dobleHasta && Date.parse(d.dobleHasta) > Date.now();
      const mult = Math.round((100 + (d.racha >= 7 ? 25 : d.racha >= 3 ? 10 : 0)) * (doble ? 2 : 1) * (100 + extraEvento(eventoDemo(), "minutos")) / 100);
      if (d.segundos >= 60 && d.pagados < 60) { d.segundos -= 60; d.pagados++; monedas = Math.round(mult / 100); apuntar(d, monedas, "juego", "Jugando"); }
      guardar(d);
      return { contado, segundos: d.segundos, monedas, minutos_hoy: d.pagados, minutos_dia: 60, multiplicador: mult, racha: d.racha, doble_hasta: doble ? d.dobleHasta! : null, hoy: hoyDemo(d) };
    },
    async logro(juego, nivel) {
      const d = leer(); d.logros ??= {};
      const k = `${juego}-${nivel}`;
      if (d.logros[k]) return { monedas: 0, motivo: "ya_cobrado" };
      const m = Math.floor((3 + (nivel % 10 === 0 ? 30 : 0)) * (100 + extraEvento(eventoDemo(), "niveles")) / 100);
      d.logros[k] = m; apuntar(d, m, "logro", `Nivel ${nivel}`); guardar(d);
      return { monedas: m, motivo: "ok" };
    },
    async jugarInfo() {
      const d = leer(), doble = d.dobleHasta && Date.parse(d.dobleHasta) > Date.now();
      const ev = eventoDemo();
      return { racha: d.racha, multiplicador: Math.round((100 + (d.racha >= 7 ? 25 : d.racha >= 3 ? 10 : 0)) * (doble ? 2 : 1) * (100 + extraEvento(ev, "minutos")) / 100), doble_hasta: doble ? d.dobleHasta! : null, hoy: hoyDemo(d), logros_hoy: 0, logros_dia: Math.round(150 * (100 + extraEvento(ev, "niveles")) / 100), evento: ev };
    },
    async evento() { return eventoDemo(); },
    async misOfertas() {
      const d = leer();
      const ofertas = d.movs.filter((m) => m.tipo === "oferta" || m.tipo === "encuesta");
      const grupos = new Map<string, OfertaEnCurso>();
      for (const m of ofertas) {
        const t = (m.titulo ?? "Oferta").split(" - ")[0];
        const g = grupos.get(t) ?? { proveedor: "demo", titulo: t, pasos: 0, monedas: 0, retenidas: 0, libera_en: null, anulados: 0, ultimo: m.created_at, detalle: [] as OfertaEnCurso["detalle"] };
        g.pasos++; g.monedas += m.monedas; g.detalle.push({ titulo: m.titulo ?? t, monedas: m.monedas, estado: m.estado, cuando: m.created_at });
        grupos.set(t, g);
      }
      return [...grupos.values()];
    },
    async reclamar() { return { id: Date.now() }; },
    async minimos() { return { tarjeta: 1000, paypal: 2000, banco: 5000 }; },
    async cobrosRecientes() {
      const nombres = ["M***", "L***", "A***", "J***", "C***", "S***"], ahora = Date.now();
      return nombres.map((q, i) => ({ quien: q, cent: [100, 500, 200, 1000, 500, 2000][i], metodo: ["tarjeta", "paypal", "paypal", "banco", "tarjeta", "paypal"][i], marca: i % 4 === 0 ? "Amazon" : null, cuando: new Date(ahora - (i + 1) * 47 * 60000).toISOString() }));
    },
    async confianza() { return { confianza: false, retiros_pagados: leer().retiros.filter((r) => r.estado === "pagado").length, necesarios: 3 }; },
    async misReclamaciones() { return []; },
    async propias() {
      const h = leer().propiasHechas ?? {};
      const base: Propia[] = [
        { id: "orq_primer_juego", titulo: "Crea tu primer juego con IA", descripcion: "Instala Orquestador, entra con este mismo correo y crea tu primer juego. Se comprueba solo.", monedas: 500, imagen: "arte/jugar.webp", url: null, verificacion: "auto_orquestador", estado: null },
        { id: "sigue_ig", titulo: "Síguenos en Instagram", descripcion: "Síguenos y mándanos tu usuario: lo revisamos y te llegan las monedas.", monedas: 100, imagen: "arte/invitar.webp", url: null, verificacion: "manual", estado: null },
        { id: "codigo_video", titulo: "Mira el vídeo y encuentra el código", descripcion: "El código sale al final de nuestro último vídeo.", monedas: 150, imagen: "arte/ofertas.webp", url: null, verificacion: "codigo", estado: null },
      ];
      return base.map((p) => ({ ...p, estado: (h[p.id] as Propia["estado"]) ?? null }));
    },
    async propiaReclamar(id, dato) {
      await espera();
      const d = leer();
      d.propiasHechas ??= {};
      if (d.propiasHechas[id]) throw new Error("already_done");
      if (id === "orq_primer_juego") { d.propiasHechas[id] = "aprobada"; apuntar(d, 500, "propia", "Crea tu primer juego con IA"); guardar(d); return { estado: "aprobada", monedas: 500 }; }
      if (id === "codigo_video") { if ((dato ?? "").trim().toUpperCase() !== "PLAY2026") throw new Error("bad_code"); d.propiasHechas[id] = "aprobada"; apuntar(d, 150, "propia", "Código del vídeo"); guardar(d); return { estado: "aprobada", monedas: 150 }; }
      if ((dato ?? "").trim().length < 3) throw new Error("missing_proof");
      d.propiasHechas[id] = "pendiente"; guardar(d); return { estado: "pendiente", monedas: 0 };
    },
    async misiones() {
      const d = leer();
      const hechas = d.misionesHechas ?? [];
      const lista: Mision[] = [
        { id: "d_cofre", periodo: "dia", titulo: "Abre tu cofre del día", objetivo: 1, premio: 5, progreso: d.ultimo === hoy() ? 1 : 0, reclamada: false },
        { id: "d_anuncios", periodo: "dia", titulo: "Mira 5 anuncios", objetivo: 5, premio: 15, progreso: Math.min(5, d.anunciosHoy), reclamada: false },
        { id: "d_minutos", periodo: "dia", titulo: "Juega 15 minutos", objetivo: 15, premio: 15, progreso: Math.min(15, d.pagados ?? 12), reclamada: false },
        { id: "s_ofertas", periodo: "semana", titulo: "Completa 3 ofertas o encuestas", objetivo: 3, premio: 150, progreso: Math.min(3, d.movs.filter((m) => m.tipo === "oferta" || m.tipo === "encuesta").length), reclamada: false },
        { id: "s_monedas", periodo: "semana", titulo: "Gana 5.000 monedas esta semana", objetivo: 5000, premio: 200, progreso: Math.min(5000, d.ganado), reclamada: false },
      ];
      return lista.map((m) => ({ ...m, reclamada: hechas.includes(m.id) }));
    },
    async misionReclamar(id) {
      await espera();
      const m = (await this.misiones()).find((x) => x.id === id);
      if (!m || m.progreso < m.objetivo) throw new Error("not_completed");
      if (m.reclamada) throw new Error("already_claimed");
      const d = leer();
      d.misionesHechas = [...(d.misionesHechas ?? []), id];
      apuntar(d, m.premio, "mision", "Misión: " + m.titulo);
      guardar(d);
      return { monedas: m.premio };
    },
    async bienvenida() {
      const d = leer();
      return { cofre: d.movs.some((m) => m.tipo === "diario"), nivel: Object.keys(d.logros ?? {}).length > 0, minutos: d.pagados ?? 0, minutos_pide: 3, premio: 50, cobrada: !!d.bienvenida };
    },
    async bienvenidaReclamar() {
      await espera();
      const b = await this.bienvenida();
      if (b.cobrada) throw new Error("already_claimed");
      if (!b.cofre || !b.nivel || b.minutos < b.minutos_pide) throw new Error("not_completed");
      const d = leer(); d.bienvenida = true; apuntar(d, b.premio, "mision", "Bono de bienvenida"); guardar(d);
      return { monedas: b.premio };
    },
    async album() {
      const d = leer(); const niveles: Record<string, number> = {};
      for (const k of Object.keys(d.logros ?? {})) { const i = k.lastIndexOf("-"); const j = k.slice(0, i), n = Number(k.slice(i + 1)); if (j.startsWith("pp-")) niveles[j] = Math.max(niveles[j] ?? 0, n); }
      return { niveles, cobrados: d.album ?? [], cromo: 5, tramo: 10, premio: 100 };
    },
    async albumReclamar(t) {
      await espera();
      const a = await this.album();
      if (a.cobrados.includes(t)) throw new Error("already_claimed");
      if (Object.values(a.niveles).filter((n) => n >= a.cromo).length < t * a.tramo) throw new Error("not_completed");
      const d = leer(); d.album = [...(d.album ?? []), t]; apuntar(d, a.premio, "logro", `Álbum: ${t * a.tramo} cromos`); guardar(d);
      return { monedas: a.premio };
    },
    async ranking() {
      const mios = Object.keys(leer().logros ?? {}).length;
      const otros = [["L", 148], ["M", 121], ["S", 97], ["A", 88], ["J", 74], ["C", 66], ["P", 51], ["R", 43], ["E", 37], ["D", 30], ["N", 22], ["T", 17], ["I", 12], ["V", 8]] as const;
      const filas = [...otros.map(([l, n], i) => ({ quien: `${l}*** #${(4096 + i * 2711).toString(16).slice(-4)}`, niveles: n, yo: false })), { quien: "D*** #demo", niveles: mios, yo: true }]
        .filter((f) => f.niveles > 0).sort((x, y) => y.niveles - x.niveles);
      const top = filas.map((f) => ({ ...f, puesto: filas.findIndex((g) => g.niveles === f.niveles) + 1 }));
      const lunes = new Date(); lunes.setHours(0, 0, 0, 0); lunes.setDate(lunes.getDate() - ((lunes.getDay() + 6) % 7) + 7);
      const yo = top.find((f) => f.yo);
      return { hasta: lunes.toISOString(), top: top.slice(0, 20), yo: yo ? { puesto: yo.puesto, niveles: yo.niveles } : null, jugadores: top.length };
    },
    async referidos() {
      const d = leer(); const act = 3; const cob = d.tramosRef ?? [];
      const T = [[1, 1, 200, 10], [2, 3, 500, 12], [3, 10, 1500, 15], [4, 25, 4000, 15]];
      return { invitados: 5, activos: act, activo_desde: 1000, dias: 30, pct: Math.max(...T.filter((t) => t[1] <= act).map((t) => t[3]), 10),
        tramos: T.map(([nivel, invitados, premio, pct]) => ({ nivel, invitados, premio, pct, cobrado: cob.includes(nivel) || nivel === 1 })) };
    },
    async referidoTramo(nivel) {
      await espera();
      const r = await this.referidos(); const t = r.tramos.find((x) => x.nivel === nivel);
      if (!t) throw new Error("bad_request"); if (t.cobrado) throw new Error("already_claimed"); if (r.activos < t.invitados) throw new Error("not_completed");
      const d = leer(); d.tramosRef = [...(d.tramosRef ?? []), nivel]; apuntar(d, t.premio, "referido", `Invitar: ${t.invitados} amigos activos`); guardar(d);
      return { monedas: t.premio };
    },
    async simularDoble() {
      const d = leer();
      const base = d.dobleHasta && Date.parse(d.dobleHasta) > Date.now() ? Date.parse(d.dobleHasta) : Date.now();
      d.dobleHasta = new Date(base + 15 * 60e3).toISOString(); d.anunciosHoy++; guardar(d);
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
