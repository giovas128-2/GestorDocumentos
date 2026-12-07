import { useRouter } from "expo-router";
import { signOut } from "firebase/auth";
import { useState } from "react";
import {
    Alert,
    Pressable,
    ScrollView,
    StyleSheet,
    Text,
    TextInput,
    View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { auth } from "../services/firebase";
const categorias = ["Trabajo", "Personal", "Escolar"];

export default function Inicio() {
  const [busqueda, setBusqueda] = useState("");
  const router = useRouter();

  const proximamente = (funcion: string) => {
    Alert.alert(
      funcion,
      "Implementaremos esta función en las siguientes pantallas.",
    );
  };

  const cerrarSesion = () => {
    Alert.alert("Cerrar sesión", "¿Deseas salir de Docunormas?", [
      { text: "Cancelar", style: "cancel" },
      {
        text: "Cerrar sesión",
        onPress: async () => {
          try {
            await signOut(auth);
          } catch {
            Alert.alert("Error", "No se pudo cerrar sesión.");
          }
        },
      },
    ]);
  };

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <Pressable
          onPress={() =>
            Alert.alert("Menú", "Docunormas", [
              { text: "Papelera", onPress: () => router.push("/papelera") },
              { text: "Cancelar", style: "cancel" },
            ])
          }
        >
          <Text style={styles.menu}>☰</Text>
        </Pressable>

        <Text style={styles.headerTitulo}>Inicio</Text>

        <Pressable style={styles.avatar} onPress={cerrarSesion}>
          <Text style={styles.avatarTexto}>N</Text>
        </Pressable>
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.contenido}
      >
        <TextInput
          style={styles.buscador}
          placeholder="⌕  Buscar documentos"
          placeholderTextColor="#7B8290"
          value={busqueda}
          onChangeText={setBusqueda}
        />

        {busqueda.trim().length > 0 && (
          <Text style={styles.aviso}>
            Todavía no hay documentos para buscar.
          </Text>
        )}

        <Text style={styles.tituloSeccion}>Categorías</Text>

        <View style={styles.categorias}>
          {categorias.map((categoria) => (
            <Pressable
              key={categoria}
              style={styles.categoria}
              onPress={() => proximamente(`Categoría: ${categoria}`)}
            >
              <Text style={styles.nombreCategoria}>{categoria}</Text>
              <Text style={styles.contador}>0</Text>
            </Pressable>
          ))}
        </View>

        <Text style={styles.tituloSeccion}>Documentos recientes</Text>

        <View style={styles.estadoVacio}>
          <Text style={styles.iconoDocumento}>▤</Text>
          <Text style={styles.textoVacio}>Todavía no tienes documentos</Text>
          <Text style={styles.subtextoVacio}>
            Los archivos que subas aparecerán aquí.
          </Text>
        </View>

        <Pressable
          style={styles.botonSubir}
          onPress={() => router.push("/subir-documento")}
        >
          <Text style={styles.textoSubir}>⇧ SUBIR DOCUMENTO</Text>
        </Pressable>
      </ScrollView>

      <View style={styles.navegacion}>
        {[
          { icono: "⌂", nombre: "Inicio" },
          { icono: "▤", nombre: "Docs" },
          { icono: "+", nombre: "Subir" },
          { icono: "★", nombre: "Favoritos" },
          { icono: "●", nombre: "Perfil" },
        ].map((item) => (
          <Pressable
            key={item.nombre}
            style={styles.tab}
            onPress={() => {
              if (item.nombre === "Docs") {
                router.push("/mis-documentos");
              } else if (item.nombre === "Subir") {
                router.push("/subir-documento");
              } else if (item.nombre === "Favoritos") {
                router.push("/favoritos");
              } else if (item.nombre !== "Inicio") {
                proximamente(item.nombre);
              }
            }}
          >
            <View
              style={[
                styles.iconoTab,
                item.nombre === "Subir" && styles.iconoSubir,
              ]}
            >
              <Text
                style={[
                  styles.simbolo,
                  item.nombre === "Subir" && styles.simboloSubir,
                ]}
              >
                {item.icono}
              </Text>
            </View>

            <Text
              style={[
                styles.nombreTab,
                item.nombre === "Inicio" && styles.tabActivo,
              ]}
            >
              {item.nombre}
            </Text>
          </Pressable>
        ))}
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
    height: 75,
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 22,
    backgroundColor: "#E5F8F8",
    gap: 20,
  },
  menu: {
    fontSize: 26,
    color: "#253247",
  },
  headerTitulo: {
    fontSize: 23,
    fontWeight: "bold",
    color: "#253247",
    flex: 1,
  },
  avatar: {
    width: 35,
    height: 35,
    borderWidth: 2,
    borderColor: "#21A7AB",
    borderRadius: 18,
    alignItems: "center",
    justifyContent: "center",
  },
  avatarTexto: {
    fontWeight: "bold",
    color: "#253247",
  },
  scroll: {
    flex: 1,
  },
  contenido: {
    paddingHorizontal: 22,
    paddingTop: 22,
    paddingBottom: 40,
  },
  buscador: {
    height: 48,
    borderWidth: 1.5,
    borderColor: "#21A7AB",
    borderRadius: 25,
    backgroundColor: "#F1FAFA",
    paddingHorizontal: 17,
    fontSize: 15,
    color: "#253247",
    marginBottom: 22,
  },
  tituloSeccion: {
    fontSize: 20,
    fontWeight: "bold",
    color: "#253247",
    marginBottom: 13,
  },
  categorias: {
    flexDirection: "row",
    gap: 10,
    marginBottom: 28,
  },
  categoria: {
    flex: 1,
    minHeight: 82,
    backgroundColor: "#FFF2F5",
    borderWidth: 1.5,
    borderColor: "#DC6485",
    borderRadius: 10,
    justifyContent: "center",
    alignItems: "center",
    padding: 5,
  },
  nombreCategoria: {
    fontSize: 13,
    color: "#253247",
    fontWeight: "500",
  },
  contador: {
    color: "#7B8290",
    fontSize: 12,
    marginTop: 5,
  },
  estadoVacio: {
    backgroundColor: "#FFF2F5",
    borderWidth: 1.5,
    borderColor: "#E8A2B6",
    borderRadius: 12,
    alignItems: "center",
    paddingVertical: 26,
    paddingHorizontal: 12,
    marginBottom: 25,
  },
  iconoDocumento: {
    fontSize: 32,
    color: "#21A7AB",
    marginBottom: 9,
  },
  textoVacio: {
    fontSize: 15,
    color: "#253247",
    fontWeight: "bold",
  },
  subtextoVacio: {
    color: "#7B8290",
    fontSize: 12,
    marginTop: 6,
    textAlign: "center",
  },
  aviso: {
    color: "#7B8290",
    marginBottom: 12,
  },
  botonSubir: {
    backgroundColor: "#21A7AB",
    height: 53,
    borderRadius: 10,
    justifyContent: "center",
    alignItems: "center",
  },
  textoSubir: {
    color: "#FFFFFF",
    fontWeight: "bold",
    fontSize: 15,
  },
  navegacion: {
    height: 70,
    backgroundColor: "#F2FAFA",
    flexDirection: "row",
    borderTopWidth: 1,
    borderColor: "#E5E9EB",
  },
  tab: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  iconoTab: {
    width: 34,
    height: 34,
    alignItems: "center",
    justifyContent: "center",
  },
  iconoSubir: {
    backgroundColor: "#21A7AB",
    borderRadius: 20,
  },
  simbolo: {
    fontSize: 22,
    color: "#253247",
  },
  simboloSubir: {
    color: "#FFFFFF",
    fontSize: 26,
  },
  nombreTab: {
    fontSize: 11,
    color: "#687386",
    marginTop: 2,
  },
  tabActivo: {
    color: "#168B91",
    fontWeight: "bold",
  },
});
