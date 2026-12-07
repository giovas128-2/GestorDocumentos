import { useRouter } from "expo-router";
import { sendPasswordResetEmail } from "firebase/auth";
import { useState } from "react";
import {
    ActivityIndicator,
    Alert,
    KeyboardAvoidingView,
    Platform,
    Pressable,
    StyleSheet,
    Text,
    TextInput,
    View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { auth } from "../services/firebase";

export default function RecuperarContrasena() {
  const router = useRouter();

  const [correo, setCorreo] = useState("");
  const [cargando, setCargando] = useState(false);

  const recuperarContrasena = async () => {
    const email = correo.trim().toLowerCase();

    if (!email) {
      Alert.alert("Aviso", "Ingresa tu correo institucional.");
      return;
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      Alert.alert("Aviso", "Ingresa un correo válido.");
      return;
    }

    try {
      setCargando(true);

      await sendPasswordResetEmail(auth, email);

      Alert.alert(
        "Solicitud recibida",
        "Si el correo está registrado, recibirás un enlace para restablecer tu contraseña. Revisa también la carpeta de spam.",
        [
          {
            text: "Aceptar",
            onPress: () => router.back(),
          },
        ],
      );
    } catch (error: unknown) {
      const codigo =
        typeof error === "object" && error !== null && "code" in error
          ? String(error.code)
          : "";

      if (codigo === "auth/user-not-found") {
        Alert.alert(
          "Solicitud recibida",
          "Si el correo está registrado, recibirás un enlace para restablecer tu contraseña.",
        );
        return;
      }

      let mensaje = "No se pudo procesar la solicitud.";

      if (codigo === "auth/network-request-failed") {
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
        <Pressable onPress={() => router.back()}>
          <Text style={styles.flecha}>‹</Text>
        </Pressable>

        <Text style={styles.titulo}>Recuperar contraseña</Text>
      </View>

      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <View style={styles.contenido}>
          <Text style={styles.descripcion}>
            Escribe tu correo institucional.
          </Text>

          <Text style={styles.label}>Correo</Text>

          <TextInput
            style={styles.input}
            placeholder="ana@escuela.edu"
            placeholderTextColor="#89939C"
            value={correo}
            onChangeText={setCorreo}
            keyboardType="email-address"
            autoCapitalize="none"
            autoComplete="email"
          />

          <Pressable
            style={[styles.boton, cargando && { opacity: 0.6 }]}
            onPress={recuperarContrasena}
            disabled={cargando}
          >
            {cargando ? (
              <ActivityIndicator color="#FFFFFF" />
            ) : (
              <Text style={styles.textoBoton}>ENVIAR ENLACE</Text>
            )}
          </Pressable>

          <Text style={styles.nota}>
            Recibirás un correo con las instrucciones para establecer una nueva
            contraseña.
          </Text>
        </View>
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
    gap: 22,
  },
  flecha: {
    fontSize: 34,
    color: "#253247",
  },
  titulo: {
    fontSize: 21,
    fontWeight: "bold",
    color: "#253247",
  },
  contenido: {
    paddingHorizontal: 25,
    paddingTop: 45,
  },
  descripcion: {
    fontSize: 15,
    color: "#687386",
    marginBottom: 20,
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
  },
  boton: {
    backgroundColor: "#21A7AB",
    borderRadius: 10,
    height: 55,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 28,
  },
  textoBoton: {
    color: "#FFFFFF",
    fontWeight: "bold",
    fontSize: 16,
  },
  nota: {
    fontSize: 13,
    color: "#89939C",
    textAlign: "center",
    marginTop: 16,
    lineHeight: 20,
  },
});
