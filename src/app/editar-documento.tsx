import { useLocalSearchParams, useRouter } from "expo-router";
import { doc, getDoc, serverTimestamp, updateDoc } from "firebase/firestore";
import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { auth, db } from "../services/firebase";

const CATEGORIAS = ["Trabajo", "Personal", "Escolar"] as const;

export default function EditarDocumento() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const [nombre, setNombre] = useState("");
  const [extension, setExtension] = useState("");
  const [categoria, setCategoria] = useState<string>("Trabajo");
  const [descripcion, setDescripcion] = useState("");
  const [cargando, setCargando] = useState(true);
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let activo = true;
    const usuario = auth.currentUser;
    if (!usuario || !id || Array.isArray(id)) {
      setError("No se encontró el documento o tu sesión.");
      setCargando(false);
      return;
    }

    const cargar = async () => {
      try {
        const registro = await getDoc(doc(db, "documentos", id));
        if (!activo) return;
        if (!registro.exists() || registro.data().usuarioId !== usuario.uid || registro.data().eliminado === true) {
          setError("No tienes acceso a este documento.");
          return;
        }

        const datos = registro.data();
        const tipo = String(datos.tipo ?? "").toLowerCase();
        if (!["pdf", "docx", "xlsx", "pptx"].includes(tipo)) {
          setError("Este tipo de archivo no se puede editar aquí.");
          return;
        }
        setExtension(tipo);
        const nombreCompleto = String(datos.nombre ?? "");
        const sufijo = "." + tipo;
        setNombre(nombreCompleto.toLowerCase().endsWith(sufijo)
          ? nombreCompleto.slice(0, -sufijo.length)
          : nombreCompleto);
        setCategoria(String(datos.categoria ?? "Trabajo"));
        setDescripcion(String(datos.descripcion ?? ""));
      } catch (e) {
        console.warn("No se pudo cargar el documento:", e);
        if (activo) setError("No se pudo cargar la información del documento.");
      } finally {
        if (activo) setCargando(false);
      }
    };

    void cargar();
    return () => { activo = false; };
  }, [id]);

  const guardar = async () => {
    if (guardando || !id || Array.isArray(id) || !auth.currentUser) return;
    const nombreBase = nombre.trim().replace(new RegExp("\\." + extension + "$", "i"), "").trim();
    const detalle = descripcion.trim();

    if (!nombreBase || nombreBase.length > 120 || nombreBase.includes("/") || nombreBase.includes("\\")) {
      Alert.alert("Nombre no válido", "Escribe un nombre de 1 a 120 caracteres sin barras.");
      return;
    }
    if (!CATEGORIAS.some((valor) => valor === categoria)) {
      Alert.alert("Categoría", "Elige una categoría válida.");
      return;
    }
    if (detalle.length > 500) {
      Alert.alert("Descripción", "La descripción admite un máximo de 500 caracteres.");
      return;
    }

    try {
      setGuardando(true);
      const referencia = doc(db, "documentos", id);
      const registro = await getDoc(referencia);
      if (!registro.exists() || registro.data().usuarioId !== auth.currentUser.uid || registro.data().eliminado === true) {
        Alert.alert("Acceso denegado", "No puedes editar este documento.");
        return;
      }
      await updateDoc(referencia, {
        nombre: nombreBase + "." + extension,
        categoria,
        descripcion: detalle,
        actualizadoEn: serverTimestamp(),
      });
      Alert.alert("Cambios guardados", "La información se actualizó en Firebase.", [
        { text: "Aceptar", onPress: () => router.back() },
      ]);
    } catch (e: any) {
      console.warn("Error al actualizar el documento:", e?.code);
      Alert.alert(
        "No se pudo guardar",
        e?.code === "permission-denied"
          ? "Revisa las reglas de Firestore: debes permitir editar los metadatos del propietario."
          : "Comprueba tu conexión e inténtalo de nuevo."
      );
    } finally {
      setGuardando(false);
    }
  };

  return (
    <SafeAreaView style={styles.contenedor}>
      <View style={styles.encabezado}>
        <Pressable onPress={() => router.back()} hitSlop={12}>
          <Text style={styles.flecha}>‹</Text>
        </Pressable>
        <Text style={styles.titulo}>Editar información</Text>
      </View>

      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        {cargando ? (
          <ActivityIndicator size="large" color="#21A7AB" style={{ marginTop: 55 }} />
        ) : error ? (
          <View style={styles.cuerpo}>
            <Text style={styles.error}>{error}</Text>
          </View>
        ) : (
          <ScrollView contentContainerStyle={styles.cuerpo} keyboardShouldPersistTaps="handled">
            <Text style={styles.label}>Nombre del documento</Text>
            <TextInput
              style={styles.input}
              value={nombre}
              onChangeText={setNombre}
              placeholder="Nombre sin extensión"
              maxLength={124}
            />
            <Text style={styles.ayuda}>Extensión conservada: .{extension}</Text>

            <Text style={styles.label}>Categoría</Text>
            <View style={styles.categorias}>
              {CATEGORIAS.map((item) => (
                <Pressable
                  key={item}
                  onPress={() => setCategoria(item)}
                  style={[styles.chip, categoria === item && styles.chipActivo]}
                >
                  <Text style={[styles.chipTexto, categoria === item && styles.chipTextoActivo]}>
                    {item}
                  </Text>
                </Pressable>
              ))}
            </View>

            <Text style={styles.label}>Descripción</Text>
            <TextInput
              style={[styles.input, styles.descripcion]}
              value={descripcion}
              onChangeText={setDescripcion}
              placeholder="Describe brevemente este documento"
              multiline
              maxLength={500}
              textAlignVertical="top"
            />
            <Text style={styles.ayuda}>{descripcion.length}/500 caracteres</Text>

            <Pressable
              style={[styles.boton, guardando && { opacity: 0.55 }]}
              disabled={guardando}
              onPress={guardar}
            >
              {guardando ? (
                <ActivityIndicator color="#FFFFFF" />
              ) : (
                <Text style={styles.botonTexto}>GUARDAR CAMBIOS</Text>
              )}
            </Pressable>
            <Pressable style={styles.cancelar} onPress={() => router.back()} disabled={guardando}>
              <Text style={styles.cancelarTexto}>CANCELAR</Text>
            </Pressable>
            <Text style={styles.nota}>
              Se modifica la información de Firestore, no el contenido del archivo local.
            </Text>
          </ScrollView>
        )}
      </KeyboardAvoidingView>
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
  cuerpo: { paddingHorizontal: 24, paddingTop: 30, paddingBottom: 45 },
  label: { fontSize: 14, color: "#687386", marginBottom: 7 },
  input: {
    borderWidth: 2, borderColor: "#21A7AB", borderRadius: 10,
    backgroundColor: "#EDF8F8", paddingHorizontal: 15, paddingVertical: 13,
    fontSize: 16, color: "#253247", marginBottom: 8,
  },
  ayuda: { fontSize: 12, color: "#7B8290", marginBottom: 23 },
  categorias: { flexDirection: "row", gap: 8, marginBottom: 24 },
  chip: {
    flex: 1, backgroundColor: "#FFF2F5", borderColor: "#DC6485",
    borderWidth: 1.5, borderRadius: 10, alignItems: "center", paddingVertical: 13,
  },
  chipActivo: { backgroundColor: "#21A7AB", borderColor: "#21A7AB" },
  chipTexto: { fontSize: 12, fontWeight: "bold", color: "#CA4569" },
  chipTextoActivo: { color: "#FFFFFF" },
  descripcion: { minHeight: 105, marginBottom: 7 },
  boton: {
    marginTop: 12, height: 55, borderRadius: 10, alignItems: "center",
    justifyContent: "center", backgroundColor: "#21A7AB",
  },
  botonTexto: { color: "#FFFFFF", fontSize: 15, fontWeight: "bold" },
  cancelar: {
    borderWidth: 2, borderColor: "#DC6485", borderRadius: 10,
    backgroundColor: "#FFF2F5", marginTop: 12, height: 52,
    alignItems: "center", justifyContent: "center",
  },
  cancelarTexto: { color: "#CA4569", fontSize: 15, fontWeight: "bold" },
  nota: { textAlign: "center", color: "#7B8290", fontSize: 12, marginTop: 18 },
  error: { textAlign: "center", color: "#B34263", fontSize: 15 },
});
