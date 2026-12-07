import { useRouter } from "expo-router";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

export default function Bienvenida() {
  const router = useRouter();
  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <View style={styles.logo}>
          <Text style={styles.logoLetra}>N</Text>
        </View>
        <Text style={styles.marca}>DOCUNORMAS</Text>
      </View>

      <View style={styles.contenido}>
        <Text style={styles.titulo}>Gestión segura de documentos</Text>

        <Text style={styles.subtitulo}>
          Organiza, consulta y comparte tus archivos.
        </Text>

        <View style={styles.botones}>
          {/* BOTÓN INICIAR SESIÓN */}
          <Pressable
            style={styles.botonPrincipal}
            onPress={() => router.push("/iniciar-sesion")}
          >
            <Text style={styles.textoPrincipal}>INICIAR SESIÓN</Text>
          </Pressable>

          {/* BOTÓN CREAR CUENTA */}
          <Pressable
            style={styles.botonSecundario}
            onPress={() => router.push("/crear-cuenta")}
          >
            <Text style={styles.textoSecundario}>CREAR CUENTA</Text>
          </Pressable>
        </View>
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
    height: 95,
    backgroundColor: "#E5F8F8",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 12,
  },
  logo: {
    width: 42,
    height: 46,
    borderWidth: 2,
    borderColor: "#20A6AA",
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  logoLetra: {
    fontSize: 25,
    fontWeight: "bold",
    color: "#253247",
  },
  marca: {
    fontSize: 19,
    fontWeight: "bold",
    color: "#D8A62D",
  },
  contenido: {
    flex: 1,
    paddingHorizontal: 25,
    justifyContent: "center",
    alignItems: "center",
    paddingBottom: 100,
  },
  titulo: {
    fontSize: 22,
    fontWeight: "bold",
    color: "#253247",
    textAlign: "center",
  },
  subtitulo: {
    fontSize: 14,
    color: "#7B8290",
    textAlign: "center",
    marginTop: 12,
  },
  botones: {
    width: "100%",
    marginTop: 65,
    gap: 14,
  },
  botonPrincipal: {
    backgroundColor: "#21A7AB",
    paddingVertical: 16,
    borderRadius: 10,
    alignItems: "center",
  },
  textoPrincipal: {
    color: "#FFFFFF",
    fontWeight: "bold",
    fontSize: 15,
  },
  botonSecundario: {
    borderWidth: 2,
    borderColor: "#DC6485",
    backgroundColor: "#FFF2F5",
    paddingVertical: 15,
    borderRadius: 10,
    alignItems: "center",
  },
  textoSecundario: {
    color: "#CA4569",
    fontWeight: "bold",
    fontSize: 15,
  },
});
