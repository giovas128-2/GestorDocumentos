# Reglas de Firestore para Editar, Favoritos y Papelera

> **Importante:** Las reglas de GitHub NO se aplican automáticamente en Firebase. Debes publicarlas en **Firebase Console → Firestore Database → Reglas**.

Docunormas utiliza la colección `documentos` para almacenar metadatos de archivos originales guardados en el **mismo celular**. Firestore no contiene el PDF, DOCX, XLSX ni PPTX.

## Actualiza solo el bloque `match /documentos/{documentoId}`

Dentro de `match /databases/{database}/documents`, sustituye solamente la regla existente de documentos por el bloque de abajo. **Conserva las reglas `usuarios` y cualquier otra colección.**

```javascript
match /documentos/{documentoId} {
  // Lecturas solo para el propietario.
  allow get, list: if request.auth != null
    && resource.data.usuarioId == request.auth.uid;

  // Mantiene el registro de archivos propios desde la app.
  allow create: if request.auth != null
    && request.resource.data.usuarioId == request.auth.uid;

  // Se permiten cambios solo en metadatos y estado de la papelera.
  // Nunca se puede cambiar usuarioId, tipo, nombreLocal o ubicación.
  allow update: if request.auth != null
    && resource.data.usuarioId == request.auth.uid
    && request.resource.data.usuarioId == resource.data.usuarioId
    && request.resource.data.diff(resource.data).affectedKeys()
      .hasOnly([
        'nombre',
        'categoria',
        'descripcion',
        'favorito',
        'actualizadoEn',
        'eliminado',
        'eliminadoEn'
      ])
    && request.resource.data.nombre is string
    && request.resource.data.nombre.size() > 0
    && request.resource.data.nombre.size() <= 130
    && request.resource.data.categoria in ['Trabajo', 'Personal', 'Escolar']
    && request.resource.data.get('descripcion', '') is string
    && request.resource.data.get('descripcion', '').size() <= 500
    && request.resource.data.get('favorito', false) is bool
    && request.resource.data.get('eliminado', false) is bool
    && (
      request.resource.data.get('eliminado', false) == false
      || request.resource.data.get('eliminadoEn', null) is timestamp
    )
    && request.resource.data.get('actualizadoEn', request.time) is timestamp;

  // Solo se permite borrar definitivamente un documento del propietario
  // si previamente se movió a la papelera.
  allow delete: if request.auth != null
    && resource.data.usuarioId == request.auth.uid
    && resource.data.get('eliminado', false) == true;
}
```

## Publicación y prueba

1. En Firebase Console → Firestore Database → Reglas, actualiza únicamente el bloque `documentos`.
2. Comprueba que el bloque `usuarios` sigue ahí.
3. Presiona **Publicar**.
4. Inicia sesión en Docunormas y prueba mover un archivo a la papelera, restaurarlo, marcarlo como favorito y editar su nombre.
5. Después, **con un archivo de prueba que puedas perder**, prueba la eliminación definitiva.

Los documentos anteriores que no tengan `eliminado` se consideran activos; la aplicación trata `favorito` ausente como `false`. Al enviar un documento a la papelera se registra `eliminado = true` y `eliminadoEn` con un tiempo de Firestore; al restaurarlo se marca como activo y se quita la fecha de eliminación.

La **eliminación automática después de 30 días todavía NO está implementada**. Hasta entonces, los elementos permanecen en la papelera salvo que el usuario los elimine manualmente. Esto evita prometer una tarea automática sin un proceso de limpieza programado.

### Particularidad del almacenamiento local

Al eliminar definitivamente, primero se elimina el registro en Firestore y después se intenta borrar el archivo del **celular actual**. Si la copia local ya no existe, o falla su limpieza, puede quedar información o un archivo sin sincronizar. **No hay sincronización de archivos entre dispositivos.** No pruebes la eliminación definitiva con tu única copia importante.

Documentación de reglas y validación de campos: https://firebase.google.com/docs/firestore/security/rules-fields

---

## Reglas adicionales para editar el perfil de usuario

La pantalla **Perfil** ya puede leer `usuarios/{uid}` con las reglas existentes. Para que la pantalla **Editar perfil** pueda cambiar `nombreCompleto` y `matricula`, debes actualizar **solo** el bloque `match /usuarios/{uid}` dentro de `match /databases/{database}/documents`:

```javascript
match /usuarios/{uid} {
  allow get: if request.auth != null
    && request.auth.uid == uid;

  allow create: if request.auth != null
    && request.auth.uid == uid
    && request.resource.data.uid == uid
    && request.resource.data.correo == request.auth.token.email;

  // Un usuario puede cambiar únicamente su nombre y matrícula.
  // La app no modifica el correo de Authentication ni el UID.
  allow update: if request.auth != null
    && request.auth.uid == uid
    && resource.data.uid == uid
    && request.resource.data.uid == uid
    && resource.data.correo == request.auth.token.email
    && request.resource.data.correo == resource.data.correo
    && request.resource.data.diff(resource.data).affectedKeys()
      .hasOnly(['nombreCompleto', 'matricula', 'actualizadoEn'])
    && request.resource.data.nombreCompleto is string
    && request.resource.data.nombreCompleto.size() >= 2
    && request.resource.data.nombreCompleto.size() <= 100
    && request.resource.data.matricula is string
    && request.resource.data.matricula.size() >= 1
    && request.resource.data.matricula.size() <= 30
    && request.resource.data.get('actualizadoEn', request.time) is timestamp;

  allow list, delete: if false;
}
```

**No borres las reglas de `documentos` ni las demás colecciones.** Si tus reglas publicadas ya son distintas de estas, conserva los permisos que necesites antes de integrar el nuevo bloque.

Prueba en este orden:

1. En la app abre **Perfil**, confirma tu nombre, matrícula y correo.
2. Pulsa **Editar perfil** y cambia únicamente el nombre o la matrícula.
3. Comprueba en **Firebase Console → Firestore → usuarios → tu UID** que los campos se actualizaron.
4. Regresa a Perfil y verifica que los datos aparezcan correctamente.
5. Prueba **Cambiar contraseña**; debe enviar un correo de recuperación sin modificar los demás datos del usuario.

La opción `Cambiar contraseña` utiliza **Firebase Authentication**; no requiere modificar las reglas de Firestore. La contraseña nunca se escribe ni se guarda en la colección `usuarios`.

Almacenamiento: los archivos originales continúan en el **celular**, mientras que la información del perfil y documentos permanece en Firestore.
