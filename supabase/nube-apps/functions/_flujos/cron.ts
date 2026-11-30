// Solo lo que necesita el reloj para saber si toca un flujo (copia de motor.ts, sin el resto del motor).
const RANGOS: [number, number][] = [[0, 59], [0, 23], [1, 31], [1, 12], [0, 6]];

function campoCron(c: string, [lo, hi]: [number, number]): Set<number> | null {
  const out = new Set<number>();
  for (const parte of c.split(",")) {
    const m = parte.match(/^(\*|\d+(?:-\d+)?)(?:\/(\d+))?$/);
    if (!m) return null;
    let [a, b] = [lo, hi];
    if (m[1] !== "*") {
      const [x, y] = m[1].split("-").map(Number);
      a = x;
      b = y ?? (m[2] ? hi : x);
    }
    const paso = m[2] ? Number(m[2]) : 1;
    if (a < lo || b > hi || a > b || paso < 1) return null;
    for (let v = a; v <= b; v += paso) out.add(v);
  }
  return out;
}

export function cronToca(cron: string, fecha: Date, zona = "Europe/Madrid"): boolean {
  const partes = Object.fromEntries(new Intl.DateTimeFormat("en-GB", { timeZone: zona, hour12: false, minute: "numeric", hour: "numeric",
    day: "numeric", month: "numeric", weekday: "short" }).formatToParts(fecha).map((p) => [p.type, p.value]));
  const dias: Record<string, number> = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };
  const v = [Number(partes.minute), Number(partes.hour) % 24, Number(partes.day), Number(partes.month), dias[partes.weekday]];
  const c = cron.trim().split(/\s+/);
  return c.length === 5 && c.every((x, i) => campoCron(x, RANGOS[i])?.has(v[i]));
}
