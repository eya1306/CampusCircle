import { Ionicons } from "@expo/vector-icons";
import { useMemo } from "react";
import { ActivityIndicator, FlatList, StyleSheet, TouchableOpacity, View } from "react-native";
import AppButton from "@/components/AppButton";
import CommunityCard from "@/components/CommunityCard";
import EmptyState from "@/components/EmptyState";
import ErrorBanner from "@/components/ErrorBanner";
import ScreenHeader from "@/components/ScreenHeader";
import { COLORS } from "@/constants/COLOR";
import {
  useCommunities,
  useJoinRequestsFor,
  useUid,
  useUnreadCounts,
} from "@/hooks/use-data";
import { TabProps } from "@/navigation/types";
import { communityUnreadKey } from "@/services/chat";
import { isMember, isOrganizer } from "@/services/communities";

export default function MyCommunitiesScreen({ navigation }: TabProps<"Communities">) {
  const uid = useUid();
  const { communities, loading, error } = useCommunities();
  const { counts: unreadCounts } = useUnreadCounts(uid);

  const mine = useMemo(
    () =>
      communities
        .filter((c) => isMember(c, uid))
        // communities I organize first, then alphabetical
        .sort(
          (a, b) =>
            Number(isOrganizer(b, uid)) - Number(isOrganizer(a, uid)) || a.name.localeCompare(b.name)
        ),
    [communities, uid]
  );

  const organizedIds = useMemo(
    () => mine.filter((c) => isOrganizer(c, uid)).map((c) => c.id),
    [mine, uid]
  );
  const pendingRequests = useJoinRequestsFor(organizedIds);

  const pendingByCommunity = useMemo(() => {
    const map: Record<string, number> = {};
    pendingRequests.forEach((r) => {
      map[r.communityId] = (map[r.communityId] ?? 0) + 1;
    });
    return map;
  }, [pendingRequests]);

  return (
    <View style={styles.container}>
      <ScreenHeader title="My communities" subtitle={`${mine.length} joined`} />
      {loading ? (
        <ActivityIndicator color={COLORS.primary} style={{ marginTop: 40 }} />
      ) : (
        <FlatList
          data={mine}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.list}
          ListHeaderComponent={<ErrorBanner message={error} />}
          renderItem={({ item }) => (
            <CommunityCard
              community={item}
              uid={uid}
              unreadCount={unreadCounts[communityUnreadKey(item.id)] ?? 0}
              pendingCount={pendingByCommunity[item.id] ?? 0}
              onPress={() => navigation.navigate("CommunityDetails", { communityId: item.id })}
            />
          )}
          ListEmptyComponent={
            <EmptyState
              icon="people-outline"
              title="You haven't joined any community"
              subtitle="Find clubs and study groups that match your courses and interests."
              action={
                <AppButton
                  title="Discover communities"
                  icon="compass-outline"
                  onPress={() => navigation.navigate("Discover")}
                />
              }
            />
          }
        />
      )}

      <TouchableOpacity style={styles.fab} onPress={() => navigation.navigate("CreateCommunity")}>
        <Ionicons name="add" size={30} color={COLORS.white} />
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  list: { padding: 16, paddingBottom: 100 },
  fab: {
    position: "absolute",
    right: 20,
    bottom: 24,
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: COLORS.primary,
    justifyContent: "center",
    alignItems: "center",
    elevation: 6,
    shadowColor: COLORS.primary,
    shadowOpacity: 0.35,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 4 },
  },
});
