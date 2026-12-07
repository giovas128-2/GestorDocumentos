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
