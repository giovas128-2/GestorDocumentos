import * as DocumentPicker from "expo-document-picker";
import { useRouter } from "expo-router";
import { useState } from "react";

import { Directory, File, Paths } from "expo-file-system";
import * as FileSystemLegacy from "expo-file-system/legacy";

import { collection, doc, serverTimestamp, setDoc } from "firebase/firestore";

import { auth, db } from "../services/firebase";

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

type Archivo = {
  uri: string;
  nombre: string;
  tamano: number;
  extension: string;
};

const LIMITE = 20 * 1024 * 1024;
const EXTENSIONES = ["pdf", "docx", "xlsx", "pptx"];
const CATEGORIAS = ["Trabajo", "Personal", "Escolar"];

export default function SubirDocumento() {
  const [guardando, setGuardando] = useState(false);
  const router = useRouter();

  const [archivo, setArchivo] = useState<Archivo | null>(null);
  const [nombre, setNombre] = useState("");
  const [categoria, setCategoria] = useState("Trabajo");

  const seleccionarArchivo = async () => {
    try {
      const resultado = await DocumentPicker.getDocumentAsync({
        type: [
          "application/pdf",
          "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
          "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
          "application/vnd.openxmlformats-officedocument.presentationml.presentation",
        ],
        copyToCacheDirectory: false,
        multiple: false,
      });

      if (resultado.canceled || !resultado.assets?.length) {
        return;
      }

      const seleccionado = resultado.assets[0];

      const extension = seleccionado.name.split(".").pop()?.toLowerCase() ?? "";

      if (!EXTENSIONES.includes(extension)) {
        Alert.alert(
          "Archivo no permitido",
          "Selecciona un PDF, DOCX, XLSX o PPTX.",
        );
        return;
      }

      if (seleccionado.size === undefined) {
        Alert.alert(
          "No se pudo verificar",
          "No conocemos el tamaño del archivo.",
        );
        return;
      }

      if (seleccionado.size > LIMITE) {
        Alert.alert(
          "Archivo demasiado grande",
          "El tamaño máximo permitido es de 20 MB.",
        );
        return;
      }

      setArchivo({
        uri: seleccionado.uri,
        nombre: seleccionado.name,
        tamano: seleccionado.size,
        extension,
      });

      setNombre(seleccionado.name.replace(/\.[^.]+$/, ""));
    } catch (error) {
      console.error("Error al seleccionar:", error);

      Alert.alert("Error", "No se pudo seleccionar el archivo.");
    }
  };

  const confirmarSalida = (salir: () => void) => {
    if (guardando) return;

    if (archivo !== null || nombre.trim().length > 0) {
      Alert.alert(
        "Salir de la subida",
        "Si sales ahora, perderás los cambios que no hayas guardado.",
        [
          { text: "Cancelar", style: "cancel" },
          { text: "Salir", onPress: salir },
        ],
      );
      return;
    }

    salir();
  };

  const navegarDesdeSubir = (
    destino: "/inicio" | "/mis-documentos" | "/favoritos" | "/perfil",
  ) => confirmarSalida(() => router.replace(destino));

  const guardarDocumento = async () => {
    if (guardando) return;

    if (!archivo) {
      Alert.alert("Aviso", "Selecciona un archivo.");
      return;
    }

    if (!nombre.trim()) {
      Alert.alert("Aviso", "Escribe un nombre.");
      return;
    }

    const usuario = auth.currentUser;

    if (!usuario) {
      Alert.alert("Error", "Debes iniciar sesión.");
      return;
    }

    let archivoGuardado: File | null = null;

    try {
      setGuardando(true);

      // Generar identificador para el documento
      const documentoRef = doc(collection(db, "documentos"));

      // Crear carpeta permanente en el celular
      const carpeta = new Directory(Paths.document, "docunormas", usuario.uid);

      carpeta.create({
        idempotent: true,
        intermediates: true,
      });

      // Nombre único del archivo local
      const nombreLocal = `${documentoRef.id}.${archivo.extension}`;

      const destino = new File(carpeta, nombreLocal);

      // Copiar el documento usando el acceso otorgado
      // por el selector de archivos de Android
      await FileSystemLegacy.copyAsync({
        from: archivo.uri,
        to: destino.uri,
      });

      // Verificar que el archivo se haya copiado
      if (!destino.exists) {
        throw new Error("No se pudo copiar el documento.");
      }

      archivoGuardado = destino;

      // Preparar nombre visible
      const extension = `.${archivo.extension}`;

      const nombreBase = nombre.trim().toLowerCase().endsWith(extension)
        ? nombre.trim().slice(0, -extension.length)
        : nombre.trim();

      // Guardar solo los metadatos en Firestore
      await setDoc(documentoRef, {
        usuarioId: usuario.uid,
        nombre: `${nombreBase}.${archivo.extension}`,
        nombreOriginal: archivo.nombre,
        tipo: archivo.extension.toUpperCase(),
        categoria: categoria,
        tamanoBytes: archivo.tamano,
        nombreLocal: nombreLocal,
        almacenamiento: "local",
        favorito: false,
        descripcion: "",
        creadoEn: serverTimestamp(),
      });

      Alert.alert(
        "¡Documento guardado!",
        "El archivo se guardó en tu celular y sus datos en Firebase.",
        [
          {
            text: "Ver mis documentos",
            onPress: () => router.replace("/mis-documentos"),
          },
        ],
      );
    } catch (error) {
      console.error("Error al guardar:", error);

      // Evitar dejar una copia local si falla el registro
      if (archivoGuardado?.exists) {
        try {
          archivoGuardado.delete();
        } catch {
          console.warn("No se pudo limpiar el archivo local.");
        }
      }

      Alert.alert("Error", "No se pudo guardar el documento.");
    } finally {
      setGuardando(false);
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <Pressable onPress={() => confirmarSalida(() => router.back())}>
          <Text style={styles.flecha}>‹</Text>
        </Pressable>

        <Text style={styles.titulo}>Subir documento</Text>
      </View>

      <ScrollView contentContainerStyle={styles.contenido}>
        <Pressable style={styles.selector} onPress={seleccionarArchivo}>
          <Text style={styles.icono}>⇧</Text>

          <Text style={styles.textoSelector}>Seleccionar archivo</Text>

          <Text style={styles.tipos}>PDF, DOCX, XLSX o PPTX · máx. 20 MB</Text>
        </Pressable>

        {archivo && (
          <View style={styles.archivoSeleccionado}>
            <Text style={styles.nombreArchivo}>📄 {archivo.nombre}</Text>

            <Text style={styles.tamano}>
              {(archivo.tamano / 1024 / 1024).toFixed(2)} MB
            </Text>
          </View>
        )}

        <Text style={styles.label}>Nombre del documento</Text>

        <TextInput
          style={styles.input}
          placeholder="Ej. Informe mensual"
          placeholderTextColor="#89939C"
          value={nombre}
          onChangeText={setNombre}
        />

        <Text style={styles.label}>Categoría</Text>

        <View style={styles.categorias}>
          {CATEGORIAS.map((item) => (
            <Pressable
              key={item}
              style={[
                styles.categoria,
                categoria === item && styles.categoriaActiva,
              ]}
              onPress={() => setCategoria(item)}
            >
              <Text
                style={[
                  styles.textoCategoria,
                  categoria === item && styles.textoActivo,
                ]}
              >
                {item}
              </Text>
            </Pressable>
          ))}
        </View>

        <Pressable
          style={[styles.botonGuardar, guardando && { opacity: 0.6 }]}
          onPress={guardarDocumento}
          disabled={guardando}
        >
          <Text style={styles.textoGuardar}>
            {guardando ? "GUARDANDO..." : "GUARDAR DOCUMENTO"}
          </Text>
        </Pressable>

        <Text style={styles.nota}>
          Tus documentos se guardarán en este dispositivo. Su información se
          registrará en Firebase.
        </Text>
      </ScrollView>

      <View style={styles.navegacion}>
        <Pressable style={styles.tab} onPress={() => navegarDesdeSubir("/inicio")}>
          <Text style={styles.tabIcono}>⌂</Text>
          <Text style={styles.tabTexto}>Inicio</Text>
        </Pressable>
        <Pressable style={styles.tab} onPress={() => navegarDesdeSubir("/mis-documentos")}>
          <Text style={styles.tabIcono}>▣</Text>
          <Text style={styles.tabTexto}>Docs</Text>
        </Pressable>
        <View style={styles.tab}>
          <View style={styles.iconoSubir}>
            <Text style={styles.simboloSubir}>+</Text>
          </View>
          <Text style={[styles.tabTexto, styles.tabActivo]}>Subir</Text>
        </View>
        <Pressable style={styles.tab} onPress={() => navegarDesdeSubir("/favoritos")}>
          <Text style={styles.tabIcono}>★</Text>
          <Text style={styles.tabTexto}>Favoritos</Text>
        </Pressable>
        <Pressable style={styles.tab} onPress={() => navegarDesdeSubir("/perfil")}>
          <Text style={styles.tabIcono}>●</Text>
          <Text style={styles.tabTexto}>Perfil</Text>
        </Pressable>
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
    height: 80,
    backgroundColor: "#E5F8F8",
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 22,
    gap: 20,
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
    paddingHorizontal: 24,
    paddingTop: 35,
    paddingBottom: 45,
  },
  selector: {
    borderWidth: 2,
    borderStyle: "dashed",
    borderColor: "#21A7AB",
    borderRadius: 12,
    backgroundColor: "#F0FAFA",
    alignItems: "center",
    paddingVertical: 28,
    paddingHorizontal: 12,
    marginBottom: 24,
  },
  icono: {
    fontSize: 30,
    color: "#253247",
  },
  textoSelector: {
    fontSize: 19,
    color: "#253247",
    fontWeight: "bold",
    marginTop: 5,
  },
  tipos: {
    fontSize: 12,
    color: "#7B8290",
    marginTop: 10,
    textAlign: "center",
  },
  archivoSeleccionado: {
    backgroundColor: "#FFF2F5",
    borderRadius: 10,
    padding: 14,
    marginBottom: 22,
    borderWidth: 1,
    borderColor: "#DC6485",
  },
  nombreArchivo: {
    fontSize: 14,
    color: "#253247",
  },
  tamano: {
    fontSize: 12,
    color: "#7B8290",
    marginTop: 5,
  },
  label: {
    fontSize: 14,
    color: "#687386",
    marginBottom: 7,
  },
  input: {
    height: 55,
    borderWidth: 2,
    borderColor: "#21A7AB",
    backgroundColor: "#EDF8F8",
    borderRadius: 10,
    paddingHorizontal: 15,
    fontSize: 16,
    color: "#253247",
    marginBottom: 23,
  },
  categorias: {
    flexDirection: "row",
    gap: 9,
    marginBottom: 38,
  },
  categoria: {
    flex: 1,
    paddingVertical: 13,
    borderRadius: 10,
    borderWidth: 1.5,
    borderColor: "#DC6485",
    backgroundColor: "#FFF2F5",
    alignItems: "center",
  },
  categoriaActiva: {
    backgroundColor: "#21A7AB",
    borderColor: "#21A7AB",
  },
  textoCategoria: {
    color: "#CA4569",
    fontSize: 13,
    fontWeight: "bold",
  },
  textoActivo: {
    color: "#FFFFFF",
  },
  botonGuardar: {
    backgroundColor: "#21A7AB",
    borderRadius: 10,
    height: 55,
    alignItems: "center",
    justifyContent: "center",
  },
  textoGuardar: {
    fontSize: 15,
    fontWeight: "bold",
    color: "#FFFFFF",
  },
  nota: {
    fontSize: 12,
    color: "#7B8290",
    textAlign: "center",
    marginTop: 18,
    lineHeight: 19,
  },
  navegacion: {
    height: 70,
    backgroundColor: "#F2FAFA",
    flexDirection: "row",
    borderTopWidth: 1,
    borderColor: "#E5E9EB",
  },
  tab: { flex: 1, alignItems: "center", justifyContent: "center" },
  tabIcono: { fontSize: 22, color: "#253247" },
  tabTexto: { fontSize: 11, color: "#687386", marginTop: 2 },
  tabActivo: { color: "#168B91", fontWeight: "bold" },
  iconoSubir: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: "#21A7AB",
    alignItems: "center",
    justifyContent: "center",
  },
  simboloSubir: { fontSize: 26, color: "#FFFFFF" },
});
