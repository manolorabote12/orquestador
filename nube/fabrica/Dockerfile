# Fabrica de Orquestador para RunPod serverless (CPU). La construye GitHub Actions; nadie la
# construye en su PC. Contexto de construccion: la raiz del repositorio (fabrica/ y orqkit/).
FROM ubuntu:24.04

ENV DEBIAN_FRONTEND=noninteractive \
    PYTHONUNBUFFERED=1 \
    ANDROID_HOME=/opt/android \
    ANDROID_SDK_ROOT=/opt/android \
    JAVA_HOME=/usr/lib/jvm/java-17-openjdk-amd64 \
    GODOT=/usr/local/bin/godot \
    ORQ_PIPER_VOZ=/opt/voces/es_ES-davefx-medium.onnx \
    ORQ_DATOS=/tmp/orq_datos

# Las librerias de X11, xkb y Mesa (dibujo por software) son para las capturas y el clip: sin ellas Godot
# no podia abrir ventana en la pantalla virtual y los juegos salian sin capturas, sin ficha y sin clip.
RUN apt-get update && apt-get install -y --no-install-recommends \
      python3 python3-pip openjdk-17-jdk-headless ffmpeg xvfb xauth wget unzip ca-certificates \
      libfontconfig1 libgl1 libegl1 libxcursor1 libxinerama1 libxrandr2 libxi6 fonts-dejavu-core \
      libx11-6 libxext6 libxrender1 libxfixes3 libxkbcommon0 libxkbcommon-x11-0 xkb-data x11-xkb-utils \
      libgl1-mesa-dri libglx-mesa0 libegl-mesa0 libgles2 libasound2t64 libpulse0 libdbus-1-3 libudev1 \
    && rm -rf /var/lib/apt/lists/*

# 1 - Godot 4.6.3 (el mismo que el kit) y sus plantillas de exportacion.
ARG GODOT_VERSION=4.6.3
RUN wget -q https://github.com/godotengine/godot/releases/download/${GODOT_VERSION}-stable/Godot_v${GODOT_VERSION}-stable_linux.x86_64.zip -O /tmp/g.zip \
    && unzip -q /tmp/g.zip -d /tmp/g && mv /tmp/g/Godot_v${GODOT_VERSION}-stable_linux.x86_64 /usr/local/bin/godot \
    && chmod +x /usr/local/bin/godot && rm -rf /tmp/g /tmp/g.zip \
    && wget -q https://github.com/godotengine/godot/releases/download/${GODOT_VERSION}-stable/Godot_v${GODOT_VERSION}-stable_export_templates.tpz -O /tmp/t.zip \
    && mkdir -p /root/.local/share/godot/export_templates/${GODOT_VERSION}.stable \
    && unzip -q /tmp/t.zip -d /tmp/t && mv /tmp/t/templates/* /root/.local/share/godot/export_templates/${GODOT_VERSION}.stable/ \
    && rm -rf /tmp/t /tmp/t.zip

# 2 - Android SDK: plataforma 36 (obligatoria en Google Play desde el 31-08-2026) y lo que pide Godot.
RUN mkdir -p ${ANDROID_HOME}/cmdline-tools \
    && wget -q https://dl.google.com/android/repository/commandlinetools-linux-11076708_latest.zip -O /tmp/c.zip \
    && unzip -q /tmp/c.zip -d /tmp/c && mv /tmp/c/cmdline-tools ${ANDROID_HOME}/cmdline-tools/latest && rm -rf /tmp/c /tmp/c.zip \
    && yes | ${ANDROID_HOME}/cmdline-tools/latest/bin/sdkmanager --licenses > /dev/null \
    && ${ANDROID_HOME}/cmdline-tools/latest/bin/sdkmanager \
      "platform-tools" "platforms;android-36" "build-tools;36.0.0" "build-tools;35.0.1" \
      "cmake;3.10.2.4988404" "ndk;28.1.13356709" > /dev/null

# 3 - Ajustes del editor de Godot: SDK, Java y llave de depuracion (los APK de prueba).
RUN mkdir -p /root/.local/share/godot/keystores /root/.config/godot \
    && keytool -genkeypair -v -keystore /root/.local/share/godot/keystores/debug.keystore \
      -storepass android -alias androiddebugkey -keypass android -keyalg RSA -keysize 2048 -validity 10000 \
      -dname "CN=Android Debug,O=Android,C=US" > /dev/null 2>&1 \
    && printf '[gd_resource type="EditorSettings" format=3]\n\n[resource]\nexport/android/android_sdk_path = "/opt/android"\nexport/android/java_sdk_path = "%s"\nexport/android/debug_keystore = "/root/.local/share/godot/keystores/debug.keystore"\nexport/android/debug_keystore_user = "androiddebugkey"\nexport/android/debug_keystore_pass = "android"\n' "$JAVA_HOME" \
      > /root/.config/godot/editor_settings-4.6.tres

# 3b - Modo experto: usuario sin privilegios con el que se juega un proyecto que trae codigo del autor
#      (bots y capturas). No ve /root, ni las variables del trabajador (cadena.SANDBOX).
RUN useradd --system --create-home --home-dir /home/orqsb --shell /usr/sbin/nologin orqsb \
    && chmod 700 /root

# 4 - Python: la fabrica, el SDK de RunPod y la voz local de respaldo (Piper, licencia MIT).
# rembg (MIT) + su modelo isnet-general-use, precargado: el Agente Estudio lo usa en retocar(limpiar_fondo) para quitar
# los halos de las figuras recortadas (sin el, retocar cae a un metodo por color, peor).
ENV U2NET_HOME=/opt/u2net
RUN pip3 install --no-cache-dir --break-system-packages "rembg[cpu]" \
    && python3 -c "from rembg import new_session; new_session('isnet-general-use')" \
    && ls /opt/u2net
RUN pip3 install --no-cache-dir --break-system-packages \
      pillow numpy jsonschema cryptography runpod piper-tts \
    && mkdir -p /opt/voces \
    && wget -q https://huggingface.co/rhasspy/piper-voices/resolve/main/es/es_ES/davefx/medium/es_ES-davefx-medium.onnx -O /opt/voces/es_ES-davefx-medium.onnx \
    && wget -q https://huggingface.co/rhasspy/piper-voices/resolve/main/es/es_ES/davefx/medium/es_ES-davefx-medium.onnx.json -O /opt/voces/es_ES-davefx-medium.onnx.json

# 4b - Webs, apps y automatizaciones (30 nov): navegador para el revisor y los bots de uso (Playwright + Chromium) y
#      Node 22 para el motor de flujos (el mismo .ts que corre en las Edge Functions).
RUN apt-get update && apt-get install -y --no-install-recommends libatomic1 xz-utils && rm -rf /var/lib/apt/lists/* \
    && pip3 install --no-cache-dir --break-system-packages playwright \
    && python3 -m playwright install --with-deps chromium \
    && wget -q https://nodejs.org/dist/v22.21.1/node-v22.21.1-linux-x64.tar.xz -O /tmp/node.tar.xz \
    && tar -xJf /tmp/node.tar.xz -C /opt && ln -s /opt/node-v22.21.1-linux-x64/bin/node /usr/local/bin/node \
    && rm /tmp/node.tar.xz && node --version
# 4c - Canciones: el «bot oyente» (Whisper medium, CPU) que comprueba que la letra se entiende y sincroniza el vídeo.
RUN pip3 install --no-cache-dir --break-system-packages faster-whisper reportlab \
    && python3 -c "from faster_whisper import WhisperModel; WhisperModel('medium', device='cpu', compute_type='int8')"

# 4d - Apps a Android (1 dic): @bubblewrap/core (TWA de Google) con versión fija; Gradle baja lo suyo en la primera app.
ENV BUBBLEWRAP=/opt/bubblewrap/node_modules/@bubblewrap/core
RUN mkdir -p /opt/bubblewrap && cd /opt/bubblewrap && /opt/node-v22.21.1-linux-x64/bin/npm init -y > /dev/null \
    && PATH=/opt/node-v22.21.1-linux-x64/bin:$PATH npm install --no-audit --no-fund -s @bubblewrap/core@1.28.0 \
    && node -e "require('/opt/bubblewrap/node_modules/@bubblewrap/core'); console.log('bubblewrap ok')"

# 5 - El codigo. El kit se importa una vez aqui para que cada juego arranque en segundos.
WORKDIR /app
COPY orqkit /app/orqkit
COPY fabrica /app/fabrica
COPY supabase/nube-apps/functions/_flujos /app/supabase/nube-apps/functions/_flujos
# La prueba de humo usa el handler real de las voces (con un modelo falso detras).
COPY nube/voces/handler.py /app/nube/voces/handler.py
# El plugin de AdMob baja aqui sus binarios de Android (los usan los .aab de tienda).
RUN rm -rf /app/fabrica/datos /app/fabrica/salida_prueba /app/orqkit/.godot \
    && (timeout 600 godot --headless --path /app/orqkit --import > /dev/null 2>&1 || true) \
    && rm -rf /app/orqkit/addons/admob/downloads \
    && if [ -f /app/orqkit/addons/admob/android/bin/package.gd ]; then echo "AdMob Android: listo"; \
       else echo "AVISO: AdMob Android no se pudo descargar; los juegos saldran con anuncios simulados"; fi

# 5b - Compras dentro de los juegos: plugin oficial GodotGooglePlayBilling (MIT), compilado aqui
# desde su version fija (el SDK de Android y el JDK ya estan). Si falla, los juegos salen sin tienda.
ARG BILLING_VERSION=3.3.0
RUN (wget -q https://github.com/godot-sdk-integrations/godot-google-play-billing/archive/refs/tags/${BILLING_VERSION}.tar.gz -O /tmp/gpb.tgz \
      && mkdir -p /tmp/gpb && tar -xzf /tmp/gpb.tgz -C /tmp/gpb --strip-components=1 \
      && cd /tmp/gpb && chmod +x gradlew && timeout 1200 ./gradlew assemble --no-daemon -q \
      && cp -r /tmp/gpb/addons/GodotGooglePlayBilling /app/orqkit/addons/ \
      && sed -i 's|enabled=PackedStringArray("res://addons/admob/plugin.cfg")|enabled=PackedStringArray("res://addons/admob/plugin.cfg", "res://addons/GodotGooglePlayBilling/plugin.cfg")|' /app/orqkit/project.godot \
      && echo "Compras (Google Play Billing): listo") \
    || echo "AVISO: el plugin de compras no se pudo compilar; los juegos saldran sin tienda"; \
    rm -rf /tmp/gpb /tmp/gpb.tgz /root/.gradle/caches/transforms-* || true

# 5c - Avisos en el movil: plugin NotificationScheduler (MIT, godot-mobile-plugins), version y huella fijas.
ARG NOTIF_VERSION=6.0
ARG NOTIF_SHA256=806c85eafe8f4c8aa4ee37e0ed1ab551e85db8755f8aeb1c6302092f809725a3
RUN (wget -q https://github.com/godot-mobile-plugins/godot-notification-scheduler/releases/download/v${NOTIF_VERSION}/NotificationSchedulerPlugin-Android-v${NOTIF_VERSION}.zip -O /tmp/ns.zip \
      && echo "${NOTIF_SHA256}  /tmp/ns.zip" | sha256sum -c - \
      && mkdir -p /tmp/ns && unzip -q /tmp/ns.zip -d /tmp/ns \
      && cp -r /tmp/ns/res/addons/NotificationSchedulerPlugin /tmp/ns/res/addons/GMPShared /app/orqkit/addons/ \
      && sed -i 's|"res://addons/admob/plugin.cfg"|"res://addons/admob/plugin.cfg", "res://addons/NotificationSchedulerPlugin/plugin.cfg"|' /app/orqkit/project.godot \
      && echo "Avisos (NotificationScheduler): listo") \
    || echo "AVISO: el plugin de avisos no se pudo instalar; los juegos saldran sin avisos"; \
    rm -rf /tmp/ns /tmp/ns.zip

# 6 - Prueba de humo al construir: si la cadena no funciona, la imagen no se publica.
RUN cd /app/fabrica && ORQ_SIMULADO=1 timeout 900 python3 -m pruebas.prueba_runpod

WORKDIR /app/fabrica
CMD ["python3", "-u", "runpod_handler.py"]
