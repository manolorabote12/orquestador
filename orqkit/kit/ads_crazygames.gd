extends RefCounted
## Puente con el SDK de CrazyGames (exportacion Web). Cumple el mismo contrato que ads_admob.gd,
## asi que kit/ads.gd lo usa sin cambios. Solo lo carga Ads en la exportacion Web.
## El SDK (crazygames-sdk-v3.js) va en html/head_include del preajuste Web de export_presets.cfg.
## Reglas de CrazyGames: solo anuncios servidos por su SDK; intersticial entre niveles y bonificado
## solo si el jugador lo pide. Si el SDK no esta disponible (PC, pruebas), no sirve anuncios.

signal changed

## Tiempo maximo esperando al SDK. Si no responde (no hay relleno, bloqueo), se da el anuncio por no visto.
const TIMEOUT_SECONDS: float = 20.0

var initialized: bool = false
var _host: Node = null
var _sdk_ready: bool = false
## Las referencias a callbacks de JavaScript deben vivir mientras el SDK las use, o el recolector se las come.
var _keep: Array = []


func setup(host: Node, _config: Dictionary) -> void:
	_host = host
	_init_sdk()


func _init_sdk() -> void:
	## El SDK exige init() antes de usarse. Se llama una vez al arrancar.
	var ok: Variant = JavaScriptBridge.eval(
		"(typeof window.CrazyGames !== 'undefined' && !!window.CrazyGames.SDK)", true)
	if not bool(ok):
		return
	var promesa: Variant = JavaScriptBridge.eval("window.CrazyGames.SDK.init()", true)
	if promesa == null:
		return
	var al_listo: JavaScriptObject = JavaScriptBridge.create_callback(_on_sdk_ready)
	_keep.append(al_listo)
	(promesa as JavaScriptObject).then(al_listo)


func _on_sdk_ready(_args: Array) -> void:
	_sdk_ready = true
	initialized = true
	changed.emit()


func privacy_options_required() -> bool:
	return false


func show_privacy_options() -> void:
	pass


func has_interstitial() -> bool:
	return _sdk_ready


func has_rewarded() -> bool:
	return _sdk_ready


func show_interstitial(done: Callable) -> void:
	_anuncio("midgame", done)


func show_rewarded(done: Callable) -> void:
	_anuncio("rewarded", done)


## Lanza un anuncio del SDK. done recibe true solo si el anuncio termino (en el bonificado, es la recompensa).
func _anuncio(tipo: String, done: Callable) -> void:
	var resuelto: Array = [false]
	var terminar: Callable = func(ok: bool) -> void:
		if resuelto[0]:
			return
		resuelto[0] = true
		done.call(ok)

	var al_terminar: JavaScriptObject = JavaScriptBridge.create_callback(func(_a: Array) -> void: terminar.call(true))
	var al_fallar: JavaScriptObject = JavaScriptBridge.create_callback(func(_a: Array) -> void: terminar.call(false))
	var sin_hacer: JavaScriptObject = JavaScriptBridge.create_callback(func(_a: Array) -> void: pass)
	_keep.append_array([al_terminar, al_fallar, sin_hacer])

	var cbs: JavaScriptObject = JavaScriptBridge.create_object("Object") as JavaScriptObject
	cbs.adFinished = al_terminar
	cbs.adError = al_fallar
	cbs.adStarted = sin_hacer

	var sdk: JavaScriptObject = JavaScriptBridge.get_interface("CrazyGames") as JavaScriptObject
	sdk.SDK.ad.requestAd(tipo, cbs)

	## Red de seguridad: el SDK puede ignorar la peticion (demasiado pronto) sin avisar.
	if _host != null and _host.get_tree() != null:
		_host.get_tree().create_timer(TIMEOUT_SECONDS, true, false, true).timeout.connect(
			func() -> void: terminar.call(false))


## El banner de CrazyGames necesita contenedores propios en la pagina; de momento no se usa.
func banner(_show_it: bool) -> void:
	pass


## App open no existe en la web.
func has_app_open() -> bool:
	return false


func load_app_open() -> void:
	pass


func show_app_open() -> void:
	pass
