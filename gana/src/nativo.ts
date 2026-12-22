// Anuncios con premio (AdMob con verificación en el servidor), abrir muros de ofertas y compartir.
// Nada se suma en el móvil: las monedas del anuncio las da gana-anuncio cuando Google le avisa.

import { Capacitor } from "@capacitor/core";
import { AdMob, AdmobConsentStatus } from "@capacitor-community/admob";
import { Browser } from "@capacitor/browser";
import { Device } from "@capacitor/device";
import { Share } from "@capacitor/share";

const BLOQUE = (import.meta.env.VITE_ADMOB_GANA as string | undefined) ?? "";
/** Anuncio entre partidas: es lo que paga los minutos jugados (como JustPlay). */
const BLOQUE_INTER = (import.meta.env.VITE_ADMOB_GANA_INTERSTICIAL as string | undefined) ?? "";

export const esNativo = (): boolean => Capacitor.isNativePlatform();
export const anunciosDisponibles = (): boolean => esNativo() && !!BLOQUE;
const hayAlgunBloque = (): boolean => !!BLOQUE || !!BLOQUE_INTER;

let listos: Promise<boolean> | null = null;

function iniciar(): Promise<boolean> {
  if (!esNativo() || !hayAlgunBloque()) return Promise.resolve(false);
  listos ??= (async () => {
    try {
      const info = await AdMob.requestConsentInfo();
      if (info.isConsentFormAvailable && info.status === AdmobConsentStatus.REQUIRED) await AdMob.showConsentForm();
      await AdMob.initialize({ tagForChildDirectedTreatment: false });
      return true;
    } catch {
      return false;
    }
  })();
  return listos;
}

/** Muestra un anuncio con premio. true si se vio entero (el servidor suma las monedas cuando Google avisa). */
export async function verAnuncio(usuario: string, juego?: string): Promise<boolean> {
  if (!(await iniciar())) throw new Error("Los anuncios no están disponibles ahora.");
  await AdMob.prepareRewardVideoAd({ adId: BLOQUE, ssv: { userId: usuario, customData: juego ?? "" } });
  const r = await AdMob.showRewardVideoAd();
  return !!r && Number(r.amount) > 0;
}

/** Anuncio entre partidas (si está configurado). true si se mostró. */
export async function verIntersticial(): Promise<boolean> {
  if (!esNativo() || !BLOQUE_INTER || !(await iniciar())) return false;
  try {
    await AdMob.prepareInterstitial({ adId: BLOQUE_INTER });
    await AdMob.showInterstitial();
    return true;
  } catch {
    return false;
  }
}

/** Abre una página (muro de ofertas, juego) dentro de la app. */
export async function abrir(url: string): Promise<void> {
  if (esNativo()) await Browser.open({ url, presentationStyle: "fullscreen", toolbarColor: "#7b5cff" });
  else window.open(url, "_blank", "noopener");
}

/** Id del dispositivo para «una cuenta por móvil» (en la web, uno aleatorio guardado). */
export async function idDispositivo(): Promise<string> {
  if (esNativo()) {
    try { return (await Device.getId()).identifier; } catch { /* sigue */ }
  }
  try {
    let v = localStorage.getItem("gana-dispositivo");
    if (!v) { v = crypto.randomUUID(); localStorage.setItem("gana-dispositivo", v); }
    return v;
  } catch {
    return "sin-almacen-" + navigator.userAgent;
  }
}

export async function compartir(texto: string, url: string): Promise<"compartido" | "copiado"> {
  if (esNativo()) { await Share.share({ text: texto, url }); return "compartido"; }
  if (navigator.share) { try { await navigator.share({ text: texto, url }); return "compartido"; } catch { /* sigue */ } }
  await navigator.clipboard?.writeText(`${texto} ${url}`);
  return "copiado";
}

/** Lo que sabemos del móvil para el antifraude: emulador (según Android) y navegador automatizado. */
export async function senalesDispositivo(): Promise<{ emulador: boolean; automatizado: boolean; modelo: string; so: string; zona: string }> {
  let zona = ""; try { zona = Intl.DateTimeFormat().resolvedOptions().timeZone ?? ""; } catch { /* sin Intl */ }
  const automatizado = !!(navigator as Navigator & { webdriver?: boolean }).webdriver;
  if (Capacitor.isNativePlatform()) {
    try { const i = await Device.getInfo(); return { zona, emulador: !!i.isVirtual, automatizado, modelo: `${i.manufacturer} ${i.model}`, so: `${i.operatingSystem} ${i.osVersion}` }; } catch { /* sigue */ }
  }
  return { zona, emulador: false, automatizado, modelo: "web", so: navigator.platform || "web" };
}
