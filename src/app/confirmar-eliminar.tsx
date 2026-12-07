import { useLocalSearchParams, useRouter } from "expo-router";
import { doc, getDoc, serverTimestamp, updateDoc } from "firebase/firestore";
import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { auth, db } from "../services/firebase";

export default function ConfirmarEliminar() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const [nombre, setNombre] = useState("");
  const [cargando, setCargando] = useState(true);
  const [moviendo, setMoviendo] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let activo = true;
    const obtener = async () => {
      const uid = auth.currentUser?.uid;
      if (!uid || !id || Array.isArray(id)) {
        setError("Documento o sesión no disponibles.");
        setCargando(false);
        return;
      }
      try {
        const registro = await getDoc(doc(db, "documentos", id));
        if (!activo) return;
        const datos = registro.data();
        if (!registro.exists() || datos?.usuarioId !== uid) {
          setError("No tienes acceso a este documento.");
        } else if (datos?.eliminado === true) {
          setError("Este documento ya se encuentra en la papelera.");
        } else {
          setNombre(String(datos?.nombre ?? "Documento"));
        }
      } catch (err) {
        console.warn("No se pudo consultar el archivo:", err);
        if (activo) setError("No se pudo consultar el documento.");
      } finally {
        if (activo) setCargando(false);
      }
    };
    void obtener();
    return () => { activo = false; };
  }, [id]);

  const moverAPapelera = async () => {
    const usuario = auth.currentUser;
    if (!usuario || !id || Array.isArray(id) || moviendo) return;

    try {
      setMoviendo(true);
      const referencia = doc(db, "documentos", id);
      const registro = await getDoc(referencia);
      if (!registro.exists() || registro.data().usuarioId !== usuario.uid) {
        Alert.alert("Error", "No puedes modificar este documento.");
        return;
      }
      if (registro.data().eliminado === true) {
        router.replace("/papelera");
        return;
      }

      await updateDoc(referencia, {
        eliminado: true,
        eliminadoEn: serverTimestamp(),
        actualizadoEn: serverTimestamp(),
      });

      Alert.alert(
        "Documento en papelera",
        "El documento se ocultó de Mis documentos. Puedes restaurarlo desde Papelera.",
        [{
          text: "Aceptar",
          onPress: () => router.replace("/mis-documentos"),
        }]
      );
    } catch (err: any) {
      console.warn("No se pudo mover el documento:", err?.code);
      Alert.alert(
        "No se pudo mover",
        err?.code === "permission-denied"
          ? "Debes actualizar las reglas de Firestore para habilitar la papelera."
          : "Comprueba tu conexión e inténtalo de nuevo."
      );
    } finally {
      setMoviendo(false);
    }
  };

  return (
    <SafeAreaView style={styles.contenedor}>
      <View style={styles.encabezado}>
        <Pressable onPress={() => router.back()}>
          <Text style={styles.regresar}>‹</Text>
        </Pressable>
        <Text style={styles.titulo}>Eliminar documento</Text>
      </View>
      <View style={styles.cuerpo}>
        {cargando ? (
          <ActivityIndicator color="#21A7AB" size="large" />
        ) : error ? (
          <>
            <Text style={styles.error}>{error}</Text>
            <Pressable onPress={() => router.back()}>
              <Text style={styles.enlace}>Volver</Text>
            </Pressable>
          </>
        ) : (
          <>
            <View style={styles.iconoContenedor}>
              <Text style={styles.icono}>!</Text>
            </View>
            <Text style={styles.pregunta}>¿Mover a la papelera?</Text>
            <Text style={styles.nota}>
              {nombre} dejará de aparecer entre tus documentos.
              Podrás restaurarlo desde la papelera.
            </Text>
            <Pressable
              onPress={moverAPapelera}
              style={[styles.papelera, moviendo && styles.desactivado]}
              disabled={moviendo}
            >
              <Text style={styles.papeleraTexto}>
                {moviendo ? "MOVIENDO..." : "MOVER A PAPELERA"}
              </Text>
            </Pressable>
            <Pressable
              onPress={() => router.back()}
              style={styles.cancelar}
              disabled={moviendo}
            >
              <Text style={styles.cancelarTexto}>CANCELAR</Text>
            </Pressable>
          </>
        )}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  contenedor: { flex: 1, backgroundColor: "#FFFFFF" },
  encabezado: {
    height: 80, backgroundColor: "#E5F8F8",
    flexDirection: "row", alignItems: "center", paddingHorizontal: 22, gap: 20,
  },
  regresar: { fontSize: 34, color: "#253247" },
  titulo: { fontSize: 22, fontWeight: "bold", color: "#253247" },
  cuerpo: { flex: 1, paddingHorizontal: 25, alignItems: "center", justifyContent: "center", paddingBottom: 70 },
  iconoContenedor: {
    width: 84, height: 84, borderRadius: 42, borderWidth: 2,
    backgroundColor: "#FFF2F5", borderColor: "#DC6485",
    alignItems: "center", justifyContent: "center", marginBottom: 18,
  },
  icono: { color: "#DC6485", fontSize: 47, fontWeight: "bold" },
  pregunta: { fontSize: 22, fontWeight: "bold", color: "#253247", textAlign: "center" },
  nota: {
    fontSize: 14, color: "#7B8290", textAlign: "center",
    lineHeight: 21, marginTop: 14, marginBottom: 38,
  },
  papelera: {
    backgroundColor: "#FFF2F5", borderWidth: 2, borderColor: "#DC6485",
    height: 53, borderRadius: 10, width: "100%",
    alignItems: "center", justifyContent: "center",
  },
  papeleraTexto: { color: "#CA4569", fontSize: 15, fontWeight: "bold" },
  cancelar: {
    backgroundColor: "#21A7AB", borderRadius: 10,
    height: 53, width: "100%", marginTop: 12,
    alignItems: "center", justifyContent: "center",
  },
  cancelarTexto: { color: "#FFFFFF", fontWeight: "bold", fontSize: 15 },
  desactivado: { opacity: 0.6 },
  error: { color: "#B34263", textAlign: "center", marginBottom: 20 },
  enlace: { color: "#168B91", fontWeight: "bold" },
});
