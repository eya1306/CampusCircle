import { NavigationContainer, NavigationIndependentTree } from "@react-navigation/native";
import { createNativeStackNavigator } from "@react-navigation/native-stack";
import { useRef } from "react";
import { ActivityIndicator, StyleSheet, Text, View } from "react-native";
import NotificationToast from "@/components/NotificationToast";
import { COLORS } from "@/constants/COLOR";
import { AuthProvider, useAuth } from "@/context/AuthContext";
import CreateAccountScreen from "@/screens/auth/CreateAccountScreen";
import LoginScreen from "@/screens/auth/LoginScreen";
import ChatScreen from "@/screens/ChatScreen";
import CommunityDetailsScreen from "@/screens/CommunityDetailsScreen";
import CreateCommunityScreen from "@/screens/CreateCommunityScreen";
import CreateSessionScreen from "@/screens/CreateSessionScreen";
import NotificationsScreen from "@/screens/NotificationsScreen";
import StudentProfileScreen from "@/screens/StudentProfileScreen";
import { AppNotification } from "@/types/models";
import MainTabs from "./MainTabs";
import { RootStackParamList } from "./types";

const Stack = createNativeStackNavigator<RootStackParamList>();

function AppNavigator() {
  const { user, uid, initializing, signingUp } = useAuth();
  const stackNavRef = useRef<{ navigate: (...args: any[]) => void } | null>(null);

  if (initializing) {
    return (
      <View style={styles.splash}>
        <Text style={styles.brand}>CampusCircle</Text>
        <ActivityIndicator color={COLORS.white} style={{ marginTop: 16 }} />
      </View>
    );
  }

  const isSignedIn = !!user && !signingUp;

  const handleToastPress = (n: AppNotification) => {
    const nav = stackNavRef.current;
    if (!nav) return;
    if (n.type === "message") {
      if (n.communityId) {
        nav.navigate("Chat", {
          mode: "community",
          communityId: n.communityId,
          title: n.communityName || "Community",
        });
      } else if (n.senderId) {
        nav.navigate("Chat", {
          mode: "direct",
          otherUserId: n.senderId,
          otherUserName: n.senderName || "Student",
        });
      }
    } else if (n.communityId) {
      nav.navigate("CommunityDetails", { communityId: n.communityId });
    } else {
      nav.navigate("Notifications");
    }
  };

  return (
    <View style={{ flex: 1 }}>
      <Stack.Navigator
        screenOptions={({ navigation }) => {
          stackNavRef.current = navigation;
          return { headerShown: false };
        }}
      >
        {isSignedIn ? (
          <>
            <Stack.Screen name="Main" component={MainTabs} />
            <Stack.Screen name="Notifications" component={NotificationsScreen} />
            <Stack.Screen name="CommunityDetails" component={CommunityDetailsScreen} />
            <Stack.Screen name="CreateCommunity" component={CreateCommunityScreen} />
            <Stack.Screen name="CreateSession" component={CreateSessionScreen} />
            <Stack.Screen name="Chat" component={ChatScreen} />
            <Stack.Screen name="StudentProfile" component={StudentProfileScreen} />
          </>
        ) : (
          <>
            <Stack.Screen name="Login" component={LoginScreen} />
            <Stack.Screen name="CreateAccount" component={CreateAccountScreen} />
          </>
        )}
      </Stack.Navigator>
      {isSignedIn && <NotificationToast uid={uid} onPressNotification={handleToastPress} />}
    </View>
  );
}

export default function RootNavigator() {
  return (
    <NavigationIndependentTree>
      <NavigationContainer>
        <AuthProvider>
          <AppNavigator />
        </AuthProvider>
      </NavigationContainer>
    </NavigationIndependentTree>
  );
}

const styles = StyleSheet.create({
  splash: {
    flex: 1,
    backgroundColor: COLORS.primary,
    justifyContent: "center",
    alignItems: "center",
  },
  brand: { color: COLORS.white, fontSize: 32, fontWeight: "800" },
});
