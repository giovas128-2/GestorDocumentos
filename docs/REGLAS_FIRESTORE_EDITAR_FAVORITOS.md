# Reglas de Firestore para editar documentos y favoritos

> Estas reglas **NO se aplican automáticamente** por estar en GitHub. Hay que publicarlas manualmente en Firebase Console → Firestore Database → Reglas.

La colección `documentos` ya existe y los archivos originales permanecen **solo en el celular**. Firebase guarda únicamente sus metadatos.

## Si ya tienes la regla de documentos que hemos utilizado

Dentro de `match /databases/{database}/documents`, sustituye **solo** el bloque actual `match /documentos/{documentoId}` por este:

```javascript
match /documentos/{documentoId} {
  // Cada usuario solo puede consultar sus propios documentos.
  allow get, list: if request.auth != null
    && resource.data.usuarioId == request.auth.uid;

  // Conserva la creación que utiliza la aplicación.
  allow create: if request.auth != null
    && request.resource.data.usuarioId == request.auth.uid;

  // Solo metadatos modificables. No se permite reemplazar el dueño
  // ni cambiar el nombreLocal, el tipo o la ubicación del archivo.
  allow update: if request.auth != null
    && resource.data.usuarioId == request.auth.uid
    && request.resource.data.usuarioId == resource.data.usuarioId
    && request.resource.data.diff(resource.data).affectedKeys()
      .hasOnly(['nombre', 'categoria', 'descripcion', 'favorito', 'actualizadoEn'])
    && request.resource.data.nombre is string
    && request.resource.data.nombre.size() > 0
    && request.resource.data.nombre.size() <= 130
    && request.resource.data.categoria in ['Trabajo', 'Personal', 'Escolar']
    && request.resource.data.get('descripcion', '') is string
    && request.resource.data.get('descripcion', '').size() <= 500
    && request.resource.data.get('favorito', false) is bool
    && request.resource.data.get('actualizadoEn', request.time) is timestamp;

  // Eliminación se implementará más adelante con papelera.
  allow delete: if false;
}
```

**No borres el bloque de reglas `usuarios`.** Si tienes más colecciones, conserva también sus reglas. Si tus reglas actuales no coinciden con este ejemplo, revisa cómo integrarlas antes de publicar.

1. Abre Firebase Console → Firestore Database → Reglas.
2. En el nivel de `match /databases/{database}/documents`, actualiza solo el bloque `documentos` con el contenido anterior.
3. Presiona **Publicar**.
4. Prueba agregar y quitar favoritos, y cambiar nombre/categoría/descripcion. Verifica que los datos cambien en Firestore.

La restricción `affectedKeys().hasOnly(...)` sigue la documentación oficial de Firebase para controlar qué campos se pueden actualizar:
https://firebase.google.com/docs/firestore/security/rules-fields

Si aparece `permission-denied`, confirma que publicaste las reglas y que el documento tiene `usuarioId` igual a tu usuario de Firebase Authentication.

## Archivos locales

El botón **Editar** cambia el **nombre visible** y los metadatos en Firestore. No modifica el contenido del PDF/DOCX/XLSX/PPTX ni mueve el archivo. El archivo original solo se puede abrir desde el dispositivo en que se guardó.
