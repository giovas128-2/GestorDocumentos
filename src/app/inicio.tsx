import { useRouter } from "expo-router";
import { collection, doc, onSnapshot, query, where } from "firebase/firestore";
import { useEffect, useState } from "react";
import {
    Alert,
    ActivityIndicator,
    Pressable,
    ScrollView,
    StyleSheet,
    Text,
    TextInput,
    View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { auth, db } from "../services/firebase";

const categorias = ["Trabajo", "Personal", "Escolar"];

type DocumentoInicio = {
  id: string;
  nombre: string;
  tipo: string;
  categoria: string;
  fecha: number;
};

export default function Inicio() {
  const [busqueda, setBusqueda] = useState("");
  const [documentos, setDocumentos] = useState<DocumentoInicio[]>([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState("");
  const [inicialPerfil, setInicialPerfil] = useState("N");
  const router = useRouter();

  useEffect(() => {
    const uid = auth.currentUser?.uid;
    if (!uid) {
      setError("No hay una sesión activa.");
      setCargando(false);
      return;
    }

    // Firestore contiene metadatos; los archivos originales quedan en el celular.
    const consulta = query(
      collection(db, "documentos"),
      where("usuarioId", "==", uid)
    );

    const cancelar = onSnapshot(
      consulta,
      (resultado) => {
        const activos: DocumentoInicio[] = resultado.docs
          .filter((registro) => registro.data().eliminado !== true)
          .map((registro) => {
            const datos = registro.data();
            return {
              id: registro.id,
              nombre: String(datos.nombre ?? "Sin nombre"),
              tipo: String(datos.tipo ?? "ARCHIVO"),
              categoria: String(datos.categoria ?? "Sin categoría"),
              fecha: datos.creadoEn?.toMillis?.() ?? 0,
            };
          });
        setDocumentos(activos);
        setError("");
        setCargando(false);
      },
      (err) => {
        console.warn("Error al consultar documentos del inicio:", err.code);
        setError("No se pudieron cargar tus documentos.");
        setCargando(false);
      }
    );

    return cancelar;
  }, []);

  // Mostrar la inicial real del nombre, actualizada cuando se edite el perfil.
  useEffect(() => {
    const uid = auth.currentUser?.uid;
    if (!uid) return;

    const cancelar = onSnapshot(
      doc(db, "usuarios", uid),
      (registro) => {
        const nombre = String(registro.data()?.nombreCompleto ?? "").trim();
        setInicialPerfil(nombre.charAt(0).toUpperCase() || "N");
      },
      (err) => {
        console.warn("No se pudo obtener la inicial del perfil:", err.code);
      },
    );

    return cancelar;
  }, []);

  const ordenados = [...documentos].sort((a, b) => b.fecha - a.fecha);
  const termino = busqueda.trim().toLocaleLowerCase();
  const visibles = termino
    ? ordenados.filter((item) =>
        [item.nombre, item.tipo, item.categoria].some((valor) =>
          valor.toLocaleLowerCase().includes(termino)
        )
      )
    : ordenados.slice(0, 5);

  const contarCategoria = (categoria: string) =>
    documentos.filter((item) => item.categoria === categoria).length;

  const proximamente = (funcion: string) => {
    Alert.alert(
      funcion,
      "Implementaremos esta función en las siguientes pantallas.",
    );
  };

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <Pressable
          onPress={() =>
            Alert.alert("Menú", "Docunormas", [
              { text: "Papelera", onPress: () => router.push("/papelera") },
              { text: "Cancelar", style: "cancel" },
            ])
          }
        >
          <Text style={styles.menu}>☰</Text>
        </Pressable>

        <Text style={styles.headerTitulo}>Inicio</Text>

        <Pressable style={styles.avatar} onPress={() => router.push("/perfil")}>
          <Text style={styles.avatarTexto}>{inicialPerfil}</Text>
        </Pressable>
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.contenido}
      >
        <TextInput
          style={styles.buscador}
          placeholder="⌕  Buscar documentos"
          placeholderTextColor="#7B8290"
          value={busqueda}
          onChangeText={setBusqueda}
        />

        <Text style={styles.tituloSeccion}>Categorías</Text>

        <View style={styles.categorias}>
          {categorias.map((categoria) => (
            <Pressable
              key={categoria}
              style={styles.categoria}
              onPress={() =>
                router.push({
                  pathname: "/mis-documentos",
                  params: { categoria },
                })
              }
            >
              <Text style={styles.nombreCategoria}>{categoria}</Text>
              <Text style={styles.contador}>
                {cargando ? "…" : contarCategoria(categoria)} documentos
              </Text>
            </Pressable>
          ))}
        </View>

        <Text style={styles.tituloSeccion}>
          {termino ? "Resultados de búsqueda" : "Documentos recientes"}
        </Text>

        {cargando ? (
          <ActivityIndicator color="#21A7AB" size="large" style={styles.cargando} />
        ) : error ? (
          <View style={styles.estadoVacio}>
            <Text style={styles.textoError}>{error}</Text>
          </View>
        ) : visibles.length === 0 ? (
          <View style={styles.estadoVacio}>
            <Text style={styles.iconoDocumento}>▤</Text>
            <Text style={styles.textoVacio}>
              {termino ? "No encontramos documentos" : "Todavía no tienes documentos"}
            </Text>
            <Text style={styles.subtextoVacio}>
              {termino
                ? "Prueba otra palabra o categoría."
                : "Los archivos que subas aparecerán aquí."}
            </Text>
          </View>
        ) : (
          <>
            {visibles.map((documento) => (
              <Pressable
                key={documento.id}
                style={styles.reciente}
                onPress={() =>
                  router.push({
                    pathname: "/detalle-documento",
                    params: { id: documento.id },
                  })
                }
              >
                <View style={styles.recienteIcono}>
                  <Text style={styles.recienteIconoTexto}>▤</Text>
                </View>
                <View style={styles.recienteInfo}>
                  <Text style={styles.recienteNombre} numberOfLines={1}>
                    {documento.nombre}
                  </Text>
                  <Text style={styles.recienteDetalle}>
                    {documento.tipo.toUpperCase()} · {documento.categoria}
                  </Text>
                </View>
                <Text style={styles.recienteAccion}>›</Text>
              </Pressable>
            ))}
            {!termino && documentos.length > 5 && (
              <Pressable
                style={styles.verTodos}
                onPress={() => router.push("/mis-documentos")}
              >
                <Text style={styles.verTodosTexto}>Ver todos los documentos ›</Text>
              </Pressable>
            )}
          </>
        )}

        <Pressable
          style={styles.botonSubir}
          onPress={() => router.push("/subir-documento")}
        >
          <Text style={styles.textoSubir}>⇧ SUBIR DOCUMENTO</Text>
        </Pressable>
      </ScrollView>

      <View style={styles.navegacion}>
        {[
          { icono: "⌂", nombre: "Inicio" },
          { icono: "▤", nombre: "Docs" },
          { icono: "+", nombre: "Subir" },
          { icono: "★", nombre: "Favoritos" },
          { icono: "●", nombre: "Perfil" },
        ].map((item) => (
          <Pressable
            key={item.nombre}
            style={styles.tab}
            onPress={() => {
              if (item.nombre === "Docs") {
                router.push("/mis-documentos");
              } else if (item.nombre === "Subir") {
                router.push("/subir-documento");
              } else if (item.nombre === "Favoritos") {
                router.push("/favoritos");
              } else if (item.nombre === "Perfil") {
                router.push("/perfil");
              } else if (item.nombre !== "Inicio") {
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
                item.nombre === "Inicio" && styles.tabActivo,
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
    height: 75,
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 22,
    backgroundColor: "#E5F8F8",
    gap: 20,
  },
  menu: {
    fontSize: 26,
    color: "#253247",
  },
  headerTitulo: {
    fontSize: 23,
    fontWeight: "bold",
    color: "#253247",
    flex: 1,
  },
  avatar: {
    width: 35,
    height: 35,
    borderWidth: 2,
    borderColor: "#21A7AB",
    borderRadius: 18,
    alignItems: "center",
    justifyContent: "center",
  },
  avatarTexto: {
    fontWeight: "bold",
    color: "#253247",
  },
  scroll: {
    flex: 1,
  },
  contenido: {
    paddingHorizontal: 22,
    paddingTop: 22,
    paddingBottom: 40,
  },
  buscador: {
    height: 48,
    borderWidth: 1.5,
    borderColor: "#21A7AB",
    borderRadius: 25,
    backgroundColor: "#F1FAFA",
    paddingHorizontal: 17,
    fontSize: 15,
    color: "#253247",
    marginBottom: 22,
  },
  tituloSeccion: {
    fontSize: 20,
    fontWeight: "bold",
    color: "#253247",
    marginBottom: 13,
  },
  categorias: {
    flexDirection: "row",
    gap: 10,
    marginBottom: 28,
  },
  categoria: {
    flex: 1,
    minHeight: 82,
    backgroundColor: "#FFF2F5",
    borderWidth: 1.5,
    borderColor: "#DC6485",
    borderRadius: 10,
    justifyContent: "center",
    alignItems: "center",
    padding: 5,
  },
  nombreCategoria: {
    fontSize: 13,
    color: "#253247",
    fontWeight: "500",
  },
  contador: {
    color: "#7B8290",
    fontSize: 12,
    marginTop: 5,
  },
  estadoVacio: {
    backgroundColor: "#FFF2F5",
    borderWidth: 1.5,
    borderColor: "#E8A2B6",
    borderRadius: 12,
    alignItems: "center",
    paddingVertical: 26,
    paddingHorizontal: 12,
    marginBottom: 25,
  },
  iconoDocumento: {
    fontSize: 32,
    color: "#21A7AB",
    marginBottom: 9,
  },
  textoVacio: {
    fontSize: 15,
    color: "#253247",
    fontWeight: "bold",
  },
  subtextoVacio: {
    color: "#7B8290",
    fontSize: 12,
    marginTop: 6,
    textAlign: "center",
  },
  cargando: {
    marginVertical: 35,
  },
  textoError: {
    color: "#B34263",
    fontSize: 14,
    textAlign: "center",
  },
  reciente: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#FFF2F5",
    borderColor: "#E8A2B6",
    borderWidth: 1.5,
    borderRadius: 12,
    marginBottom: 10,
    paddingVertical: 13,
    paddingHorizontal: 12,
    gap: 12,
  },
  recienteIcono: {
    width: 39,
    height: 43,
    backgroundColor: "#E5F8F8",
    borderRadius: 9,
    alignItems: "center",
    justifyContent: "center",
  },
  recienteIconoTexto: {
    color: "#168B91",
    fontSize: 24,
  },
  recienteInfo: {
    flex: 1,
  },
  recienteNombre: {
    color: "#253247",
    fontWeight: "600",
    fontSize: 14,
  },
  recienteDetalle: {
    color: "#7B8290",
    fontSize: 12,
    marginTop: 5,
  },
  recienteAccion: {
    color: "#168B91",
    fontSize: 25,
  },
  verTodos: {
    alignItems: "flex-end",
    paddingVertical: 10,
    marginBottom: 12,
  },
  verTodosTexto: {
    color: "#168B91",
    fontWeight: "bold",
    fontSize: 13,
  },
  botonSubir: {
    backgroundColor: "#21A7AB",
    height: 53,
    borderRadius: 10,
    justifyContent: "center",
    alignItems: "center",
  },
  textoSubir: {
    color: "#FFFFFF",
    fontWeight: "bold",
    fontSize: 15,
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
    color: "#FFFFFF",
    fontSize: 26,
  },
  nombreTab: {
    fontSize: 11,
    color: "#687386",
    marginTop: 2,
  },
  tabActivo: {
    color: "#168B91",
    fontWeight: "bold",
  },
});
