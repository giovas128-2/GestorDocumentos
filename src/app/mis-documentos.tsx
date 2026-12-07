import { useLocalSearchParams, useRouter } from "expo-router";
import { Directory, File, Paths } from "expo-file-system";
import * as Sharing from "expo-sharing";
import { collection, doc, onSnapshot, query, updateDoc, where } from "firebase/firestore";
import { useEffect, useState } from "react";
import {
    ActivityIndicator,
    Alert,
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
  nombre: string;
  tipo: string;
  tamanoBytes: number;
  fecha: number;
  nombreLocal: string;
  favorito: boolean;
  categoria: string;
};

export default function MisDocumentos() {
  const router = useRouter();
  const { categoria: categoriaParametro } = useLocalSearchParams<{ categoria?: string }>();
  const filtroCategoria = typeof categoriaParametro === "string" &&
    ["Trabajo", "Personal", "Escolar"].includes(categoriaParametro)
      ? categoriaParametro
      : "";

  const [documentos, setDocumentos] = useState<Documento[]>([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState("");
  const [orden, setOrden] = useState<"fecha" | "nombre">("fecha");
  const [actualizandoFavorito, setActualizandoFavorito] = useState<string | null>(null);

  useEffect(() => {
    const uid = auth.currentUser?.uid;

    if (!uid) {
      setError("No hay una sesión activa.");
      setCargando(false);
      return;
    }

    const consulta = query(
      collection(db, "documentos"),
      where("usuarioId", "==", uid),
    );

    const cancelar = onSnapshot(
      consulta,
      (resultado) => {
        const archivos: Documento[] = resultado.docs
          .filter((registro) => registro.data().eliminado !== true)
          .map((registro) => {
          const datos = registro.data();

          return {
            id: registro.id,
            nombre: datos.nombre ?? "Sin nombre",
            tipo: datos.tipo ?? "ARCHIVO",
            tamanoBytes: datos.tamanoBytes ?? 0,
            fecha: datos.creadoEn?.toMillis?.() ?? 0,
            nombreLocal: datos.nombreLocal ?? "",
            favorito: datos.favorito === true,
            categoria: String(datos.categoria ?? "Sin categoría"),
          };
        });

        setDocumentos(archivos);
        setError("");
        setCargando(false);
      },
      (err) => {
        console.error("Error al consultar documentos:", err);
        setError("No se pudieron cargar los documentos.");
        setCargando(false);
      },
    );

    return cancelar;
  }, []);

  const ordenados = documentos
    .filter((item) => !filtroCategoria || item.categoria === filtroCategoria)
    .sort((a, b) =>
      orden === "fecha" ? b.fecha - a.fecha : a.nombre.localeCompare(b.nombre)
    );

  const formatoTamano = (bytes: number) => {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;

    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  };

  const proximamente = (funcion: string) => {
    Alert.alert(funcion, "Implementaremos esta función próximamente.");
  };

  const cambiarFavorito = async (documento: Documento) => {
    if (!auth.currentUser || actualizandoFavorito) return;
    try {
      setActualizandoFavorito(documento.id);
      await updateDoc(doc(db, "documentos", documento.id), {
        favorito: !documento.favorito,
      });
    } catch (error: any) {
      Alert.alert(
        "No se pudo cambiar el favorito",
        error?.code === "permission-denied"
          ? "Revisa las reglas de actualización de Firestore."
          : "Revisa tu conexión e inténtalo nuevamente.",
      );
    } finally {
      setActualizandoFavorito(null);
    }
  };

  // Los archivos originales solo existen en el dispositivo donde se guardaron.
  const abrirDocumento = async (documento: Documento) => {
    const usuario = auth.currentUser;
    if (!usuario) {
      Alert.alert("Sesión requerida", "Inicia sesión para abrir tus archivos.");
      return;
    }

    const extension = documento.tipo.toLowerCase();
    const tipos: Record<string, string> = {
      pdf: "application/pdf",
      docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      pptx: "application/vnd.openxmlformats-officedocument.presentationml.presentation",
    };

    // Solo se permite abrir el nombre local generado por nuestra app.
    const nombreEsperado = `${documento.id}.${extension}`;
    if (!tipos[extension] || documento.nombreLocal !== nombreEsperado) {
      Alert.alert("Archivo no disponible", "El documento no tiene una copia local válida.");
      return;
    }

    const carpeta = new Directory(Paths.document, "docunormas", usuario.uid);
    const archivo = new File(carpeta, nombreEsperado);

    if (!archivo.exists) {
      Alert.alert(
        "Archivo no encontrado",
        "Sus datos están en Firebase, pero el archivo original no está en este celular.",
      );
      return;
    }

    const mimeType = tipos[extension];

    try {
      // Android usa una aplicación instalada compatible con el formato.
      if (await archivo.canPreview({ mimeType })) {
        try {
          await archivo.preview({ title: documento.nombre, mimeType });
          return;
        } catch (error) {
          console.warn("No se pudo previsualizar; se intentará compartir:", error);
        }
      }

      // Si no hay visor directo, ofrecer las aplicaciones disponibles.
      if (await Sharing.isAvailableAsync()) {
        await Sharing.shareAsync(archivo.uri, {
          mimeType,
          dialogTitle: "Abrir o compartir documento",
        });
      } else {
        Alert.alert("Sin visor disponible", "Instala una aplicación compatible con este archivo.");
      }
    } catch (error) {
      console.warn("No se pudo abrir el archivo local:", error);
      Alert.alert("Error", "No se pudo abrir o compartir el documento.");
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <Pressable onPress={() => router.back()}>
          <Text style={styles.flecha}>‹</Text>
        </Pressable>

        <Text style={styles.titulo}>Mis documentos</Text>
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.contenido}
      >
        {filtroCategoria ? (
          <View style={styles.filtroActivo}>
            <Text style={styles.filtroTexto}>Categoría: {filtroCategoria}</Text>
            <Pressable onPress={() => router.replace("/mis-documentos")}>
              <Text style={styles.quitarFiltro}>Ver todos ×</Text>
            </Pressable>
          </View>
        ) : null}
        <Pressable
          style={styles.accesoPapelera}
          onPress={() => router.push("/papelera")}
        >
          <Text style={styles.accesoPapeleraTexto}>♻  Abrir papelera ›</Text>
        </Pressable>
        <Pressable
          onPress={() => setOrden(orden === "fecha" ? "nombre" : "fecha")}
        >
          <Text style={styles.orden}>
            Ordenar: {orden === "fecha" ? "Fecha" : "Nombre"} ▼
          </Text>
        </Pressable>

        {cargando ? (
          <ActivityIndicator
            size="large"
            color="#21A7AB"
            style={{ marginTop: 50 }}
          />
        ) : error ? (
          <Text style={styles.mensaje}>{error}</Text>
        ) : ordenados.length === 0 ? (
          <View style={styles.vacio}>
            <Text style={styles.iconoVacio}>▤</Text>
            <Text style={styles.textoVacio}>
              {filtroCategoria ? "No hay documentos en esta categoría" : "Todavía no tienes documentos"}
            </Text>
            <Text style={styles.subtexto}>
              Tus archivos aparecerán aquí cuando los subas.
            </Text>
          </View>
        ) : (
          ordenados.map((documento) => (
            <View key={documento.id} style={styles.tarjeta}>
              <Pressable
                style={styles.info}
                onPress={() =>
                  router.push({
                    pathname: "/detalle-documento",
                    params: { id: documento.id },
                  })
                }
              >
                <Text style={styles.nombre} numberOfLines={1}>
                  {documento.nombre}
                </Text>

                <Text style={styles.detalle}>
                  {documento.tipo.toUpperCase()} ·{" "}
                  {formatoTamano(documento.tamanoBytes)}
                </Text>
                <Text style={styles.verDetalle}>Ver detalles ›</Text>
              </Pressable>

              <Pressable onPress={() => abrirDocumento(documento)}>
                <Text style={styles.accion}>Abrir ›</Text>
              </Pressable>

              <Pressable
                hitSlop={10}
                disabled={actualizandoFavorito !== null}
                onPress={() => cambiarFavorito(documento)}
              >
                <Text style={styles.estrella}>
                  {actualizandoFavorito === documento.id
                    ? "…"
                    : documento.favorito ? "★" : "☆"}
                </Text>
              </Pressable>
            </View>
          ))
        )}
      </ScrollView>

      <View style={styles.navegacion}>
        {[
          { nombre: "Inicio", icono: "⌂" },
          { nombre: "Docs", icono: "▣" },
          { nombre: "Subir", icono: "+" },
          { nombre: "Favoritos", icono: "★" },
          { nombre: "Perfil", icono: "●" },
        ].map((item) => (
          <Pressable
            key={item.nombre}
            style={styles.tab}
            onPress={() => {
              if (item.nombre === "Inicio") {
                router.replace("/inicio");
              } else if (item.nombre === "Subir") {
                router.push("/subir-documento");
              } else if (item.nombre === "Favoritos") {
                router.push("/favoritos");
              } else if (item.nombre === "Perfil") {
                router.push("/perfil");
              } else if (item.nombre !== "Docs") {
                proximamente(item.nombre);
              }
            }}
          >
            <View
              style={[
                styles.iconoTab,
                item.nombre === "Subir" && styles.iconoSubir,
              ]}
            >
              <Text
                style={[
                  styles.simbolo,
                  item.nombre === "Subir" && styles.simboloSubir,
                ]}
              >
                {item.icono}
              </Text>
            </View>

            <Text
              style={[
                styles.nombreTab,
                item.nombre === "Docs" && styles.activo,
              ]}
            >
              {item.nombre}
            </Text>
          </Pressable>
        ))}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#FFFFFF",
  },
  header: {
    height: 80,
    backgroundColor: "#E5F8F8",
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 22,
    gap: 20,
  },
  flecha: {
    fontSize: 34,
    color: "#253247",
  },
  titulo: {
    fontSize: 22,
    fontWeight: "bold",
    color: "#253247",
  },
  scroll: {
    flex: 1,
  },
  contenido: {
    paddingHorizontal: 22,
    paddingTop: 25,
    paddingBottom: 40,
  },
  filtroActivo: {
    flexDirection: "row", justifyContent: "space-between", alignItems: "center",
    backgroundColor: "#EDF8F8", borderRadius: 9,
    paddingHorizontal: 12, paddingVertical: 12, marginBottom: 10,
  },
  filtroTexto: { color: "#253247", fontWeight: "bold", fontSize: 13 },
  quitarFiltro: { color: "#168B91", fontWeight: "bold", fontSize: 13 },
  accesoPapelera: {
    alignSelf: "flex-end", marginBottom: 17, padding: 8,
  },
  accesoPapeleraTexto: { color: "#168B91", fontWeight: "bold", fontSize: 14 },
  orden: {
    fontSize: 14,
    color: "#687386",
    marginBottom: 20,
  },
  tarjeta: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#FFF2F5",
    borderWidth: 1.5,
    borderColor: "#DC6485",
    borderRadius: 12,
    paddingHorizontal: 15,
    paddingVertical: 15,
    marginBottom: 12,
    gap: 10,
  },
  info: {
    flex: 1,
  },
  nombre: {
    fontSize: 16,
    color: "#253247",
    fontWeight: "500",
  },
  detalle: {
    fontSize: 12,
    color: "#7B8290",
    marginTop: 5,
  },
  verDetalle: {
    marginTop: 6,
    fontSize: 12,
    color: "#168B91",
  },
  accion: {
    color: "#168B91",
    fontSize: 14,
    fontWeight: "bold",
  },
  estrella: {
    color: "#168B91",
    fontSize: 23,
  },
  mensaje: {
    textAlign: "center",
    color: "#B34263",
    marginTop: 45,
  },
  vacio: {
    alignItems: "center",
    marginTop: 90,
    paddingHorizontal: 20,
  },
  iconoVacio: {
    fontSize: 55,
    color: "#21A7AB",
    marginBottom: 15,
  },
  textoVacio: {
    color: "#253247",
    fontSize: 17,
    fontWeight: "bold",
    textAlign: "center",
  },
  subtexto: {
    fontSize: 13,
    color: "#7B8290",
    textAlign: "center",
    marginTop: 10,
  },
  navegacion: {
    height: 70,
    backgroundColor: "#F2FAFA",
    flexDirection: "row",
    borderTopWidth: 1,
    borderColor: "#E5E9EB",
  },
  tab: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  iconoTab: {
    width: 34,
    height: 34,
    alignItems: "center",
    justifyContent: "center",
  },
  iconoSubir: {
    backgroundColor: "#21A7AB",
    borderRadius: 20,
  },
  simbolo: {
    fontSize: 22,
    color: "#253247",
  },
  simboloSubir: {
    fontSize: 26,
    color: "#FFFFFF",
  },
  nombreTab: {
    fontSize: 11,
    color: "#687386",
    marginTop: 2,
  },
  activo: {
    color: "#168B91",
    fontWeight: "bold",
  },
});
