// Firebase configuration for CampusCircle (project: masterclass-8d285).
import AsyncStorage from "@react-native-async-storage/async-storage";
import { getApp, getApps, initializeApp } from "firebase/app";
import {
  Auth,
  getAuth,
  initializeAuth,
  // @ts-ignore - exported by the React Native build of firebase/auth
  getReactNativePersistence,
} from "firebase/auth";
import { getDatabase } from "firebase/database";
import { Platform } from "react-native";

const firebaseConfig = {
  apiKey: "AIzaSyC0d9oiBB8R9l0J187_M6QH6viNttIMy14",
  authDomain: "masterclass-8d285.firebaseapp.com",
  databaseURL: "https://masterclass-8d285-default-rtdb.europe-west1.firebasedatabase.app",
  projectId: "masterclass-8d285",
  storageBucket: "masterclass-8d285.firebasestorage.app",
  messagingSenderId: "404752154599",
  appId: "1:404752154599:web:9aa16826f58ebc67c44742",
  measurementId: "G-X8K9P187NX",
};

const app = getApps().length ? getApp() : initializeApp(firebaseConfig);

function createAuth(): Auth {
  if (Platform.OS === "web") return getAuth(app);
  try {
    return initializeAuth(app, {
      persistence: getReactNativePersistence(AsyncStorage),
    });
  } catch {
    // Already initialized (e.g. after a fast refresh).
    return getAuth(app);
  }
}

export const auth = createAuth();
export const db = getDatabase(app);
