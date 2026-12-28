# Multinote

App de notas local-first para Windows, con la misma base preparada para Android. React, TypeScript, Vite y Tauri 2.

## Qué hace

- **Notas:** papeles, letras y acabados propios, plantillas, etiquetas, fijar, duplicar, archivo y papelera.
- **Dibujar encima:** lápiz, pincel y borrador sobre la hoja, con su propio deshacer. Además, pegatinas que se mueven, giran y escalan.
- **Orden de capas:** cada trazo o pegatina va por delante o por detrás del texto.
- **Grupos:** varias notas juntas como cuaderno (páginas con Índice) o como pizarra (notas, conexiones, marcos y textos sueltos). En el tablero, la pizarra se resume en un Mapa. Al deshacer un grupo, sus notas vuelven al tablero. La pizarra tiene su propio deshacer (Ctrl+Z).
- **Pestañas:** varias notas y grupos abiertos a la vez, con pestañas fijadas. Se recuerdan al volver a abrir la app.
- **Escribir rápido:** `/` inserta citas, listas, divisores y más. Ctrl+F busca dentro de la nota y Ctrl+K abre los comandos.
- **Proteger y copiar estilo:** candado de solo lectura, para notas y grupos, y cuentagotas para llevar el estilo de una nota a otras.
- **Manual:** panel flotante por secciones (F1). Se abre solo la primera vez.
- **Explorador:** cajón con todas las notas y el historial de las últimas abiertas (Ctrl+O).
- **Compartir:** captura (PNG) al portapapeles o a un archivo, pliego (PDF en A4 con páginas numeradas), Markdown y copia `.json`. El `.json` es el único que conserva todos los datos. En el pliego cada página es una imagen: se ve como en la app, pero el texto no se puede seleccionar.

## Requisitos en Windows (una sola vez)

Para instalar Rust y Build Tools en otro disco, define antes las rutas y **vuelve a abrir PowerShell**:

```powershell
New-Item -ItemType Directory -Force D:\Dev
[Environment]::SetEnvironmentVariable("RUSTUP_HOME", "D:\Dev\rustup", "User")
[Environment]::SetEnvironmentVariable("CARGO_HOME", "D:\Dev\cargo", "User")
```

```powershell
winget install OpenJS.NodeJS.LTS
winget install Microsoft.VisualStudio.2022.BuildTools --override "--wait --passive --installPath D:\Dev\BuildTools --add Microsoft.VisualStudio.Workload.VCTools --includeRecommended"
winget install Rustlang.Rustup
```

Vuelve a abrir PowerShell y ejecuta `rustup default stable-msvc`.

## Probar

```powershell
npm ci
npm run dev        # en el navegador: http://localhost:1420
npm run app:dev    # en la ventana de escritorio
npm test           # pruebas de datos, filtros, pestañas, grupos, capas y PDF
```

Si PowerShell bloquea `npm` por la política de scripts, usa `npm.cmd` en su lugar.

El navegador, `app:dev` y la app instalada tienen cada uno su propia base de notas. Para pasar notas de uno a otro: menú de tres puntos, "Exportar respaldo completo" e "Importar respaldo".

## Generar el ejecutable y el instalador

```powershell
npm run app:build
```

| Salida | Ruta |
| --- | --- |
| Instalador | `src-tauri\target\release\bundle\nsis\Multinote_0.8.1_x64-setup.exe` |
| Ejecutable suelto | `src-tauri\target\release\Multinote.exe` |

La carpeta `Programa` guarda una copia del ejecutable suelto. Tras compilar, actualízala con la app cerrada:

```powershell
Copy-Item src-tauri\target\release\Multinote.exe Programa\
```

Para usar la app basta el instalador. El ejecutable suelto es el mismo programa sin instalar: abre las mismas notas.

La versión sale de `package.json`: al subirla ahí cambian la app y el instalador. No cambies `identifier` en `tauri.conf.json`, porque define la carpeta donde viven las notas.

El instalador no está firmado. En otros equipos SmartScreen puede mostrar un aviso hasta que se firme con un certificado.

## Dónde están los datos

- Notas: `%LOCALAPPDATA%\com.notaslocal.desktop`
- Respaldos automáticos: `%APPDATA%\com.notaslocal.desktop\respaldos`, uno por día de uso, los 10 últimos

**Al pasar de Notas Local a Multinote:** el instalador tiene otro nombre, así que la versión anterior no se reemplaza sola y ambas usan las mismas notas. Desinstala Notas Local **sin marcar** la casilla de borrar datos; si se marca, se pierden las notas y los respaldos.

Las notas de la 0.4 se abren sin hacer nada. Las que conservaban un color de plantilla sin retocar pasan al papel pastel equivalente; los estilos personalizados no cambian. Una copia de la 0.5 no debe importarse en la 0.4: esa versión no conoce capas ni grupos y los perdería. Del mismo modo, la 0.6 no conserva los marcos, los textos sueltos ni el candado de la 0.7.

## Lista de comprobación del instalador

**Instalar**
- [ ] El asistente está en español y no pide permisos de administrador.
- [ ] La app abre sin destello blanco y aparece en el menú Inicio.
- [ ] Abrirla dos veces trae al frente la ventana que ya estaba.

**Cerrar**
- [ ] Escribe algo, cierra enseguida y vuelve a abrir: el texto sigue ahí.
- [ ] No queda ningún proceso. Este comando no debe mostrar nada:

```powershell
Get-Process Multinote -ErrorAction SilentlyContinue
```

**Actualizar**
- [ ] Sube la versión en `package.json` y `src-tauri/Cargo.toml`, compila e instala encima. Las notas siguen ahí.
- [ ] Con la app abierta, el instalador avisa antes de cerrarla.
- [ ] Una versión anterior no se instala sobre una más nueva.

**Desinstalar** (Configuración, Aplicaciones, Multinote)
- [ ] Sin marcar la casilla de borrar datos, las notas se conservan para una reinstalación.
- [ ] **Al marcarla se borran las notas y también los respaldos automáticos.** Exporta antes un respaldo a otra carpeta.
- [ ] Ambos comandos deben responder `False`:

```powershell
Test-Path "$env:LOCALAPPDATA\Multinote\Multinote.exe"
Test-Path "HKCU:\Software\Microsoft\Windows\CurrentVersion\Uninstall\Multinote"
```

El sistema visual está en `DESIGN_SYSTEM.md`.

## Android más adelante

Con Android Studio y las variables `ANDROID_HOME` y `NDK_HOME` configuradas:

```powershell
rustup target add aarch64-linux-android armv7-linux-androideabi i686-linux-android x86_64-linux-android
npm run tauri android init
npm run tauri android build -- --apk
```

`export_file` ya acepta las direcciones `content://` que entrega Android, pero está sin probar en un dispositivo. También habrá que revisar allí el botón Atrás, el teclado en pantalla y la copia de imágenes al portapapeles.
