# Preparar APK de Docunormas (Android)

Esta guía utiliza **Expo SDK 58** y **EAS Build**. El archivo `eas.json` en la raíz ya contiene el perfil `preview` con `distribution: "internal"`, `developmentClient: false` y `android.buildType: "apk"`.

## 1. Verificar código y guardar cambios locales

Abre PowerShell dentro del proyecto:

```powershell
cd C:\Users\Giovas128\Downloads\androidApps\app2
git status
git pull origin main
npx tsc --noEmit
```

Si `git pull` da error por archivos locales, conserva los cambios y resuelve el conflicto antes de continuar.

## 2. Iniciar sesión en Expo

Si EAS CLI no está instalado, instálalo:

```powershell
npm install --global eas-cli
```

Inicia sesión con una cuenta de Expo:

```powershell
eas login
```

## 3. Generar el APK de prueba / entrega

```powershell
eas build --platform android --profile preview
```

La primera vez, EAS puede solicitar:

- Vincular el proyecto a tu cuenta de Expo.
- Definir el identificador único de Android (`android.package`, por ejemplo `com.giovas128.docunormas` si está disponible y te pertenece). Procura usar **siempre el mismo identificador** en futuras versiones.
- Crear las credenciales de firma de Android; puedes permitir que EAS gestione la llave.

**No debes ejecutar `npx expo start` para usar el APK instalado**. La aplicación seguirá necesitando Internet para comunicarse con Firebase.

> Este archivo `eas.json` prepara la compilación, pero **no genera el APK por sí mismo**. Debes ejecutar el comando de compilación en tu cuenta de Expo y obtener el archivo o el enlace de EAS cuando haya terminado.

## 4. Instalar y probar el APK

1. Abre en el celular el enlace de descarga que proporciona Expo al concluir la compilación.
2. Descarga el APK e instálalo; Android puede pedir autorización para instalar desde esa fuente.
3. Abre Docunormas sin depender de Metro o de tu computadora.
4. Verifica inicio de sesión, consulta de documentos, subida, apertura, favoritos, papelera, edición, Guardar copia, perfil y cerrar sesión.

## ¡IMPORTANTE! Los documentos originales son **locales**

**Antes de desinstalar o sustituir la app actual, exporta una copia de cualquier documento importante usando «Guardar copia».**

Firestore solo contiene **metadatos**; los PDF/DOCX/XLSX/PPTX originales se encuentran en el almacenamiento privado de la aplicación de Android.

- Desinstalar la app puede eliminar los archivos locales originales.
- Si el APK usa un identificador de aplicación diferente, tendrá otro almacenamiento privado y no podrá abrir los archivos guardados por la app anterior, aunque el usuario inicie sesión con la misma cuenta.
- Si el APK tiene una firma distinta de una instalación anterior con el mismo identificador, Android puede impedir actualizar encima. **No desinstales para intentar resolverlo hasta exportar las copias importantes.**
- No hay sincronización de contenido de archivos entre celulares. Para una prueba nueva, utiliza archivos de prueba o vuelve a importarlos.

## Estado de la configuración

- Nombre visible: **Docunormas**.
- `slug` y `scheme`: se mantienen como `app2` para no modificar la configuración de enrutamiento/enlaces existente.
- `android.package`: no está fijado todavía; se define al configurar el primer build en EAS.
- Icono: se utiliza el archivo que está indicado en `app.json`, `./assets/images/icon.png`; comprueba visualmente que sea el icono final deseado.
- `preview`: genera **APK instalable** para pruebas y entrega directa.
- `production`: mantiene la configuración general para un posible lanzamiento futuro, donde puede utilizarse AAB para Play Store.

Documentación oficial de Expo:
- APK: https://docs.expo.dev/build-reference/apk/
- EAS: https://docs.expo.dev/build/setup/
- Configuración de compilación: https://docs.expo.dev/build-reference/build-configuration/
