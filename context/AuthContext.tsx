import { onAuthStateChanged, User } from "firebase/auth";
import { createContext, ReactNode, useContext, useEffect, useState } from "react";
import { auth } from "@/firebaseConfig";
import { registerForPushNotifications } from "@/services/notifications";
import { startPresence } from "@/services/users";

type AuthContextValue = {
  user: User | null;
  uid: string;
  initializing: boolean;
  /** True while CreateAccountScreen is finishing the initial profile write. */
  signingUp: boolean;
  setSigningUp: (v: boolean) => void;
};

const AuthContext = createContext<AuthContextValue>({
  user: null,
  uid: "",
  initializing: true,
  signingUp: false,
  setSigningUp: () => {},
});

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(auth.currentUser);
  const [initializing, setInitializing] = useState(true);
  const [signingUp, setSigningUp] = useState(false);

  useEffect(
    () =>
      onAuthStateChanged(auth, (u) => {
        setUser(u);
        setInitializing(false);
      }),
    []
  );

  const uid = user?.uid ?? "";
  useEffect(() => {
    if (!uid || signingUp) return;
    registerForPushNotifications(uid).catch(() => {});
    return startPresence(uid);
  }, [uid, signingUp]);

  return (
    <AuthContext.Provider value={{ user, uid, initializing, signingUp, setSigningUp }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
