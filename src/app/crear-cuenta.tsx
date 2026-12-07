import { useRouter } from "expo-router";
import { createUserWithEmailAndPassword, signOut } from "firebase/auth";
import { doc, serverTimestamp, setDoc } from "firebase/firestore";
import { useState } from "react";
import {
    ActivityIndicator,
    Alert,
    Pressable,
    ScrollView,
    StyleSheet,
    Text,
    TextInput,
    View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { auth, db } from "../services/firebase";

export default function CrearCuenta() {
  const router = useRouter();

  const [nombre, setNombre] = useState("");
  const [matricula, setMatricula] = useState("");
  const [correo, setCorreo] = useState("");
  const [contrasena, setContrasena] = useState("");
  const [cargando, setCargando] = useState(false);

  const registrar = async () => {
    if (!nombre.trim() || !matricula.trim() || !correo.trim() || !contrasena) {
      Alert.alert("Aviso", "Completa todos los campos.");
      return;
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(correo.trim())) {
      Alert.alert("Aviso", "Ingresa un correo válido.");
      return;
    }

    if (contrasena.length < 6) {
      Alert.alert("Aviso", "La contraseña debe tener al menos 6 caracteres.");
      return;
    }

    let usuarioCreado = false;

    try {
      setCargando(true);

      const email = correo.trim().toLowerCase();

      const resultado = await createUserWithEmailAndPassword(
        auth,
        email,
        contrasena,
      );

      usuarioCreado = true;

      await setDoc(doc(db, "usuarios", resultado.user.uid), {
        uid: resultado.user.uid,
        nombreCompleto: nombre.trim(),
        matricula: matricula.trim(),
        correo: email,
        creadoEn: serverTimestamp(),
      });

      // Temporalmente regresamos al inicio de sesión.
      await signOut(auth);

      Alert.alert("¡Registro exitoso!", "Tu cuenta fue creada correctamente.", [
        {
          text: "Iniciar sesión",
          onPress: () => router.replace("/iniciar-sesion"),
        },
      ]);
    } catch (error: any) {
      let mensaje = "No se pudo completar el registro.";

      if (error.code === "auth/email-already-in-use") {
        mensaje = "Este correo ya está registrado.";
      } else if (error.code === "auth/weak-password") {
        mensaje = "Elige una contraseña más segura.";
      } else if (error.code === "auth/network-request-failed") {
        mensaje = "Revisa tu conexión a Internet.";
      } else if (usuarioCreado) {
        mensaje =
          "La cuenta se creó en Authentication, pero ocurrió un problema al guardar el perfil o finalizar la sesión. Revisa Firestore antes de intentar registrarte otra vez.";
      }

      Alert.alert("Error", mensaje);
      console.error("Error de registro:", error);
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
        <Text style={styles.titulo}>Crear cuenta</Text>
      </View>

      <ScrollView
        contentContainerStyle={styles.contenido}
        keyboardShouldPersistTaps="handled"
      >
        <Text style={styles.label}>Nombre completo</Text>
        <TextInput
          style={styles.input}
          placeholder="Ana Martínez"
          value={nombre}
          onChangeText={setNombre}
          autoCapitalize="words"
        />

        <Text style={styles.label}>Matrícula</Text>
        <TextInput
          style={styles.input}
          placeholder="20261234"
          value={matricula}
          onChangeText={setMatricula}
          autoCapitalize="none"
        />

        <Text style={styles.label}>Correo institucional</Text>
        <TextInput
          style={styles.input}
          placeholder="ana@escuela.edu"
          value={correo}
          onChangeText={setCorreo}
          keyboardType="email-address"
          autoCapitalize="none"
        />

        <Text style={styles.label}>Contraseña</Text>
        <TextInput
          style={styles.input}
          placeholder="Mínimo 6 caracteres"
          value={contrasena}
          onChangeText={setContrasena}
          secureTextEntry
        />

        <Pressable style={styles.boton} onPress={registrar} disabled={cargando}>
          {cargando ? (
            <ActivityIndicator color="#FFFFFF" />
          ) : (
            <Text style={styles.textoBoton}>REGISTRARME</Text>
          )}
        </Pressable>
      </ScrollView>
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
    paddingHorizontal: 25,
    gap: 22,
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
  contenido: {
    paddingHorizontal: 25,
    paddingTop: 25,
    paddingBottom: 50,
  },
  label: {
    fontSize: 14,
    color: "#687386",
    marginBottom: 6,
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
    marginBottom: 18,
  },
  boton: {
    backgroundColor: "#21A7AB",
    borderRadius: 10,
    height: 55,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 25,
  },
  textoBoton: {
    color: "#FFFFFF",
    fontWeight: "bold",
    fontSize: 16,
  },
});
