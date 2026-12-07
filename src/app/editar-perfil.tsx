import { useRouter } from "expo-router";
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

export default function EditarPerfil() {
  const router = useRouter();
  const [nombre, setNombre] = useState("");
  const [matricula, setMatricula] = useState("");
  const [correo, setCorreo] = useState("");
  const [cargando, setCargando] = useState(true);
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let activo = true;
    const usuario = auth.currentUser;
    if (!usuario) {
      setError("Debes iniciar sesión para editar tu perfil.");
      setCargando(false);
      return;
    }

    const cargar = async () => {
      try {
        const registro = await getDoc(doc(db, "usuarios", usuario.uid));
        if (!activo) return;
        if (!registro.exists() || registro.data().uid !== usuario.uid) {
          setError("No se encontró tu perfil en Firebase.");
          return;
        }
        const datos = registro.data();
        setNombre(String(datos.nombreCompleto ?? ""));
        setMatricula(String(datos.matricula ?? ""));
        setCorreo(usuario.email ?? String(datos.correo ?? ""));
        setError("");
      } catch (err) {
        console.warn("No se pudo cargar el perfil:", err);
        if (activo) setError("No se pudo cargar tu perfil.");
      } finally {
        if (activo) setCargando(false);
      }
    };

    void cargar();
    return () => { activo = false; };
  }, []);

  const guardar = async () => {
    const usuario = auth.currentUser;
    if (!usuario || guardando) return;

    const nombreLimpio = nombre.trim();
    const matriculaLimpia = matricula.trim();

    if (nombreLimpio.length < 2 || nombreLimpio.length > 100) {
      Alert.alert("Nombre no válido", "Escribe un nombre de 2 a 100 caracteres.");
      return;
    }
    if (matriculaLimpia.length < 1 || matriculaLimpia.length > 30) {
      Alert.alert("Matrícula no válida", "Escribe una matrícula de 1 a 30 caracteres.");
      return;
    }

    try {
      setGuardando(true);
      const referencia = doc(db, "usuarios", usuario.uid);
      const registro = await getDoc(referencia);
      if (!registro.exists() || registro.data().uid !== usuario.uid) {
        Alert.alert("Acceso denegado", "No se pudo verificar tu cuenta.");
        return;
      }

      await updateDoc(referencia, {
        nombreCompleto: nombreLimpio,
        matricula: matriculaLimpia,
        actualizadoEn: serverTimestamp(),
      });
      Alert.alert("Perfil actualizado", "Tus cambios se guardaron en Firebase.", [
        { text: "Aceptar", onPress: () => router.back() },
      ]);
    } catch (err: any) {
      console.warn("No se pudo editar el perfil:", err?.code);
      Alert.alert(
        "No se pudo guardar",
        err?.code === "permission-denied"
          ? "Debes publicar las nuevas reglas de Firestore para permitir editar tu perfil."
          : "Revisa tu conexión e inténtalo nuevamente."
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
        <Text style={styles.titulo}>Editar perfil</Text>
      </View>

      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        {cargando ? (
          <ActivityIndicator color="#21A7AB" size="large" style={styles.cargando} />
        ) : error ? (
          <View style={styles.cuerpo}>
            <Text style={styles.error}>{error}</Text>
          </View>
        ) : (
          <ScrollView
            contentContainerStyle={styles.cuerpo}
            keyboardShouldPersistTaps="handled"
          >
            <Text style={styles.label}>Nombre completo</Text>
            <TextInput
              style={styles.input}
              value={nombre}
              onChangeText={setNombre}
              placeholder="Tu nombre"
              autoCapitalize="words"
              maxLength={100}
            />

            <Text style={styles.label}>Matrícula</Text>
            <TextInput
              style={styles.input}
              value={matricula}
              onChangeText={setMatricula}
              placeholder="Tu matrícula"
              autoCapitalize="none"
              maxLength={30}
            />

            <Text style={styles.label}>Correo electrónico</Text>
            <View style={styles.correoCaja}>
              <Text style={styles.correoTexto}>{correo}</Text>
            </View>
            <Text style={styles.nota}>
              El correo se administra desde Firebase Authentication y no se
              cambia desde esta pantalla.
            </Text>

            <Pressable
              style={[styles.boton, guardando && { opacity: 0.6 }]}
              disabled={guardando}
              onPress={guardar}
            >
              {guardando ? (
                <ActivityIndicator color="#FFFFFF" />
              ) : (
                <Text style={styles.botonTexto}>GUARDAR CAMBIOS</Text>
              )}
            </Pressable>
            <Pressable
              style={styles.cancelar}
              disabled={guardando}
              onPress={() => router.back()}
            >
              <Text style={styles.cancelarTexto}>CANCELAR</Text>
            </Pressable>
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
  flecha: { color: "#253247", fontSize: 34 },
  titulo: { color: "#253247", fontSize: 22, fontWeight: "bold" },
  cargando: { marginTop: 55 },
  cuerpo: { paddingHorizontal: 24, paddingTop: 32, paddingBottom: 45 },
  label: { fontSize: 14, color: "#687386", marginBottom: 7 },
  input: {
    backgroundColor: "#EDF8F8", borderColor: "#21A7AB", borderWidth: 2,
    height: 55, borderRadius: 10, paddingHorizontal: 15, fontSize: 16,
    color: "#253247", marginBottom: 24,
  },
  correoCaja: {
    backgroundColor: "#F2F4F5", borderColor: "#CBD4D8", borderWidth: 1,
    height: 55, borderRadius: 10, justifyContent: "center", paddingHorizontal: 15,
  },
  correoTexto: { fontSize: 15, color: "#687386" },
  nota: {
    marginTop: 10, fontSize: 12, color: "#7B8290", lineHeight: 18, marginBottom: 34,
  },
  boton: {
    height: 55, borderRadius: 10, backgroundColor: "#21A7AB",
    alignItems: "center", justifyContent: "center",
  },
  botonTexto: { color: "#FFFFFF", fontWeight: "bold", fontSize: 15 },
  cancelar: {
    height: 53, marginTop: 12, borderRadius: 10, borderWidth: 2,
    borderColor: "#DC6485", backgroundColor: "#FFF2F5",
    alignItems: "center", justifyContent: "center",
  },
  cancelarTexto: { color: "#CA4569", fontWeight: "bold", fontSize: 15 },
  error: { textAlign: "center", color: "#B34263" },
});
