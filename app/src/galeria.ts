/** Galería de creaciones (7 dic): lo que la gente comparte para inspirar a otros. */
export interface ItemGaleria {
  project_id: string;
  formato: string;
  titulo: string;
  resumen: string;
  autor: string;
  idea: string;
  /** URL pública de la imagen (o vacío). */
  imagen: string;
  /** Dirección pública si es una web o app publicada. */
  enlace: string;
  megusta: number;
  inspiraciones: number;
  ejemplo: boolean;
  mio: boolean;
  me_gusta: boolean;
}

export interface MiGaleria { publicada: boolean; autor: string; megusta: number; inspiraciones: number }

/** Imagen reducida para la galería: WEBP de 800 px de lado como mucho (la lista pesa poco). */
export async function imagenGaleria(url: string): Promise<Blob | null> {
  try {
    const bm = await createImageBitmap(await (await fetch(url)).blob());
    const k = Math.min(1, 800 / Math.max(bm.width, bm.height));
    const c = document.createElement("canvas");
    c.width = Math.round(bm.width * k);
    c.height = Math.round(bm.height * k);
    c.getContext("2d")!.drawImage(bm, 0, 0, c.width, c.height);
    return await new Promise<Blob | null>((ok) => c.toBlob((b) => ok(b), "image/webp", 0.82));
  } catch {
    return null;
  }
}
