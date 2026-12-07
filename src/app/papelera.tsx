import { Directory, File, Paths } from "expo-file-system";
import { useRouter } from "expo-router";
import {
  collection,
  deleteDoc,
  deleteField,
  doc,
  getDoc,
  onSnapshot,
  query,
  serverTimestamp,
  updateDoc,
  where,
} from "firebase/firestore";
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

type PapeleraItem = {
  id: string;
  nombre: string;
  tipo: string;
  nombreLocal: string;
  eliminadoEn: number | null;
};

export default function Papelera() {
  const router = useRouter();
  const [documentos, setDocumentos] = useState<PapeleraItem[]>([]);
  const [cargando, setCargando] = useState(true);
  const [accionando, setAccionando] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    const uid = auth.currentUser?.uid;
    if (!uid) {
      setError("Inicia sesión para consultar la papelera.");
      setCargando(false);
      return;
    }

    const consulta = query(
      collection(db, "documentos"),
      where("usuarioId", "==", uid)
    );

    const cancelar = onSnapshot(
      consulta,
      (resultado) => {
        const eliminados = resultado.docs
          .filter((registro) => registro.data().eliminado === true)
          .map((registro): PapeleraItem => {
            const datos = registro.data();
            return {
              id: registro.id,
              nombre: String(datos.nombre ?? "Sin nombre"),
              tipo: String(datos.tipo ?? "ARCHIVO"),
              nombreLocal: String(datos.nombreLocal ?? ""),
              eliminadoEn: datos.eliminadoEn?.toMillis?.() ?? null,
            };
          })
          .sort((a, b) => (b.eliminadoEn ?? 0) - (a.eliminadoEn ?? 0));

        setDocumentos(eliminados);
        setError("");
        setCargando(false);
      },
      (err) => {
        console.warn("Error al consultar papelera:", err.code);
        setError("No se pudo consultar la papelera.");
        setCargando(false);
      }
    );

    return cancelar;
  }, []);

  const restaurar = async (item: PapeleraItem) => {
    const uid = auth.currentUser?.uid;
    if (!uid || accionando) return;

    try {
      setAccionando(true);
      const referencia = doc(db, "documentos", item.id);
      const registro = await getDoc(referencia);
      if (!registro.exists() || registro.data().usuarioId !== uid || registro.data().eliminado !== true) {
        Alert.alert("No disponible", "El documento ya no está en la papelera.");
        return;
      }
      await updateDoc(referencia, {
        eliminado: false,
        eliminadoEn: deleteField(),
        actualizadoEn: serverTimestamp(),
      });
      Alert.alert("Documento restaurado", "Volvió a Mis documentos.");
    } catch (err: any) {
      Alert.alert(
        "No se pudo restaurar",
        err?.code === "permission-denied"
          ? "Revisa las reglas de Firestore para la papelera."
          : "Revisa tu conexión e inténtalo nuevamente."
      );
    } finally {
      setAccionando(false);
    }
  };

  // El registro se borra primero de Firestore; luego se limpia la copia local.
  // Así un fallo de red no provoca la pérdida anticipada del archivo.
  const eliminarDefinitivamente = async (item: PapeleraItem): Promise<boolean> => {
    const uid = auth.currentUser?.uid;
    if (!uid) return false;

    const referencia = doc(db, "documentos", item.id);
    const registro = await getDoc(referencia);

    if (!registro.exists()) return true;
    const datos = registro.data();
    if (datos.usuarioId !== uid || datos.eliminado !== true) {
      throw new Error("El documento no está disponible para eliminación.");
    }

    await deleteDoc(referencia);

    // Solo borrar el archivo que esta aplicación creó para este registro.
    const tipo = String(datos.tipo ?? "").toLowerCase();
    const nombreEsperado = `${item.id}.${tipo}`;
    if (
      ["pdf", "docx", "xlsx", "pptx"].includes(tipo) &&
      datos.nombreLocal === nombreEsperado
    ) {
      try {
        const archivo = new File(
          new Directory(Paths.document, "docunormas", uid),
          nombreEsperado
        );
        if (archivo.exists) archivo.delete();
      } catch (err) {
        console.warn("Se borró Firestore, pero no la copia local:", err);
        return false;
      }
    }
    return true;
  };

  const pedirEliminacion = (item: PapeleraItem) => {
    Alert.alert(
      "Eliminar definitivamente",
      `¿Eliminar "${item.nombre}"? Esta acción no se puede deshacer.`,
      [
        { text: "Cancelar", style: "cancel" },
        {
          text: "Eliminar",
          style: "destructive",
          onPress: async () => {
            if (accionando) return;
            setAccionando(true);
            try {
              const limpio = await eliminarDefinitivamente(item);
              Alert.alert(
                limpio ? "Eliminado" : "Eliminado con aviso",
                limpio
                  ? "Se eliminó el registro y, cuando estaba disponible, su archivo local."
                  : "Se eliminó de Firestore, pero no se pudo limpiar la copia local."
              );
            } catch (err: any) {
              Alert.alert(
                "No se pudo eliminar",
                err?.code === "permission-denied"
                  ? "Revisa las reglas de eliminación de Firestore."
                  : "No se completó la eliminación. Intenta otra vez."
              );
            } finally {
              setAccionando(false);
            }
          },
        },
      ]
    );
  };

  const vaciarPapelera = () => {
    if (documentos.length === 0 || accionando) return;
    Alert.alert(
      "Vaciar papelera",
      `Se intentarán eliminar definitivamente ${documentos.length} documentos. Esta acción no se puede deshacer.`,
      [
        { text: "Cancelar", style: "cancel" },
        {
          text: "Vaciar",
          style: "destructive",
          onPress: async () => {
            setAccionando(true);
            let eliminados = 0;
            let fallidos = 0;
            for (const item of documentos) {
              try {
                const limpio = await eliminarDefinitivamente(item);
                if (limpio) eliminados += 1;
                else fallidos += 1;
              } catch (err) {
                console.warn("Error al vaciar documento:", item.id, err);
                fallidos += 1;
              }
            }
            setAccionando(false);
            Alert.alert(
              "Resultado",
              `Documentos eliminados por completo: ${eliminados}.\nOperaciones con errores o pendientes de limpieza local: ${fallidos}.`
            );
          },
        },
      ]
    );
  };

  const diasDesdeEliminacion = (fecha: number | null) =>
    fecha === null
      ? "Fecha de eliminación no disponible"
      : `En papelera hace ${Math.max(0, Math.floor((Date.now() - fecha) / 86400000))} día(s)`;

  return (
    <SafeAreaView style={styles.contenedor}>
      <View style={styles.encabezado}>
        <Pressable onPress={() => router.back()}>
          <Text style={styles.flecha}>‹</Text>
        </Pressable>
        <Text style={styles.titulo}>Papelera</Text>
      </View>

      <ScrollView style={styles.scroll} contentContainerStyle={styles.cuerpo}>
        <Text style={styles.explicacion}>
          Puedes restaurar documentos o eliminarlos definitivamente.
          La eliminación automática a los 30 días todavía no está activada.
        </Text>

        {cargando ? (
          <ActivityIndicator color="#21A7AB" size="large" style={styles.cargando} />
        ) : error ? (
          <Text style={styles.error}>{error}</Text>
        ) : documentos.length === 0 ? (
          <View style={styles.vacio}>
            <Text style={styles.vacioIcono}>♻</Text>
            <Text style={styles.vacioTitulo}>La papelera está vacía</Text>
            <Text style={styles.vacioTexto}>
              Los documentos que muevas a la papelera aparecerán aquí.
            </Text>
          </View>
        ) : (
          <>
            {documentos.map((item) => (
              <View key={item.id} style={styles.tarjeta}>
                <View style={styles.info}>
                  <Text style={styles.nombre} numberOfLines={2}>{item.nombre}</Text>
                  <Text style={styles.fecha}>{diasDesdeEliminacion(item.eliminadoEn)}</Text>
                </View>
                <Pressable
                  onPress={() => restaurar(item)}
                  disabled={accionando}
                  hitSlop={8}
                >
                  <Text style={styles.restaurar}>Restaurar</Text>
                </Pressable>
                <Pressable
                  onPress={() => pedirEliminacion(item)}
                  disabled={accionando}
                  hitSlop={8}
                >
                  <Text style={styles.eliminar}>Borrar</Text>
                </Pressable>
              </View>
            ))}

            <Pressable
              style={[styles.vaciar, accionando && styles.desactivado]}
              onPress={vaciarPapelera}
              disabled={accionando}
            >
              <Text style={styles.vaciarTexto}>
                {accionando ? "PROCESANDO..." : "VACIAR PAPELERA"}
              </Text>
            </Pressable>
            <Text style={styles.advertencia}>
              Antes de eliminar definitivamente se pedirá una confirmación.
            </Text>
          </>
        )}
      </ScrollView>

      <View style={styles.navegacion}>
        <Pressable style={styles.tab} onPress={() => router.replace("/inicio")}>
          <Text style={styles.iconoTab}>⌂</Text><Text style={styles.tabTexto}>Inicio</Text>
        </Pressable>
        <Pressable style={styles.tab} onPress={() => router.replace("/mis-documentos")}>
          <Text style={styles.iconoTab}>▣</Text><Text style={styles.tabTexto}>Docs</Text>
        </Pressable>
        <Pressable style={styles.tab} onPress={() => router.push("/subir-documento")}>
          <View style={styles.subir}><Text style={styles.mas}>+</Text></View>
          <Text style={styles.tabTexto}>Subir</Text>
        </Pressable>
        <Pressable style={styles.tab} onPress={() => router.push("/favoritos")}>
          <Text style={styles.iconoTab}>★</Text><Text style={styles.tabTexto}>Favoritos</Text>
        </Pressable>
        <Pressable style={styles.tab} onPress={() => router.push("/papelera")}>
          <Text style={styles.iconoTab}>♻</Text><Text style={[styles.tabTexto, styles.activo]}>Papelera</Text>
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
  scroll: { flex: 1 },
  cuerpo: { paddingHorizontal: 22, paddingTop: 25, paddingBottom: 40 },
  explicacion: { fontSize: 13, color: "#7B8290", lineHeight: 20, marginBottom: 18 },
  cargando: { marginTop: 50 },
  error: { color: "#B34263", textAlign: "center", marginTop: 45 },
  vacio: { alignItems: "center", marginTop: 65 },
  vacioIcono: { fontSize: 48, color: "#21A7AB" },
  vacioTitulo: { fontSize: 18, color: "#253247", fontWeight: "bold", marginTop: 14 },
  vacioTexto: { fontSize: 13, color: "#7B8290", marginTop: 8, textAlign: "center" },
  tarjeta: {
    flexDirection: "row", alignItems: "center", backgroundColor: "#FFF2F5",
    borderWidth: 1.5, borderColor: "#DC6485", borderRadius: 12,
    paddingVertical: 13, paddingHorizontal: 12, gap: 10, marginBottom: 12,
  },
  info: { flex: 1 },
  nombre: { fontSize: 14, color: "#253247", fontWeight: "500" },
  fecha: { color: "#7B8290", fontSize: 11, marginTop: 5 },
  restaurar: { color: "#168B91", fontWeight: "bold", fontSize: 12 },
  eliminar: { color: "#C64468", fontWeight: "bold", fontSize: 12 },
  vaciar: {
    borderWidth: 2, borderColor: "#DC6485", backgroundColor: "#FFF2F5",
    marginTop: 28, height: 53, alignItems: "center", justifyContent: "center",
    borderRadius: 10,
  },
  vaciarTexto: { color: "#CA4569", fontWeight: "bold", fontSize: 15 },
  advertencia: { color: "#7B8290", textAlign: "center", fontSize: 12, marginTop: 12 },
  desactivado: { opacity: 0.6 },
  navegacion: {
    height: 70, backgroundColor: "#F2FAFA", flexDirection: "row",
    borderTopWidth: 1, borderColor: "#E5E9EB",
  },
  tab: { flex: 1, justifyContent: "center", alignItems: "center" },
  iconoTab: { fontSize: 22, color: "#253247" },
  tabTexto: { fontSize: 11, color: "#687386", marginTop: 2 },
  activo: { color: "#168B91", fontWeight: "bold" },
  subir: {
    width: 34, height: 34, borderRadius: 17, backgroundColor: "#21A7AB",
    alignItems: "center", justifyContent: "center",
  },
  mas: { fontSize: 26, color: "#FFFFFF" },
});
