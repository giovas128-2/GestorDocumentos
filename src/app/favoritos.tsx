import { useRouter } from "expo-router";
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

type Favorito = {
  id: string;
  nombre: string;
  tipo: string;
  fecha: number;
  favorito: boolean;
};

export default function Favoritos() {
  const router = useRouter();
  const [documentos, setDocumentos] = useState<Favorito[]>([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState("");
  const [actualizando, setActualizando] = useState<string | null>(null);

  useEffect(() => {
    const uid = auth.currentUser?.uid;
    if (!uid) {
      setError("Inicia sesión para consultar tus favoritos.");
      setCargando(false);
      return;
    }

    // Consultamos solo documentos del usuario y filtramos favoritos en la app.
    // Así evitamos requerir un índice compuesto para los registros existentes.
    const consulta = query(
      collection(db, "documentos"),
      where("usuarioId", "==", uid)
    );
    const cancelar = onSnapshot(
      consulta,
      (resultado) => {
        setDocumentos(
          resultado.docs
            .filter((registro) => registro.data().eliminado !== true)
            .map((registro) => {
            const datos = registro.data();
            return {
              id: registro.id,
              nombre: datos.nombre ?? "Sin nombre",
              tipo: datos.tipo ?? "ARCHIVO",
              fecha: datos.creadoEn?.toMillis?.() ?? 0,
              favorito: datos.favorito === true,
            };
          }).filter((item) => item.favorito)
            .sort((a, b) => b.fecha - a.fecha)
        );
        setError("");
        setCargando(false);
      },
      (err) => {
        console.warn("Error al consultar favoritos:", err.code);
        setError("No se pudieron cargar los favoritos.");
        setCargando(false);
      }
    );
    return cancelar;
  }, []);

  const quitarFavorito = async (id: string) => {
    const uid = auth.currentUser?.uid;
    if (!uid || actualizando) return;
    try {
      setActualizando(id);
      await updateDoc(doc(db, "documentos", id), { favorito: false });
    } catch (err: any) {
      Alert.alert(
        "No se pudo modificar",
        err?.code === "permission-denied"
          ? "Revisa las reglas de actualización de Firestore."
          : "Revisa la conexión a Internet."
      );
    } finally {
      setActualizando(null);
    }
  };

  return (
    <SafeAreaView style={styles.contenedor}>
      <View style={styles.encabezado}>
        <Pressable onPress={() => router.back()}>
          <Text style={styles.flecha}>‹</Text>
        </Pressable>
        <Text style={styles.titulo}>Favoritos</Text>
      </View>

      <ScrollView contentContainerStyle={styles.cuerpo}>
        {cargando ? (
          <ActivityIndicator color="#21A7AB" style={{ marginTop: 50 }} size="large" />
        ) : error ? (
          <Text style={styles.mensajeError}>{error}</Text>
        ) : documentos.length === 0 ? (
          <View style={styles.vacio}>
            <Text style={styles.iconoVacio}>☆</Text>
            <Text style={styles.vacioTitulo}>Todavía no hay favoritos</Text>
            <Text style={styles.vacioTexto}>
              Marca una estrella en Mis documentos para ver el archivo aquí.
            </Text>
            <Pressable style={styles.verDocs} onPress={() => router.push("/mis-documentos")}>
              <Text style={styles.verDocsTexto}>IR A MIS DOCUMENTOS</Text>
            </Pressable>
          </View>
        ) : (
          <>
            {documentos.map((documento) => (
              <View key={documento.id} style={styles.tarjeta}>
                <Pressable
                  style={{ flex: 1 }}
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
                  <Text style={styles.tipo}>{documento.tipo.toUpperCase()}</Text>
                </Pressable>
                <Pressable
                  disabled={actualizando !== null}
                  hitSlop={12}
                  onPress={() => quitarFavorito(documento.id)}
                >
                  <Text style={styles.estrella}>
                    {actualizando === documento.id ? "…" : "★"}
                  </Text>
                </Pressable>
              </View>
            ))}
            <Text style={styles.ayuda}>Toca la estrella para quitar de Favoritos.</Text>
          </>
        )}
      </ScrollView>

      <View style={styles.navegacion}>
        <Pressable style={styles.tab} onPress={() => router.replace("/inicio")}>
          <Text style={styles.iconoTab}>⌂</Text>
          <Text style={styles.tabNombre}>Inicio</Text>
        </Pressable>
        <Pressable style={styles.tab} onPress={() => router.replace("/mis-documentos")}>
          <Text style={styles.iconoTab}>▣</Text>
          <Text style={styles.tabNombre}>Docs</Text>
        </Pressable>
        <Pressable style={styles.tab} onPress={() => router.push("/subir-documento")}>
          <View style={styles.subir}><Text style={styles.mas}>+</Text></View>
          <Text style={styles.tabNombre}>Subir</Text>
        </Pressable>
        <View style={styles.tab}>
          <Text style={styles.iconoTab}>★</Text>
          <Text style={[styles.tabNombre, styles.activo]}>Favoritos</Text>
        </View>
        <Pressable style={styles.tab} onPress={() => Alert.alert("Perfil", "Lo desarrollaremos después.")}>
          <Text style={styles.iconoTab}>●</Text>
          <Text style={styles.tabNombre}>Perfil</Text>
        </Pressable>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  contenedor: { flex: 1, backgroundColor: "#FFFFFF" },
  encabezado: {
    height: 80, backgroundColor: "#E5F8F8", flexDirection: "row",
    alignItems: "center", paddingHorizontal: 22, gap: 20,
  },
  flecha: { fontSize: 34, color: "#253247" },
  titulo: { fontSize: 22, fontWeight: "bold", color: "#253247" },
  cuerpo: { flexGrow: 1, paddingHorizontal: 22, paddingTop: 25, paddingBottom: 40 },
  tarjeta: {
    flexDirection: "row", alignItems: "center", backgroundColor: "#FFF2F5",
    borderColor: "#DC6485", borderWidth: 1.5, padding: 16,
    borderRadius: 12, marginBottom: 12, gap: 14,
  },
  nombre: { fontSize: 16, color: "#253247", fontWeight: "500" },
  tipo: { color: "#7B8290", fontSize: 12, marginTop: 6 },
  estrella: { color: "#168B91", fontSize: 25 },
  ayuda: { fontSize: 12, textAlign: "center", color: "#7B8290", marginTop: 18 },
  vacio: { marginTop: 80, alignItems: "center", padding: 14 },
  iconoVacio: { fontSize: 54, color: "#21A7AB" },
  vacioTitulo: { fontSize: 18, color: "#253247", fontWeight: "bold", marginTop: 12 },
  vacioTexto: { color: "#7B8290", fontSize: 13, textAlign: "center", marginTop: 12 },
  verDocs: {
    backgroundColor: "#21A7AB", borderRadius: 9, marginTop: 25,
    paddingHorizontal: 18, paddingVertical: 14,
  },
  verDocsTexto: { color: "#FFFFFF", fontWeight: "bold", fontSize: 13 },
  mensajeError: { color: "#B34263", textAlign: "center", marginTop: 55 },
  navegacion: {
    height: 70, backgroundColor: "#F2FAFA", flexDirection: "row",
    borderTopWidth: 1, borderColor: "#E5E9EB",
  },
  tab: { flex: 1, justifyContent: "center", alignItems: "center" },
  iconoTab: { fontSize: 22, color: "#253247" },
  tabNombre: { fontSize: 11, color: "#687386", marginTop: 2 },
  activo: { color: "#168B91", fontWeight: "bold" },
  subir: {
    width: 34, height: 34, backgroundColor: "#21A7AB",
    borderRadius: 17, alignItems: "center", justifyContent: "center",
  },
  mas: { color: "#FFFFFF", fontSize: 26 },
});
