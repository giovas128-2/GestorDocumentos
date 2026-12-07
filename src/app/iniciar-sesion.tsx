import { useRouter } from "expo-router";
import { signInWithEmailAndPassword } from "firebase/auth";
import { useState } from "react";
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
import { auth } from "../services/firebase";

export default function IniciarSesion() {
  const router = useRouter();

  const [correo, setCorreo] = useState("");
  const [contrasena, setContrasena] = useState("");
  const [cargando, setCargando] = useState(false);

  const iniciarSesion = async () => {
    if (!correo.trim() || !contrasena) {
      Alert.alert("Aviso", "Completa todos los campos.");
      return;
    }

    if (!correo.includes("@")) {
      Alert.alert("Aviso", "Ingresa tu correo electrónico.");
      return;
    }

    try {
      setCargando(true);

      const resultado = await signInWithEmailAndPassword(
        auth,
        correo.trim().toLowerCase(),
        contrasena,
      );

      router.replace("/inicio");
    } catch (error: unknown) {
      const codigo =
        typeof error === "object" && error !== null && "code" in error
          ? String(error.code)
          : "";

      let mensaje = "No se pudo iniciar sesión.";

      if (
        codigo === "auth/invalid-credential" ||
        codigo === "auth/wrong-password" ||
        codigo === "auth/user-not-found"
      ) {
        mensaje = "Correo o contraseña incorrectos.";
      } else if (codigo === "auth/network-request-failed") {
        mensaje = "Revisa tu conexión a Internet.";
      } else if (codigo === "auth/too-many-requests") {
        mensaje = "Demasiados intentos. Intenta más tarde.";
      }

      Alert.alert("Error", mensaje);
    } finally {
      setCargando(false);
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <Pressable style={styles.regresar} onPress={() => router.back()}>
          <Text style={styles.flecha}>‹</Text>
        </Pressable>
        <Text style={styles.headerTitulo}>Iniciar sesión</Text>
      </View>

      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <ScrollView
          contentContainerStyle={styles.contenido}
          keyboardShouldPersistTaps="handled"
        >
          <Text style={styles.label}>Correo institucional</Text>

          <TextInput
            style={styles.input}
            placeholder="ejemplo@escuela.edu"
            placeholderTextColor="#89939C"
            value={correo}
            onChangeText={setCorreo}
            keyboardType="email-address"
            autoCapitalize="none"
            autoComplete="email"
          />

          <Text style={styles.label}>Contraseña</Text>

          <TextInput
            style={styles.input}
            placeholder="Ingresa tu contraseña"
            placeholderTextColor="#89939C"
            value={contrasena}
            onChangeText={setContrasena}
            secureTextEntry
            autoComplete="password"
          />

          <Pressable
            style={[styles.boton, cargando && { opacity: 0.6 }]}
            disabled={cargando}
            onPress={iniciarSesion}
          >
            {cargando ? (
              <ActivityIndicator color="#FFFFFF" />
            ) : (
              <Text style={styles.textoBoton}>ENTRAR</Text>
            )}
          </Pressable>

          <Pressable
            style={styles.recuperar}
            onPress={() => router.push("/recuperar-contrasena")}
          >
            <Text style={styles.textoRecuperar}>¿Olvidaste tu contraseña?</Text>
          </Pressable>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#FFFFFF",
  },
  header: {
    height: 85,
    backgroundColor: "#E5F8F8",
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 20,
  },
  regresar: {
    marginRight: 22,
    padding: 5,
  },
  flecha: {
    fontSize: 34,
    color: "#253247",
  },
  headerTitulo: {
    fontSize: 22,
    fontWeight: "bold",
    color: "#253247",
  },
  contenido: {
    paddingHorizontal: 25,
    paddingTop: 45,
    paddingBottom: 40,
  },
  label: {
    fontSize: 14,
    color: "#687386",
    marginBottom: 7,
  },
  input: {
    backgroundColor: "#EDF8F8",
    borderWidth: 2,
    borderColor: "#21A7AB",
    borderRadius: 10,
    height: 55,
    paddingHorizontal: 15,
    fontSize: 16,
    color: "#253247",
    marginBottom: 24,
  },
  boton: {
    backgroundColor: "#21A7AB",
    borderRadius: 10,
    height: 55,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 20,
  },
  textoBoton: {
    color: "#FFFFFF",
    fontWeight: "bold",
    fontSize: 16,
  },
  recuperar: {
    alignItems: "center",
    marginTop: 22,
  },
  textoRecuperar: {
    color: "#168B91",
    fontWeight: "bold",
    fontSize: 14,
  },
});
