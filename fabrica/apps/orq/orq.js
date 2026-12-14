/* orq.js: el «servidor» de las apps hechas con el Orquestador (usuarios, datos, archivos, IA y pagos).
 *
 *   <script src="orq/supabase.js"></script>   (solo hace falta en la nube; en local no se usa)
 *   <script src="orq/orq.js"></script>
 *   const orq = await Orq.iniciar();
 *
 * Lee orq/config.json: {"app_id", "nombre", "esquema", "url", "clave"}. Sin url funciona en MODO LOCAL: todo se guarda
 * en este navegador con las mismas reglas que la nube (para la vista previa y los bots de pruebas).
 *
 * Usuarios:   orq.usuario -> {id, correo, nombre, rol} | null;  orq.registrarse(correo, clave, nombre);
 *             orq.entrar(correo, clave);  orq.entrarConGoogle();  orq.salir();  orq.alCambiarUsuario(fn);
 *             orq.esAdmin()
 * Datos:      const c = orq.coleccion("recetas");
 *             c.crear(datos) / c.lista({donde, orden, limite, soloMios}) / c.obtener(id) / c.editar(id, cambios)
 *             c.borrar(id) / c.escuchar(fn) -> parar()
 *             Cada elemento: {id, ...datos, _autor, _creado, _editado, _mio}
 * Archivos:   orq.archivos.subir(file) -> url
 * IA:         orq.ia.texto(pregunta, {sistema}) / orq.ia.json(pregunta, ejemplo) / orq.ia.leer(file|url, pregunta)
 * Admin:      orq.admin.miembros() / orq.admin.cambiarRol(userId, "admin"|"usuario"|"fuera")
 * Pagos:      await orq.pagos.disponible(); orq.pagos.pagar()  (el enlace de Stripe lo pone el creador; vuelve con
 *             ?pago=ok; el plan «pro» lo marca el servidor al llegar el aviso de Stripe: nube-pago)
 *
 * Los errores llegan como Error con un mensaje en espanol que se puede ensenar tal cual.
 */
(function () {
	"use strict";

	const LEER = ["todos", "usuarios", "propios", "admin"];
	const ESCRIBIR = ["propios", "compartido", "admin", "publico"];

	// crypto.randomUUID solo existe en contextos seguros (https): en una vista previa puede faltar.
	function uid() {
		if (window.crypto && crypto.randomUUID) return crypto.randomUUID();
		const b = new Uint8Array(16);
		(window.crypto || { getRandomValues: (x) => x.map(() => Math.floor(Math.random() * 256)) }).getRandomValues(b);
		b[6] = (b[6] & 15) | 64;
		b[8] = (b[8] & 63) | 128;
		const h = [...b].map((x) => x.toString(16).padStart(2, "0")).join("");
		return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
	}

	function error(msg) {
		return new Error(msg);
	}

	function traducir(e) {
		const m = String((e && (e.message || e.error_description || e.msg)) || e || "");
		if (/Invalid login credentials/i.test(m)) return error("Correo o contraseña incorrectos.");
		if (/already registered|already exists/i.test(m)) return error("Ya hay una cuenta con ese correo: entra con ella.");
		if (/Password should be at least/i.test(m)) return error("La contraseña tiene que tener al menos 6 caracteres.");
		if (/Email not confirmed/i.test(m)) return error("Confirma tu correo: te hemos enviado un enlace.");
		if (/row-level security|permission denied|violates/i.test(m)) return error("No tienes permiso para hacer eso.");
		if (/Failed to fetch|NetworkError|network/i.test(m)) return error("Sin conexión. Inténtalo de nuevo.");
		return error(m || "Algo ha fallado. Inténtalo de nuevo.");
	}

	function validarEsquema(esquema) {
		const cols = (esquema && esquema.colecciones) || {};
		for (const [n, c] of Object.entries(cols)) {
			if (!/^[a-z][a-z0-9_]{0,39}$/.test(n)) throw error(`Nombre de colección no válido: ${n}`);
			if (!LEER.includes(c.leer) || !ESCRIBIR.includes(c.escribir)) throw error(`Permisos no válidos en ${n}`);
		}
		return cols;
	}

	function cumple(datos, donde) {
		for (const [k, v] of Object.entries(donde || {})) {
			const d = datos[k];
			if (v && typeof v === "object" && !Array.isArray(v)) {
				if ("contiene" in v && !String(d ?? "").toLowerCase().includes(String(v.contiene).toLowerCase())) return false;
				if ("mayor" in v && !(d > v.mayor)) return false;
				if ("menor" in v && !(d < v.menor)) return false;
				if ("en" in v && !(v.en || []).includes(d)) return false;
			} else if (d !== v) return false;
		}
		return true;
	}

	function ordenar(lista, orden) {
		const o = orden || "-_creado";
		const desc = o.startsWith("-");
		const k = desc ? o.slice(1) : o;
		const campo = k === "creado" ? "_creado" : k === "editado" ? "_editado" : k;
		return lista.sort((a, b) => {
			const x = a[campo], y = b[campo];
			const r = x === y ? 0 : x === undefined ? 1 : y === undefined ? -1 : x < y ? -1 : 1;
			return desc ? -r : r;
		});
	}

	// ---------------------------------------------------------------- MODO LOCAL (mismas reglas, en este navegador)

	class Local {
		constructor(cfg) {
			this.cfg = cfg;
			this.cols = validarEsquema(cfg.esquema);
			this.clave = `orq:${cfg.app_id || cfg.nombre || "app"}`;
			this.oyentes = {};
			this.canal = typeof BroadcastChannel !== "undefined" ? new BroadcastChannel(this.clave) : null;
			if (this.canal) this.canal.onmessage = (ev) => this._avisar(ev.data, false);
			this._vistaPrevia();
		}
		// 14 dic: en la vista previa (el creador mirando su app en el móvil) se entra directamente con una cuenta de
		// prueba, para ver la app y no un formulario de registro. Los bots (navegador automatizado) siguen viendo el
		// registro; y si el creador sale, ya no se vuelve a entrar solo.
		_vistaPrevia() {
			try {
				if (navigator.webdriver || this.cfg.vista_previa === false || sessionStorage.getItem(this.clave + ":fuera")) return;
			} catch (e) {
				return;
			}
			const bd = this._bd();
			if (bd.sesion || bd.usuarios.length) return;
			const u = { id: uid(), correo: "tu@vista-previa.app", clave: "", nombre: "Tú (vista previa)", rol: "dueno",
				alta: new Date().toISOString() };
			bd.usuarios.push(u);
			bd.sesion = u.id;
			this._guardar(bd);
		}
		_bd() {
			try {
				return JSON.parse(localStorage.getItem(this.clave)) || { usuarios: [], datos: [], sesion: null };
			} catch (e) {
				return this._memoria || (this._memoria = { usuarios: [], datos: [], sesion: null });
			}
		}
		_guardar(bd) {
			try {
				localStorage.setItem(this.clave, JSON.stringify(bd));
			} catch (e) {
				this._memoria = bd;
			}
		}
		_yo(bd) {
			return bd.usuarios.find((u) => u.id === bd.sesion) || null;
		}
		_publico(u) {
			return u ? { id: u.id, correo: u.correo, nombre: u.nombre, rol: u.rol, plan: u.plan || "gratis" } : null;
		}
		usuario() {
			return this._publico(this._yo(this._bd()));
		}
		// Cobros en local (mientras se hace la app y para los bots): hay un enlace de prueba y pagar marca «pro» al momento.
		async cobro() {
			return this.cfg.cobro_enlace === null ? null : "https://buy.stripe.com/prueba_local";
		}
		async pagoLocal() {
			const bd = this._bd();
			const yo = this._yo(bd);
			if (yo) { yo.plan = "pro"; this._guardar(bd); }
		}
		async registrarse(correo, clave, nombre) {
			correo = String(correo || "").trim().toLowerCase();
			if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(correo)) throw error("Escribe un correo válido.");
			if (String(clave || "").length < 6) throw error("La contraseña tiene que tener al menos 6 caracteres.");
			const bd = this._bd();
			if (bd.usuarios.some((u) => u.correo === correo)) throw error("Ya hay una cuenta con ese correo: entra con ella.");
			const u = { id: uid(), correo, clave: String(clave), nombre: nombre || correo.split("@")[0],
				rol: bd.usuarios.length === 0 ? "dueno" : "usuario", alta: new Date().toISOString() };
			bd.usuarios.push(u);
			bd.sesion = u.id;
			this._guardar(bd);
			return this._publico(u);
		}
		async entrar(correo, clave) {
			const bd = this._bd();
			const u = bd.usuarios.find((x) => x.correo === String(correo || "").trim().toLowerCase() && x.clave === String(clave));
			if (!u) throw error("Correo o contraseña incorrectos.");
			bd.sesion = u.id;
			this._guardar(bd);
			return this._publico(u);
		}
		async entrarConGoogle() {
			throw error("Entrar con Google funciona cuando la app está publicada.");
		}
		async salir() {
			const bd = this._bd();
			bd.sesion = null;
			this._guardar(bd);
			try { sessionStorage.setItem(this.clave + ":fuera", "1"); } catch (e) { /* sin almacenamiento */ }
		}
		_permiso(col) {
			const c = this.cols[col];
			if (!c) throw error(`La colección «${col}» no existe en esta app.`);
			return c;
		}
		_esAdmin(yo) {
			return !!yo && (yo.rol === "dueno" || yo.rol === "admin");
		}
		_puedeLeer(c, fila, yo) {
			switch (c.leer) {
				case "todos": return true;
				case "usuarios": return !!yo;
				case "propios": return (!!yo && fila.autor === yo.id) || this._esAdmin(yo);
				default: return this._esAdmin(yo);
			}
		}
		_puedeCrear(c, yo) {
			if (c.escribir === "publico") return true;
			if (c.escribir === "admin") return this._esAdmin(yo);
			return !!yo;
		}
		_puedeEditar(c, fila, yo) {
			if (this._esAdmin(yo)) return true;
			if (c.escribir === "compartido") return !!yo;
			if (c.escribir === "propios") return !!yo && fila.autor === yo.id;
			return false;
		}
		_salida(f, yo) {
			return { ...f.datos, id: f.id, _autor: f.autor, _creado: f.creado, _editado: f.editado, _mio: !!yo && f.autor === yo.id };
		}
		async lista(col, op = {}) {
			const c = this._permiso(col);
			const bd = this._bd();
			const yo = this._yo(bd);
			let filas = bd.datos.filter((f) => f.coleccion === col && this._puedeLeer(c, f, yo));
			if (op.soloMios) filas = filas.filter((f) => yo && f.autor === yo.id);
			let out = filas.map((f) => this._salida(f, yo)).filter((x) => cumple(x, op.donde));
			out = ordenar(out, op.orden);
			return out.slice(0, Math.min(op.limite || 100, 1000));
		}
		async obtener(col, id) {
			return (await this.lista(col, { limite: 1000 })).find((x) => x.id === id) || null;
		}
		async crear(col, datos) {
			const c = this._permiso(col);
			const bd = this._bd();
			const yo = this._yo(bd);
			if (!this._puedeCrear(c, yo)) throw error(yo ? "No tienes permiso para hacer eso." : "Entra con tu cuenta para hacer eso.");
			const ahora = new Date().toISOString();
			const f = { id: uid(), coleccion: col, autor: yo ? yo.id : null, datos: limpiar(datos), creado: ahora, editado: ahora };
			bd.datos.push(f);
			this._guardar(bd);
			this._avisar({ col, tipo: "crear", id: f.id }, true);
			return this._salida(f, yo);
		}
		async editar(col, id, cambios) {
			const c = this._permiso(col);
			const bd = this._bd();
			const yo = this._yo(bd);
			const f = bd.datos.find((x) => x.id === id && x.coleccion === col);
			if (!f || !this._puedeLeer(c, f, yo)) throw error("Ese elemento ya no existe.");
			if (!this._puedeEditar(c, f, yo)) throw error("No tienes permiso para hacer eso.");
			f.datos = { ...f.datos, ...limpiar(cambios) };
			f.editado = new Date().toISOString();
			this._guardar(bd);
			this._avisar({ col, tipo: "editar", id }, true);
			return this._salida(f, yo);
		}
		async borrar(col, id) {
			const c = this._permiso(col);
			const bd = this._bd();
			const yo = this._yo(bd);
			const f = bd.datos.find((x) => x.id === id && x.coleccion === col);
			if (!f) return;
			if (!this._puedeEditar(c, f, yo)) throw error("No tienes permiso para hacer eso.");
			bd.datos = bd.datos.filter((x) => x !== f);
			this._guardar(bd);
			this._avisar({ col, tipo: "borrar", id }, true);
		}
		escuchar(col, fn) {
			(this.oyentes[col] = this.oyentes[col] || []).push(fn);
			return () => (this.oyentes[col] = this.oyentes[col].filter((x) => x !== fn));
		}
		_avisar(ev, difundir) {
			(this.oyentes[ev.col] || []).forEach((fn) => { try { fn(ev); } catch (e) { console.error(e); } });
			if (difundir && this.canal) this.canal.postMessage(ev);
		}
		async subir(file) {
			if (!this.usuario()) throw error("Entra con tu cuenta para subir archivos.");
			if (file.size > 10 * 1024 * 1024) throw error("El archivo es demasiado grande (máximo 10 MB).");
			return URL.createObjectURL(file);
		}
		async ia(tipo, cuerpo) {
			if (!this.usuario()) throw error("Entra con tu cuenta para usar la IA.");
			const p = String(cuerpo.pregunta || "").slice(0, 60);
			if (tipo === "json") return JSON.parse(JSON.stringify(cuerpo.ejemplo || {}));
			return `(Respuesta de ejemplo de la IA para «${p}». En la app publicada responde la IA de verdad.)`;
		}
		async miembros() {
			const bd = this._bd();
			if (!this._esAdmin(this._yo(bd))) throw error("Solo los administradores.");
			return bd.usuarios.map((u) => ({ user_id: u.id, correo: u.correo, nombre: u.nombre, rol: u.rol, plan: u.plan || "gratis", alta: u.alta }));
		}
		async cambiarRol(userId, rol) {
			const bd = this._bd();
			const yo = this._yo(bd);
			if (!this._esAdmin(yo)) throw error("Solo los administradores.");
			const u = bd.usuarios.find((x) => x.id === userId);
			if (!u) return;
			if (u.rol === "dueno") throw error("Al dueño no se le cambia el rol.");
			if (rol === "admin" && yo.rol !== "dueno") throw error("Solo el dueño nombra administradores.");
			if (rol === "fuera") bd.usuarios = bd.usuarios.filter((x) => x !== u);
			else u.rol = rol;
			this._guardar(bd);
		}
	}

	function limpiar(datos) {
		if (!datos || typeof datos !== "object" || Array.isArray(datos)) throw error("Los datos tienen que ser un objeto.");
		const out = {};
		for (const [k, v] of Object.entries(datos)) {
			if (k === "id" || k.startsWith("_")) continue;
			out[k] = v;
		}
		if (JSON.stringify(out).length > 190000) throw error("Demasiados datos en un solo elemento.");
		return out;
	}

	// ---------------------------------------------------------------- NUBE (Supabase del Orquestador)

	class Nube {
		constructor(cfg) {
			if (!window.supabase) throw error("Falta orq/supabase.js antes de orq.js.");
			this.cfg = cfg;
			this.app = cfg.app_id;
			this.cols = validarEsquema(cfg.esquema);
			this.sb = window.supabase.createClient(cfg.url, cfg.clave, { auth: { persistSession: true, storageKey: `orq-${cfg.app_id}` } });
			this.yo = null;
		}
		async _cargarYo() {
			const { data } = await this.sb.auth.getSession();
			const s = data && data.session;
			if (!s) { this.yo = null; return null; }
			let rol;
			try {
				const r = await this.sb.rpc("nube_unirse", { p_app: this.app, p_nombre: (s.user.user_metadata || {}).nombre || null });
				if (r.error) throw r.error;
				rol = r.data;
			} catch (e) {
				await this.sb.auth.signOut();
				this.yo = null;
				throw traducir(e);
			}
			const m = await this.sb.from("nube_miembros").select("nombre, plan").eq("app_id", this.app).eq("user_id", s.user.id).maybeSingle();
			this.yo = { id: s.user.id, correo: s.user.email, nombre: (m.data && m.data.nombre) || (s.user.user_metadata || {}).nombre || s.user.email.split("@")[0],
				rol, plan: (m.data && m.data.plan) || "gratis" };
			return this.yo;
		}
		usuario() {
			return this.yo;
		}
		async registrarse(correo, clave, nombre) {
			const { data, error: e } = await this.sb.auth.signUp({ email: String(correo).trim(), password: String(clave),
				options: { data: { nombre: nombre || null }, emailRedirectTo: location.origin + location.pathname } });
			if (e) throw traducir(e);
			if (!data.session) throw error("Te hemos enviado un correo: abre el enlace para activar la cuenta.");
			return this._cargarYo();
		}
		async entrar(correo, clave) {
			const { error: e } = await this.sb.auth.signInWithPassword({ email: String(correo).trim(), password: String(clave) });
			if (e) throw traducir(e);
			return this._cargarYo();
		}
		async entrarConGoogle() {
			const { error: e } = await this.sb.auth.signInWithOAuth({ provider: "google", options: { redirectTo: location.origin + location.pathname } });
			if (e) throw traducir(e);
		}
		async salir() {
			await this.sb.auth.signOut();
			this.yo = null;
		}
		_permiso(col) {
			if (!this.cols[col]) throw error(`La colección «${col}» no existe en esta app.`);
		}
		_salida(f) {
			return { ...f.datos, id: f.id, _autor: f.autor, _creado: f.creado, _editado: f.editado, _mio: !!this.yo && f.autor === this.yo.id };
		}
		async lista(col, op = {}) {
			this._permiso(col);
			let q = this.sb.from("nube_datos").select("id, autor, datos, creado, editado").eq("app_id", this.app).eq("coleccion", col);
			if (op.soloMios) q = this.yo ? q.eq("autor", this.yo.id) : q.is("autor", null).eq("id", "00000000-0000-0000-0000-000000000000");
			const simples = {}, complejos = {};
			for (const [k, v] of Object.entries(op.donde || {})) (v && typeof v === "object" ? complejos : simples)[k] = v;
			if (Object.keys(simples).length) q = q.contains("datos", simples);
			const o = op.orden || "-_creado";
			const desc = o.startsWith("-");
			const k = o.replace(/^-/, "");
			if (k === "_creado" || k === "creado") q = q.order("creado", { ascending: !desc });
			else if (k === "_editado" || k === "editado") q = q.order("editado", { ascending: !desc });
			else q = q.order(`datos->${k}`, { ascending: !desc });
			const limite = Math.min(op.limite || 100, 1000);
			q = q.limit(Object.keys(complejos).length ? 1000 : limite);
			const { data, error: e } = await q;
			if (e) throw traducir(e);
			return data.map((f) => this._salida(f)).filter((x) => cumple(x, complejos)).slice(0, limite);
		}
		async obtener(col, id) {
			this._permiso(col);
			const { data, error: e } = await this.sb.from("nube_datos").select("id, autor, datos, creado, editado").eq("app_id", this.app)
				.eq("coleccion", col).eq("id", id).maybeSingle();
			if (e) throw traducir(e);
			return data ? this._salida(data) : null;
		}
		async crear(col, datos) {
			this._permiso(col);
			const fila = { app_id: this.app, coleccion: col, datos: limpiar(datos), autor: this.yo ? this.yo.id : null };
			// Si luego no lo puedo leer (un formulario de contacto sin cuenta), se inserta sin pedirlo de vuelta.
			const c = this.cols[col];
			const admin = !!this.yo && (this.yo.rol === "dueno" || this.yo.rol === "admin");
			const loLeo = admin || c.leer === "todos" || (!!this.yo && (c.leer === "usuarios" || c.leer === "propios"));
			if (!loLeo) {
				const { error: e } = await this.sb.from("nube_datos").insert(fila);
				if (e) throw traducir(e);
				return { ...fila.datos, _autor: fila.autor, _mio: !!this.yo };
			}
			const { data, error: e } = await this.sb.from("nube_datos").insert(fila).select("id, autor, datos, creado, editado").maybeSingle();
			if (e) throw traducir(e);
			return this._salida(data);
		}
		async editar(col, id, cambios) {
			const actual = await this.obtener(col, id);
			if (!actual) throw error("Ese elemento ya no existe.");
			const datos = { ...limpiar(actual), ...limpiar(cambios) };
			const { data, error: e } = await this.sb.from("nube_datos").update({ datos }).eq("id", id).select("id, autor, datos, creado, editado");
			if (e) throw traducir(e);
			if (!data.length) throw error("No tienes permiso para hacer eso.");
			return this._salida(data[0]);
		}
		async borrar(col, id) {
			this._permiso(col);
			const { data, error: e } = await this.sb.from("nube_datos").delete().eq("app_id", this.app).eq("coleccion", col).eq("id", id).select("id");
			if (e) throw traducir(e);
			if (!data.length && (await this.obtener(col, id))) throw error("No tienes permiso para hacer eso.");
		}
		escuchar(col, fn) {
			const canal = this.sb.channel(`orq-${this.app}-${col}-${Math.random().toString(36).slice(2)}`)
				.on("postgres_changes", { event: "*", schema: "public", table: "nube_datos", filter: `app_id=eq.${this.app}` }, (p) => {
					const f = p.new && p.new.id ? p.new : p.old;
					if (f && (f.coleccion === undefined || f.coleccion === col)) {
						fn({ col, tipo: p.eventType === "INSERT" ? "crear" : p.eventType === "DELETE" ? "borrar" : "editar", id: f.id });
					}
				}).subscribe();
			return () => this.sb.removeChannel(canal);
		}
		async subir(file) {
			if (!this.yo) throw error("Entra con tu cuenta para subir archivos.");
			if (file.size > 10 * 1024 * 1024) throw error("El archivo es demasiado grande (máximo 10 MB).");
			const ext = (String(file.name || "").match(/\.[a-z0-9]{1,8}$/i) || [""])[0].toLowerCase();
			const ruta = `${this.app}/${this.yo.id}/${uid()}${ext}`;
			const { error: e } = await this.sb.storage.from("nube").upload(ruta, file, { contentType: file.type || undefined });
			if (e) throw traducir(e);
			return this.sb.storage.from("nube").getPublicUrl(ruta).data.publicUrl;
		}
		async ia(tipo, cuerpo) {
			if (!this.yo) throw error("Entra con tu cuenta para usar la IA.");
			const { data, error: e } = await this.sb.functions.invoke("nube-ia", { body: { app_id: this.app, tipo, ...cuerpo } });
			if (e) {
				let msg = "";
				try { msg = (await e.context.json()).error; } catch (x) { /* sin cuerpo */ }
				throw error(msg || "La IA no ha respondido. Inténtalo de nuevo.");
			}
			return data.resultado;
		}
		async cobro() {
			if (this._cobro !== undefined) return this._cobro;
			const { data } = await this.sb.rpc("nube_cobro", { p_app: this.app });
			return (this._cobro = data || null);
		}
		async miembros() {
			const { data, error: e } = await this.sb.rpc("nube_miembros_lista", { p_app: this.app });
			if (e) throw traducir(e);
			return data;
		}
		async cambiarRol(userId, rol) {
			const { error: e } = await this.sb.rpc("nube_cambiar_rol", { p_app: this.app, p_user: userId, p_rol: rol });
			if (e) throw traducir(e);
		}
	}

	// ---------------------------------------------------------------- la cara publica

	class Orq {
		static async iniciar(cfg) {
			if (Orq._unica) return Orq._unica;
			if (!cfg) {
				// La ruta de orq.js (guardada al cargarse): document.currentScript aqui seria el script de la app.
				const base = Orq._base || "orq/orq.js";
				const r = await fetch(new URL("config.json", new URL(base, location.href)));
				if (!r.ok) throw error("Falta orq/config.json.");
				cfg = await r.json();
			}
			const o = new Orq(cfg);
			await o._arrancar();
			Orq._unica = o;
			return o;
		}

		constructor(cfg) {
			this.config = cfg;
			this.local = !cfg.url;
			this.motor = this.local ? new Local(cfg) : new Nube(cfg);
			this._oyentesUsuario = [];
			this.archivos = { subir: (f) => this.motor.subir(f) };
			this.ia = {
				texto: (pregunta, op = {}) => this.motor.ia("texto", { pregunta: String(pregunta), sistema: op.sistema || null }),
				json: (pregunta, ejemplo) => this.motor.ia("json", { pregunta: String(pregunta), ejemplo: ejemplo || {} }),
				leer: async (archivo, pregunta) => {
					let imagen = archivo;
					if (archivo instanceof Blob) imagen = await new Promise((ok) => { const fr = new FileReader(); fr.onload = () => ok(fr.result); fr.readAsDataURL(archivo); });
					return this.motor.ia("leer", { pregunta: String(pregunta || "Describe lo que ves."), imagen });
				},
			};
			this.admin = { miembros: () => this.motor.miembros(), cambiarRol: (id, rol) => this.motor.cambiarRol(id, rol) };
			this.pagos = {
				// 14 dic: el enlace lo pone el creador desde el Orquestador (su Stripe); la app no lo lleva escrito.
				disponible: async () => !!(await this.motor.cobro()),
				pagar: async (enlace) => {
					const u = this.usuario;
					if (!u) throw error("Entra con tu cuenta para pagar.");
					enlace = enlace || (await this.motor.cobro());
					if (!enlace) throw error("Esta app todavía no tiene los pagos activados.");
					if (this.local) {
						await this.motor.pagoLocal();
						location.href = location.pathname + "?pago=ok";
						return;
					}
					const url = new URL(enlace);
					url.searchParams.set("client_reference_id", `${this.config.app_id}__${u.id}`);
					if (u.correo) url.searchParams.set("prefilled_email", u.correo);
					location.href = url.toString();
				},
				volvioDePagar: () => new URLSearchParams(location.search).get("pago") === "ok",
			};
		}

		async _arrancar() {
			if (this.local) return;
			try { await this.motor._cargarYo(); } catch (e) { console.warn(e.message); }
			this.motor.sb.auth.onAuthStateChange((ev) => {
				if (ev === "SIGNED_IN" || ev === "SIGNED_OUT") {
					setTimeout(async () => {
						try { await this.motor._cargarYo(); } catch (e) { console.warn(e.message); }
						this._avisarUsuario();
					}, 0);
				}
			});
		}

		get usuario() {
			return this.motor.usuario();
		}
		esAdmin() {
			const u = this.usuario;
			return !!u && (u.rol === "dueno" || u.rol === "admin");
		}
		alCambiarUsuario(fn) {
			this._oyentesUsuario.push(fn);
			return () => (this._oyentesUsuario = this._oyentesUsuario.filter((x) => x !== fn));
		}
		_avisarUsuario() {
			const u = this.usuario;
			this._oyentesUsuario.forEach((fn) => { try { fn(u); } catch (e) { console.error(e); } });
		}
		async registrarse(correo, clave, nombre) {
			const u = await this.motor.registrarse(correo, clave, nombre);
			this._avisarUsuario();
			return u;
		}
		async entrar(correo, clave) {
			const u = await this.motor.entrar(correo, clave);
			this._avisarUsuario();
			return u;
		}
		entrarConGoogle() {
			return this.motor.entrarConGoogle();
		}
		async salir() {
			await this.motor.salir();
			this._avisarUsuario();
		}
		coleccion(nombre) {
			const m = this.motor;
			return {
				nombre,
				crear: (datos) => m.crear(nombre, datos),
				lista: (op) => m.lista(nombre, op),
				obtener: (id) => m.obtener(nombre, id),
				editar: (id, cambios) => m.editar(nombre, id, cambios),
				borrar: (id) => m.borrar(nombre, id),
				escuchar: (fn) => m.escuchar(nombre, fn),
			};
		}
	}

	if (document.currentScript) Orq._base = document.currentScript.src;
	window.Orq = Orq;
})();
