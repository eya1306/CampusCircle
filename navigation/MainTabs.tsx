import { Ionicons } from "@expo/vector-icons";
import { createBottomTabNavigator } from "@react-navigation/bottom-tabs";
import { ComponentProps, useMemo } from "react";
import { COLORS } from "@/constants/COLOR";
import { useCommunities, useJoinRequestsFor, useUid, useUnreadCounts } from "@/hooks/use-data";
import ClassmatesScreen from "@/screens/ClassmatesScreen";
import DiscoverScreen from "@/screens/DiscoverScreen";
import HomeScreen from "@/screens/HomeScreen";
import MyCommunitiesScreen from "@/screens/MyCommunitiesScreen";
import ProfileScreen from "@/screens/ProfileScreen";
import { isOrganizer } from "@/services/communities";
import { TabParamList } from "./types";

const Tab = createBottomTabNavigator<TabParamList>();

const ICONS: Record<keyof TabParamList, ComponentProps<typeof Ionicons>["name"]> = {
  Home: "home-outline",
  Discover: "compass-outline",
  Communities: "people-outline",
  Classmates: "school-outline",
  Profile: "person-circle-outline",
};

export default function MainTabs() {
  const uid = useUid();
  const { total: unreadMessages } = useUnreadCounts(uid);
  const { communities } = useCommunities();

  const organizedIds = useMemo(
    () => communities.filter((c) => isOrganizer(c, uid)).map((c) => c.id),
    [communities, uid]
  );
  const pendingRequests = useJoinRequestsFor(organizedIds);

  const formatBadge = (n: number) => (n > 99 ? "99+" : n > 0 ? n : undefined);

  return (
    <Tab.Navigator
      screenOptions={({ route }) => ({
        headerShown: false,
        tabBarIcon: ({ color, size }) => <Ionicons name={ICONS[route.name]} size={size} color={color} />,
        tabBarActiveTintColor: COLORS.primary,
        tabBarInactiveTintColor: COLORS.textMuted,
        tabBarStyle: { backgroundColor: COLORS.white, borderTopColor: COLORS.border },
        tabBarLabelStyle: { fontSize: 11, fontWeight: "600" },
        tabBarBadgeStyle: {
          backgroundColor: COLORS.danger,
          color: COLORS.white,
          fontSize: 10,
          fontWeight: "800",
        },
      })}
    >
      <Tab.Screen
        name="Home"
        component={HomeScreen}
        options={{ tabBarBadge: formatBadge(unreadMessages) }}
      />
      <Tab.Screen name="Discover" component={DiscoverScreen} />
      <Tab.Screen
        name="Communities"
        component={MyCommunitiesScreen}
        options={{ tabBarBadge: formatBadge(pendingRequests.length) }}
      />
      <Tab.Screen name="Classmates" component={ClassmatesScreen} />
      <Tab.Screen name="Profile" component={ProfileScreen} />
    </Tab.Navigator>
  );
}
