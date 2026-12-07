import AsyncStorage from "@react-native-async-storage/async-storage";
import { getApp, getApps, initializeApp } from "firebase/app";
import type { Auth } from "firebase/auth";
import {
    getAuth,
    // @ts-expect-error: Firebase no expone este tipo en algunas configuraciones de React Native
    getReactNativePersistence,
    initializeAuth,
} from "firebase/auth";
import { getFirestore } from "firebase/firestore";
import { Platform } from "react-native";

const firebaseConfig = {
  apiKey: "AIzaSyBbinF1NvV8L_ndW4W6tQiE1kzEhM39hsE",
  authDomain: "docunormas.firebaseapp.com",
  projectId: "docunormas",
  storageBucket: "docunormas.firebasestorage.app",
  messagingSenderId: "618467630523",
  appId: "1:618467630523:web:7ddfeafa515ed16768789e",
  measurementId: "G-4D0RSGGF9F",
};

// Inicializar Firebase
export const app = getApps().length ? getApp() : initializeApp(firebaseConfig);

// En las compilaciones web/servidor de Expo Router, Firebase resuelve
// el módulo web de Auth, que no contiene getReactNativePersistence.
// Solo Android/iOS deben usar AsyncStorage para persistir la sesión.
let auth: Auth;

if (Platform.OS === "web") {
  auth = getAuth(app);
} else {
  try {
    auth = initializeAuth(app, {
      persistence: getReactNativePersistence(AsyncStorage),
    });
  } catch (error: any) {
    if (error.code === "auth/already-initialized") {
      auth = getAuth(app);
    } else {
      throw error;
    }
  }
}

// Conexión con Firestore
export { auth };
export const db = getFirestore(app);
