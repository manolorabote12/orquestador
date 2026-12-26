extends RefCounted
## Puente con el SDK v3 de CrazyGames. Mismo contrato que ads_admob.gd, para que Ads no cambie.
## Solo lo carga Ads en la exportacion con la marca "crazygames" (fabrica/crazygames/preparar.py);
## la vista previa de Orquestador y las demas exportaciones web siguen con el simulador.
## 1 - init() es asincrono y JavaScriptBridge.eval no devuelve promesas: lo espera el JS de GLUE.
## 2 - Juego en pausa y toques bloqueados desde que se pide el anuncio hasta que acaba o falla.
## 3 - El sonido se corta al EMPEZAR el anuncio, no al pedirlo, y vuelve al terminar.
## 4 - Avisa de cuando se juega y cuando no (gameplayStart / gameplayStop) y respeta muteAudio.

signal changed

## Espera maxima hasta que el anuncio empieza. Una vez empezado no hay limite: cortarlo quitaria el premio.
const START_TIMEOUT: float = 30.0
## Tras un bonificado fallido (sin relleno, bloqueador, fase sin anuncios) se esconde el boton un rato.
const REWARDED_RETRY: float = 60.0
const POLL_SECONDS: float = 0.25

const GLUE: String = """
window.orqCrazy = {
	sdk: null,
	start: function (cb) {
		var S = window.CrazyGames && window.CrazyGames.SDK, me = this;
		if (!S) { cb('off', 0); return; }
		S.init().then(function () {
			if (S.environment === 'disabled') { cb('off', 0); return; }
			me.sdk = S;
			var mute = function (s) { cb('mute', s && s.muteAudio ? 1 : 0); };
			try { mute(S.game.settings); S.game.addSettingsChangeListener(mute); } catch (e) {}
			cb('ready', 0);
		}).catch(function (e) { console.warn('CrazyGames SDK', e); cb('off', 0); });
	},
	ad: function (kind, id, cb) {
		try {
			this.sdk.ad.requestAd(kind, {
				adStarted: function () { cb('started', id); },
				adFinished: function () { cb('finished', id); },
				adError: function (e) { cb('error', id); }
			});
		} catch (e) { cb('error', id); }
	},
	play: function (on) {
		try { if (on) this.sdk.game.gameplayStart(); else this.sdk.game.gameplayStop(); } catch (e) {}
	}
};
"""

var ready: bool = false

var _host: Node = null
var _js: JavaScriptObject = null
## La referencia al callback tiene que vivir mientras lo use el navegador.
var _cb: JavaScriptObject = null
var _id: int = 0
var _kind: String = ""
var _done: Callable = Callable()
var _started: bool = false
var _was_paused: bool = false
var _rewarded_off_until: int = 0
var _site_mute: bool = false
var _shield: CanvasLayer = null
var _panels: Array[Node] = []
var _playing: bool = false


func setup(host: Node, _config: Dictionary) -> void:
	_host = host
	JavaScriptBridge.eval(GLUE, true)
	_js = JavaScriptBridge.get_interface("orqCrazy")
	if _js == null:
		return
	_cb = JavaScriptBridge.create_callback(_on_js)
	host.get_tree().node_added.connect(_on_node_added)
	var t: Timer = Timer.new()
	t.wait_time = POLL_SECONDS
	t.autostart = true
	t.timeout.connect(_poll)
	host.add_child(t)
	_js.start(_cb)


func _on_js(args: Array) -> void:
	var what: String = str(args[0])
	var id: int = int(args[1])
	match what:
		"ready":
			ready = true
			changed.emit()
		"mute":
			_site_mute = id == 1
			_apply_mute()
		"started":
			if id == _id and _done.is_valid():
				_started = true
				_apply_mute()
		"finished":
			_finish(id, true)
		"error":
			_finish(id, false)


func _apply_mute() -> void:
	AudioServer.set_bus_mute(0, _site_mute or _started)


# ------------------------------------------------------------------ anuncios

func has_interstitial() -> bool:
	return ready


func has_rewarded() -> bool:
	return ready and Time.get_ticks_msec() >= _rewarded_off_until


func show_interstitial(done: Callable) -> void:
	_request("midgame", done)


func show_rewarded(done: Callable) -> void:
	_request("rewarded", done)


func _request(kind: String, done: Callable) -> void:
	if not ready or _done.is_valid():
		done.call(false)
		return
	_id += 1
	_kind = kind
	_done = done
	_started = false
	_set_playing(false)
	var tree: SceneTree = _host.get_tree()
	_was_paused = tree.paused
	tree.paused = true
	_block(true)
	var id: int = _id
	tree.create_timer(START_TIMEOUT, true, false, true).timeout.connect(func() -> void:
		if id == _id and not _started:
			_finish(id, false))
	_js.ad(kind, id, _cb)


func _finish(id: int, ok: bool) -> void:
	if id != _id or not _done.is_valid():
		return
	var done: Callable = _done
	_done = Callable()
	_started = false
	_apply_mute()
	_block(false)
	_host.get_tree().paused = _was_paused
	if _kind == "rewarded" and not ok:
		_rewarded_off_until = Time.get_ticks_msec() + int(REWARDED_RETRY * 1000.0)
		_host.get_tree().create_timer(REWARDED_RETRY + 0.1, true, false, true).timeout.connect(func() -> void: changed.emit())
		changed.emit()
	done.call(ok)


## Capa transparente que se queda con los toques mientras se espera al anuncio.
func _block(on: bool) -> void:
	if _shield == null:
		_shield = CanvasLayer.new()
		_shield.layer = 120
		var c: Control = Control.new()
		c.set_anchors_preset(Control.PRESET_FULL_RECT)
		c.mouse_filter = Control.MOUSE_FILTER_STOP
		_shield.add_child(c)
		_host.add_child(_shield)
	_shield.visible = on


# ------------------------------------------------------------------ se esta jugando?

func _on_node_added(n: Node) -> void:
	if n is ResultPanel or n is FailPanel or n is UiModal:
		_panels.append(n)


func _poll() -> void:
	if not ready:
		return
	_panels = _panels.filter(func(n: Variant) -> bool: return is_instance_valid(n) and (n as Node).is_inside_tree())
	var tree: SceneTree = _host.get_tree()
	var scene: Node = tree.current_scene
	## Los juegos de creacion libre dicen ellos si se esta jugando (jugando() en su escena).
	var en_juego: bool = false
	if scene != null:
		en_juego = bool(scene.call("jugando")) if scene.has_method("jugando") else scene.scene_file_path == UI.game_scene()
	_set_playing(en_juego and not tree.paused and _panels.is_empty() and not _done.is_valid())


func _set_playing(on: bool) -> void:
	if on == _playing:
		return
	_playing = on
	_js.play(on)


# ------------------------------------------------------------------ lo que no hay en CrazyGames

func privacy_options_required() -> bool:
	return false


func show_privacy_options() -> void:
	pass


func banner(_show_it: bool) -> void:
	pass


func show_app_open() -> void:
	pass
