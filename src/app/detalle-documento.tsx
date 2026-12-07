import { Directory, File, Paths } from "expo-file-system";
import * as FileSystemLegacy from "expo-file-system/legacy";
import * as Sharing from "expo-sharing";
import { useLocalSearchParams, useRouter } from "expo-router";
import { doc, onSnapshot, updateDoc } from "firebase/firestore";
import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { auth, db } from "../services/firebase";

type Documento = {
  id: string;
  usuarioId: string;
  nombre: string;
  nombreLocal: string;
  tipo: string;
  categoria: string;
  tamanoBytes: number;
  fecha: number;
  descripcion: string;
  favorito: boolean;
};

const TIPOS: Record<string, string> = {
  PDF: "application/pdf",
  DOCX: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  XLSX: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  PPTX: "application/vnd.openxmlformats-officedocument.presentationml.presentation",
};

export default function DetalleDocumento() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const [documento, setDocumento] = useState<Documento | null>(null);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState("");
  const [cambiandoFavorito, setCambiandoFavorito] = useState(false);
  const [exportando, setExportando] = useState(false);

  useEffect(() => {
    const usuario = auth.currentUser;
    if (!usuario || !id || Array.isArray(id)) {
      setError("No se encontró el documento o la sesión.");
      setCargando(false);
      return;
    }

    const cancelar = onSnapshot(
      doc(db, "documentos", id),
      (registro) => {
        if (!registro.exists()) {
          setDocumento(null);
          setError("Este documento ya no está disponible.");
        } else {
          const datos = registro.data();
          if (datos.usuarioId !== usuario.uid) {
            setDocumento(null);
            setError("No tienes permiso para consultar este documento.");
          } else if (datos.eliminado === true) {
            setDocumento(null);
            setError("El documento está en la papelera. Puedes restaurarlo desde allí.");
          } else {
            setDocumento({
              id: registro.id,
              usuarioId: datos.usuarioId,
              nombre: datos.nombre ?? "Sin nombre",
              nombreLocal: datos.nombreLocal ?? "",
              tipo: String(datos.tipo ?? "").toUpperCase(),
              categoria: datos.categoria ?? "Sin categoría",
              tamanoBytes: datos.tamanoBytes ?? 0,
              fecha: datos.creadoEn?.toMillis?.() ?? 0,
              descripcion: datos.descripcion ?? "",
              favorito: datos.favorito === true,
            });
            setError("");
          }
        }
        setCargando(false);
      },
      (err) => {
        console.warn("Error al consultar detalle:", err.code);
        setError("No se pudo cargar el detalle del documento.");
        setCargando(false);
      }
    );

    return cancelar;
  }, [id]);

  const obtenerArchivo = () => {
    const usuario = auth.currentUser;
    if (!documento || !usuario || documento.usuarioId !== usuario.uid) {
      Alert.alert("Sesión requerida", "Inicia sesión para abrir este archivo.");
      return null;
    }

    const tipo = documento.tipo;
    const nombreEsperado = `${documento.id}.${tipo.toLowerCase()}`;
    if (!TIPOS[tipo] || documento.nombreLocal !== nombreEsperado) {
      Alert.alert("No disponible", "Este documento no tiene una copia local válida.");
      return null;
    }

    const carpeta = new Directory(Paths.document, "docunormas", usuario.uid);
    const archivo = new File(carpeta, nombreEsperado);
    if (!archivo.exists) {
      Alert.alert(
        "Archivo no encontrado",
        "Los datos están en Firebase, pero el documento original no está en este celular."
      );
      return null;
    }
    return archivo;
  };

  const compartir = async () => {
    const archivo = obtenerArchivo();
    if (!archivo || !documento) return;
    try {
      if (!(await Sharing.isAvailableAsync())) {
        Alert.alert("No disponible", "No se puede compartir desde este dispositivo.");
        return;
      }
      await Sharing.shareAsync(archivo.uri, {
        mimeType: TIPOS[documento.tipo],
        dialogTitle: "Compartir documento",
      });
    } catch (error) {
      console.warn("Error al compartir archivo:", error);
      Alert.alert("Error", "No se pudo compartir el documento.");
    }
  };

  const abrir = async () => {
    const archivo = obtenerArchivo();
    if (!archivo || !documento) return;
    const mimeType = TIPOS[documento.tipo];

    try {
      if (await archivo.canPreview({ mimeType })) {
        try {
          await archivo.preview({ title: documento.nombre, mimeType });
          return;
        } catch (error) {
          console.warn("Visor no disponible; se intentará compartir:", error);
        }
      }
      await compartir();
    } catch (error) {
      console.warn("Error al abrir archivo:", error);
      Alert.alert("Error", "No se pudo abrir el documento.");
    }
  };

  const guardarCopia = async () => {
    if (exportando || !documento) return;
    const archivo = obtenerArchivo();
    if (!archivo) return;

    try {
      setExportando(true);
      const mimeType = TIPOS[documento.tipo];

      if (Platform.OS === "android") {
        // Android permite elegir una carpeta externa mediante Storage Access Framework.
        const permisos =
          await FileSystemLegacy.StorageAccessFramework.requestDirectoryPermissionsAsync();
        if (!permisos.granted) return;

        // createFileAsync espera el nombre sin extensión y agrega la del MIME.
        const extension = "." + documento.tipo.toLowerCase();
        const nombreSinExtension = documento.nombre.toLowerCase().endsWith(extension)
          ? documento.nombre.slice(0, -extension.length)
          : documento.nombre;
        const nombreSeguro = nombreSinExtension
          .replace(/[\\/:*?"<>|\u0000-\u001f]/g, "_")
          .trim()
          .slice(0, 100) || "Documento";

        // Leer primero evita crear una copia vacía si el archivo original falla.
        const contenido = await archivo.base64();
        const destinoUri = await FileSystemLegacy.StorageAccessFramework.createFileAsync(
          permisos.directoryUri,
          nombreSeguro,
          mimeType,
        );

        try {
          await FileSystemLegacy.writeAsStringAsync(destinoUri, contenido, {
            encoding: FileSystemLegacy.EncodingType.Base64,
          });
        } catch (error) {
          // Solo limpiar la copia nueva; jamás borrar el archivo original.
          try {
            await FileSystemLegacy.deleteAsync(destinoUri, { idempotent: true });
          } catch (limpiezaError) {
            console.warn("No se pudo limpiar la exportación incompleta:", limpiezaError);
          }
          throw error;
        }

        Alert.alert(
          "Copia guardada",
          "Se guardó una copia en la carpeta seleccionada. El original permanece en Docunormas.",
        );
      } else if (await Sharing.isAvailableAsync()) {
        // En iOS, el menú del sistema ofrece Guardar en Archivos.
        await Sharing.shareAsync(archivo.uri, {
          mimeType,
          dialogTitle: "Guardar copia del documento",
        });
      } else {
        Alert.alert("No disponible", "No se puede exportar desde este dispositivo.");
      }
    } catch (error) {
      console.warn("Error al guardar copia:", error);
      Alert.alert(
        "No se pudo guardar la copia",
        "Comprueba los permisos de la carpeta y el espacio disponible en el celular.",
      );
    } finally {
      setExportando(false);
    }
  };

  const cambiarFavorito = async () => {
    if (!documento || !auth.currentUser || cambiandoFavorito) return;
    try {
      setCambiandoFavorito(true);
      await updateDoc(doc(db, "documentos", documento.id), {
        favorito: !documento.favorito,
      });
    } catch (error: any) {
      Alert.alert(
        "No se pudo actualizar",
        error?.code === "permission-denied"
          ? "Revisa las reglas de actualización de Firestore."
          : "Comprueba tu conexión e inténtalo de nuevo.",
      );
    } finally {
      setCambiandoFavorito(false);
    }
  };

  const avisoPendiente = (accion: string) =>
    Alert.alert(accion, "Esta función se habilitará en una siguiente etapa.");

  const tamano = (bytes: number) =>
    bytes < 1024
      ? `${bytes} B`
      : bytes < 1024 * 1024
        ? `${(bytes / 1024).toFixed(1)} KB`
        : `${(bytes / (1024 * 1024)).toFixed(1)} MB`;

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <Pressable onPress={() => router.back()} hitSlop={12}>
          <Text style={styles.flecha}>‹</Text>
        </Pressable>
        <Text style={styles.titulo}>Detalle del documento</Text>
      </View>

      <ScrollView style={styles.scroll} contentContainerStyle={styles.contenido}>
        {cargando ? (
          <ActivityIndicator color="#21A7AB" size="large" style={styles.cargando} />
        ) : error || !documento ? (
          <View style={styles.aviso}>
            <Text style={styles.error}>{error || "Documento no disponible."}</Text>
            <Pressable onPress={() => router.back()}>
              <Text style={styles.enlace}>Volver a mis documentos</Text>
            </Pressable>
          </View>
        ) : (
          <>
            <View style={styles.archivo}>
              <Text style={styles.tipo}>▣ {documento.tipo || "ARCHIVO"}</Text>
              <Text style={styles.nombre}>{documento.nombre}</Text>
            </View>

            <View style={styles.tarjeta}>
              <Text style={styles.dato}>
                Creado: {documento.fecha
                  ? new Date(documento.fecha).toLocaleDateString("es-MX")
                  : "Fecha no disponible"}
              </Text>
              <Text style={styles.secundario}>
                Propietario: {auth.currentUser?.email ?? "Usuario"}
              </Text>
            </View>

            <View style={styles.tarjeta}>
              <Text style={styles.dato}>Categoría: {documento.categoria}</Text>
              <Text style={styles.secundario}>
                Tamaño: {tamano(documento.tamanoBytes)}
              </Text>
              {documento.descripcion ? (
                <Text style={styles.secundario}>
                  Descripción: {documento.descripcion}
                </Text>
              ) : null}
            </View>

            <Pressable style={styles.boton} onPress={abrir}>
              <Text style={styles.botonTexto}>ABRIR / VISTA PREVIA</Text>
            </Pressable>

            <View style={styles.acciones}>
              <Pressable onPress={compartir}>
                <Text style={styles.enlace}>Compartir</Text>
              </Pressable>
              <Text style={styles.separador}>·</Text>
              <Pressable onPress={guardarCopia} disabled={exportando}>
                <Text style={[styles.enlace, exportando && styles.accionDeshabilitada]}>
                  {exportando ? "Guardando..." : "Guardar copia"}
                </Text>
              </Pressable>
              <Text style={styles.separador}>·</Text>
              <Pressable
                onPress={() =>
                  router.push({
                    pathname: "/editar-documento",
                    params: { id: documento.id },
                  })
                }
              >
                <Text style={styles.enlace}>Editar</Text>
              </Pressable>
              <Text style={styles.separador}>·</Text>
              <Pressable
                onPress={() =>
                  router.push({
                    pathname: "/confirmar-eliminar",
                    params: { id: documento.id },
                  })
                }
              >
                <Text style={styles.enlace}>Eliminar</Text>
              </Pressable>
            </View>
            <Pressable
              style={styles.favoritoBoton}
              onPress={cambiarFavorito}
              disabled={cambiandoFavorito}
            >
              <Text style={styles.favoritoTexto}>
                {cambiandoFavorito
                  ? "Actualizando..."
                  : documento.favorito ? "★ Quitar de favoritos" : "☆ Añadir a favoritos"}
              </Text>
            </Pressable>
            <Text style={styles.nota}>
              Archivo original guardado en este celular; información en Firebase.
            </Text>
          </>
        )}
      </ScrollView>

      <View style={styles.navegacion}>
        <Pressable style={styles.tab} onPress={() => router.replace("/inicio")}>
          <Text style={styles.tabIcono}>⌂</Text>
          <Text style={styles.tabTexto}>Inicio</Text>
        </Pressable>
        <Pressable style={styles.tab} onPress={() => router.replace("/mis-documentos")}>
          <Text style={styles.tabIcono}>▣</Text>
          <Text style={[styles.tabTexto, styles.activo]}>Docs</Text>
        </Pressable>
        <Pressable style={styles.tab} onPress={() => router.push("/subir-documento")}>
          <View style={styles.subir}>
            <Text style={styles.mas}>+</Text>
          </View>
          <Text style={styles.tabTexto}>Subir</Text>
        </Pressable>
        <Pressable style={styles.tab} onPress={() => router.push("/favoritos")}>
          <Text style={styles.tabIcono}>★</Text>
          <Text style={styles.tabTexto}>Favoritos</Text>
        </Pressable>
        <Pressable style={styles.tab} onPress={() => router.push("/perfil")}>
          <Text style={styles.tabIcono}>●</Text>
          <Text style={styles.tabTexto}>Perfil</Text>
        </Pressable>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#FFFFFF" },
  header: {
    height: 80, backgroundColor: "#E5F8F8", flexDirection: "row",
    alignItems: "center", paddingHorizontal: 22, gap: 20,
  },
  flecha: { fontSize: 34, color: "#253247" },
  titulo: { fontSize: 21, fontWeight: "bold", color: "#253247" },
  scroll: { flex: 1 },
  contenido: { paddingHorizontal: 22, paddingTop: 22, paddingBottom: 45 },
  cargando: { marginTop: 70 },
  aviso: { paddingTop: 55, alignItems: "center" },
  error: { color: "#B34263", fontSize: 15, textAlign: "center" },
  archivo: {
    backgroundColor: "#EDF8F8", borderWidth: 2, borderColor: "#21A7AB",
    borderRadius: 12, alignItems: "center", padding: 24, marginBottom: 18,
  },
  tipo: { fontSize: 22, fontWeight: "bold", color: "#253247" },
  nombre: { fontSize: 15, color: "#253247", textAlign: "center", marginTop: 12 },
  tarjeta: {
    borderWidth: 1.5, borderColor: "#DC6485", backgroundColor: "#FFF2F5",
    borderRadius: 12, padding: 15, marginBottom: 15,
  },
  dato: { fontSize: 17, color: "#253247" },
  secundario: { fontSize: 13, color: "#7B8290", marginTop: 5 },
  boton: {
    backgroundColor: "#21A7AB", height: 53, borderRadius: 10,
    alignItems: "center", justifyContent: "center", marginTop: 10,
  },
  botonTexto: { color: "#FFFFFF", fontSize: 15, fontWeight: "bold" },
  acciones: {
    flexDirection: "row", flexWrap: "wrap",
    justifyContent: "center", alignItems: "center", columnGap: 7,
    rowGap: 8, marginTop: 16,
  },
  separador: { color: "#7B8290" },
  enlace: { fontSize: 13, fontWeight: "bold", color: "#168B91" },
  accionDeshabilitada: { opacity: 0.6 },
  favoritoBoton: {
    marginTop: 23, paddingVertical: 11, borderRadius: 10,
    backgroundColor: "#FFF2F5", borderWidth: 1, borderColor: "#DC6485",
    alignItems: "center",
  },
  favoritoTexto: { color: "#168B91", fontSize: 14, fontWeight: "bold" },
  nota: { color: "#7B8290", fontSize: 12, textAlign: "center", marginTop: 27 },
  navegacion: {
    height: 70, backgroundColor: "#F2FAFA", flexDirection: "row",
    borderTopWidth: 1, borderColor: "#E5E9EB",
  },
  tab: { flex: 1, justifyContent: "center", alignItems: "center" },
  tabIcono: { fontSize: 22, color: "#253247" },
  tabTexto: { fontSize: 11, color: "#687386", marginTop: 2 },
  activo: { color: "#168B91", fontWeight: "bold" },
  subir: {
    width: 34, height: 34, borderRadius: 17, backgroundColor: "#21A7AB",
    justifyContent: "center", alignItems: "center",
  },
  mas: { color: "#FFFFFF", fontSize: 26 },
});
