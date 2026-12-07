import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { onAuthStateChanged, type User } from "firebase/auth";
import { useEffect, useState } from "react";
import { ActivityIndicator, View } from "react-native";
import { auth } from "../services/firebase";

export default function RootLayout() {
  const [usuario, setUsuario] = useState<User | null>(null);
  const [verificando, setVerificando] = useState(true);

  useEffect(() => {
    const cancelar = onAuthStateChanged(auth, (user) => {
      setUsuario(user);
      setVerificando(false);
    });

    return cancelar;
  }, []);

  if (verificando) {
    return (
      <View
        style={{
          flex: 1,
          justifyContent: "center",
          alignItems: "center",
          backgroundColor: "#FFFFFF",
        }}
      >
        <ActivityIndicator size="large" color="#21A7AB" />
      </View>
    );
  }

  return (
    <>
      <Stack screenOptions={{ headerShown: false }}>
        <Stack.Screen name="index" />
        <Stack.Screen name="iniciar-sesion" />
        <Stack.Screen name="crear-cuenta" />
        <Stack.Screen name="recuperar-contrasena" />

        <Stack.Protected guard={!!usuario} redirectTo="/iniciar-sesion">
          <Stack.Screen name="inicio" />
          <Stack.Screen name="mis-documentos" />
          <Stack.Screen name="detalle-documento" />
          <Stack.Screen name="editar-documento" />
          <Stack.Screen name="confirmar-eliminar" />
          <Stack.Screen name="papelera" />
          <Stack.Screen name="favoritos" />
          <Stack.Screen name="perfil" />
          <Stack.Screen name="editar-perfil" />
          <Stack.Screen name="subir-documento" />
        </Stack.Protected>
      </Stack>

      <StatusBar style="dark" />
    </>
  );
}
