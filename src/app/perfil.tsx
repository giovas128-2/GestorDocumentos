import { useRouter } from "expo-router";
import { sendPasswordResetEmail, signOut } from "firebase/auth";
import { collection, doc, onSnapshot, query, where } from "firebase/firestore";
import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { auth, db } from "../services/firebase";

type DatosPerfil = {
  nombreCompleto: string;
  matricula: string;
  correo: string;
  fechaRegistro: number | null;
};

export default function Perfil() {
  const router = useRouter();
  const [perfil, setPerfil] = useState<DatosPerfil | null>(null);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState("");
  const [documentos, setDocumentos] = useState(0);
  const [favoritos, setFavoritos] = useState(0);
  const [enviandoCorreo, setEnviandoCorreo] = useState(false);

  useEffect(() => {
    const usuario = auth.currentUser;
    if (!usuario) {
      setError("No hay una sesión iniciada.");
      setCargando(false);
      return;
    }

    const cancelar = onSnapshot(
      doc(db, "usuarios", usuario.uid),
      (registro) => {
        if (!registro.exists()) {
          setError("No se encontró tu perfil en Firestore.");
          setPerfil(null);
        } else {
          const datos = registro.data();
          setPerfil({
            nombreCompleto: String(datos.nombreCompleto ?? ""),
            matricula: String(datos.matricula ?? ""),
            correo: usuario.email ?? String(datos.correo ?? ""),
            fechaRegistro: datos.creadoEn?.toMillis?.() ?? null,
          });
          setError("");
        }
        setCargando(false);
      },
      (err) => {
        console.warn("Error al consultar perfil:", err.code);
        setError("No pudimos cargar tu perfil.");
        setCargando(false);
      }
    );

    // Las estadísticas provienen de los mismos documentos que ve el usuario.
    const consulta = query(
      collection(db, "documentos"),
      where("usuarioId", "==", usuario.uid)
    );
    const cancelarEstadisticas = onSnapshot(
      consulta,
      (resultado) => {
        const activos = resultado.docs.filter(
          (item) => item.data().eliminado !== true
        );
        setDocumentos(activos.length);
        setFavoritos(
          activos.filter((item) => item.data().favorito === true).length
        );
      },
      (err) => {
        console.warn("No se pudieron consultar las estadísticas:", err.code);
      }
    );

    return () => {
      cancelar();
      cancelarEstadisticas();
    };
  }, []);

  const recuperarContrasena = async () => {
    const correo = auth.currentUser?.email;
    if (!correo || enviandoCorreo) {
      Alert.alert("Correo no disponible", "La cuenta no tiene un correo asociado.");
      return;
    }
    try {
      setEnviandoCorreo(true);
      await sendPasswordResetEmail(auth, correo);
      Alert.alert(
        "Correo enviado",
        "Revisa tu bandeja de entrada y spam para cambiar la contraseña."
      );
    } catch (err: any) {
      Alert.alert(
        "No se pudo enviar",
        err?.code === "auth/too-many-requests"
          ? "Demasiados intentos. Intenta más tarde."
          : "Revisa tu conexión y vuelve a intentarlo."
      );
    } finally {
      setEnviandoCorreo(false);
    }
  };

  const cerrarSesion = () => {
    Alert.alert("Cerrar sesión", "¿Quieres salir de Docunormas?", [
      { text: "Cancelar", style: "cancel" },
      {
        text: "Cerrar sesión",
        style: "destructive",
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

  const iniciales = perfil?.nombreCompleto.trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((parte) => parte.charAt(0).toUpperCase())
    .join("") || "N";

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <Pressable onPress={() => router.back()} hitSlop={12}>
          <Text style={styles.flecha}>‹</Text>
        </Pressable>
        <Text style={styles.titulo}>Mi perfil</Text>
      </View>

      <ScrollView style={styles.scroll} contentContainerStyle={styles.contenido}>
        {cargando ? (
          <ActivityIndicator size="large" color="#21A7AB" style={styles.cargando} />
        ) : error || !perfil ? (
          <View style={styles.estado}>
            <Text style={styles.error}>{error || "Perfil no disponible."}</Text>
          </View>
        ) : (
          <>
            <View style={styles.tarjetaPrincipal}>
              <View style={styles.avatar}>
                <Text style={styles.avatarTexto}>{iniciales}</Text>
              </View>
              <Text style={styles.nombre}>{perfil.nombreCompleto || "Usuario"}</Text>
              <Text style={styles.correo}>{perfil.correo}</Text>
              <Text style={styles.etiqueta}>Cuenta de Docunormas</Text>
            </View>

            <View style={styles.datos}>
              <Text style={styles.seccion}>Datos personales</Text>
              <Text style={styles.label}>Nombre completo</Text>
              <Text style={styles.valor}>{perfil.nombreCompleto || "Sin registrar"}</Text>
              <View style={styles.linea} />
              <Text style={styles.label}>Matrícula</Text>
              <Text style={styles.valor}>{perfil.matricula || "Sin registrar"}</Text>
              <View style={styles.linea} />
              <Text style={styles.label}>Correo electrónico</Text>
              <Text style={styles.valor}>{perfil.correo || "Sin registrar"}</Text>
              {perfil.fechaRegistro !== null && (
                <>
                  <View style={styles.linea} />
                  <Text style={styles.label}>Registro</Text>
                  <Text style={styles.valor}>
                    {new Date(perfil.fechaRegistro).toLocaleDateString("es-MX")}
                  </Text>
                </>
              )}
            </View>

            <View style={styles.resumen}>
              <View style={styles.estadistica}>
                <Text style={styles.numero}>{documentos}</Text>
                <Text style={styles.estadisticaTexto}>Documentos activos</Text>
              </View>
              <View style={styles.estadistica}>
                <Text style={styles.numero}>{favoritos}</Text>
                <Text style={styles.estadisticaTexto}>Favoritos</Text>
              </View>
            </View>

            <Pressable
              style={styles.boton}
              onPress={() => router.push("/editar-perfil")}
            >
              <Text style={styles.botonTexto}>EDITAR PERFIL</Text>
            </Pressable>
            <Pressable
              style={styles.botonSecundario}
              disabled={enviandoCorreo}
              onPress={recuperarContrasena}
            >
              <Text style={styles.botonSecundarioTexto}>
                {enviandoCorreo ? "ENVIANDO CORREO..." : "CAMBIAR CONTRASEÑA"}
              </Text>
            </Pressable>
            <Pressable style={styles.cerrar} onPress={cerrarSesion}>
              <Text style={styles.cerrarTexto}>Cerrar sesión</Text>
            </Pressable>
            <Text style={styles.nota}>
              La información del perfil se obtiene de Firebase. Los documentos
              originales permanecen guardados en este dispositivo.
            </Text>
          </>
        )}
      </ScrollView>
      <View style={styles.navegacion}>
        <Pressable style={styles.tab} onPress={() => router.replace("/inicio")}>
          <Text style={styles.iconoTab}>⌂</Text>
          <Text style={styles.tabNombre}>Inicio</Text>
        </Pressable>
        <Pressable style={styles.tab} onPress={() => router.replace("/mis-documentos")}>
          <Text style={styles.iconoTab}>▣</Text>
          <Text style={styles.tabNombre}>Docs</Text>
        </Pressable>
        <Pressable style={styles.tab} onPress={() => router.push("/subir-documento")}>
          <View style={styles.subir}><Text style={styles.mas}>+</Text></View>
          <Text style={styles.tabNombre}>Subir</Text>
        </Pressable>
        <Pressable style={styles.tab} onPress={() => router.push("/favoritos")}>
          <Text style={styles.iconoTab}>★</Text>
          <Text style={styles.tabNombre}>Favoritos</Text>
        </Pressable>
        <View style={styles.tab}>
          <Text style={styles.iconoTab}>●</Text>
          <Text style={[styles.tabNombre, styles.activo]}>Perfil</Text>
        </View>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#FFFFFF" },
  header: {
    height: 80, backgroundColor: "#E5F8F8", flexDirection: "row",
    alignItems: "center", paddingHorizontal: 22, gap: 20,
  },
  flecha: { fontSize: 34, color: "#253247" },
  titulo: { fontSize: 22, fontWeight: "bold", color: "#253247" },
  scroll: { flex: 1 },
  contenido: { paddingHorizontal: 22, paddingTop: 24, paddingBottom: 40 },
  cargando: { marginTop: 50 },
  estado: { alignItems: "center", paddingVertical: 50 },
  error: { color: "#B34263", textAlign: "center", fontSize: 14 },
  tarjetaPrincipal: { alignItems: "center", marginBottom: 24 },
  avatar: {
    width: 78, height: 78, borderWidth: 2, borderColor: "#21A7AB",
    borderRadius: 39, backgroundColor: "#EDF8F8",
    alignItems: "center", justifyContent: "center", marginBottom: 14,
  },
  avatarTexto: { fontSize: 29, color: "#253247", fontWeight: "bold" },
  nombre: { color: "#253247", fontSize: 21, fontWeight: "bold", textAlign: "center" },
  correo: { color: "#687386", fontSize: 13, marginTop: 7, textAlign: "center" },
  etiqueta: { fontSize: 12, color: "#168B91", marginTop: 8 },
  datos: {
    borderWidth: 1.5, borderColor: "#DC6485",
    borderRadius: 12, backgroundColor: "#FFF2F5", padding: 16,
  },
  seccion: { fontSize: 18, fontWeight: "bold", color: "#253247", marginBottom: 15 },
  label: { fontSize: 12, color: "#687386", marginBottom: 3 },
  valor: { fontSize: 15, color: "#253247", fontWeight: "500" },
  linea: { height: 1, backgroundColor: "#E8C5D0", marginVertical: 13 },
  resumen: { flexDirection: "row", gap: 12, marginTop: 16, marginBottom: 22 },
  estadistica: {
    flex: 1, borderRadius: 12, backgroundColor: "#EDF8F8",
    padding: 15, alignItems: "center",
  },
  numero: { fontWeight: "bold", fontSize: 23, color: "#168B91" },
  estadisticaTexto: { textAlign: "center", color: "#687386", fontSize: 12, marginTop: 6 },
  boton: {
    height: 53, backgroundColor: "#21A7AB", borderRadius: 10,
    alignItems: "center", justifyContent: "center",
  },
  botonTexto: { color: "#FFFFFF", fontWeight: "bold", fontSize: 15 },
  botonSecundario: {
    height: 53, backgroundColor: "#FFF2F5", borderWidth: 2,
    borderColor: "#DC6485", borderRadius: 10,
    alignItems: "center", justifyContent: "center", marginTop: 12,
  },
  botonSecundarioTexto: { color: "#CA4569", fontWeight: "bold", fontSize: 15 },
  cerrar: { alignItems: "center", padding: 18, marginTop: 8 },
  cerrarTexto: { color: "#B34263", fontWeight: "bold" },
  nota: { color: "#7B8290", fontSize: 12, textAlign: "center", lineHeight: 18 },
  navegacion: {
    height: 70, backgroundColor: "#F2FAFA", flexDirection: "row",
    borderTopWidth: 1, borderColor: "#E5E9EB",
  },
  tab: { flex: 1, justifyContent: "center", alignItems: "center" },
  iconoTab: { fontSize: 22, color: "#253247" },
  tabNombre: { fontSize: 11, color: "#687386", marginTop: 2 },
  activo: { color: "#168B91", fontWeight: "bold" },
  subir: {
    width: 34, height: 34, backgroundColor: "#21A7AB",
    borderRadius: 17, alignItems: "center", justifyContent: "center",
  },
  mas: { color: "#FFFFFF", fontSize: 26 },
});
