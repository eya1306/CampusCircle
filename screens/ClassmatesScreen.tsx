import { Ionicons } from "@expo/vector-icons";
import { useMemo, useState } from "react";
import { ActivityIndicator, FlatList, StyleSheet, TextInput, TouchableOpacity, View } from "react-native";
import Chip from "@/components/Chip";
import EmptyState from "@/components/EmptyState";
import ErrorBanner from "@/components/ErrorBanner";
import ScreenHeader from "@/components/ScreenHeader";
import UserRow from "@/components/UserRow";
import { COLORS } from "@/constants/COLOR";
import { useUid, useUserProfile, useUsers } from "@/hooks/use-data";
import { TabProps } from "@/navigation/types";
import { sharedWith } from "@/utils/matching";

export default function ClassmatesScreen({ navigation }: TabProps<"Classmates">) {
  const uid = useUid();
  const { profile: me } = useUserProfile(uid);
  const { users, loading, error } = useUsers();
  const [search, setSearch] = useState("");
  const [onlyShared, setOnlyShared] = useState(false);

  const results = useMemo(() => {
    const q = search.trim().toLowerCase();
    return users
      .filter((u) => u.id !== uid)
      .map((u) => {
        const shared = sharedWith(me, u);
        return { user: u, shared, score: shared.courses.length * 2 + shared.interests.length };
      })
      .filter(({ score }) => !onlyShared || score > 0)
      .filter(
        ({ user }) =>
          !q ||
          [user.name, user.major, user.university, ...(user.courses ?? []), ...(user.interests ?? [])]
            .join(" ")
            .toLowerCase()
            .includes(q)
      )
      .sort((a, b) => b.score - a.score || a.user.name.localeCompare(b.user.name));
  }, [users, uid, me, search, onlyShared]);

  return (
    <View style={styles.container}>
      <ScreenHeader title="Classmates" subtitle="Find students by course, major or interest">
        <View style={styles.search}>
          <Ionicons name="search" size={18} color={COLORS.textMuted} />
          <TextInput
            style={styles.searchInput}
            placeholder="Search students, courses, interests"
            placeholderTextColor={COLORS.textMuted}
            value={search}
            onChangeText={setSearch}
          />
        </View>
      </ScreenHeader>

      <View style={styles.filters}>
        <Chip label="Everyone" selected={!onlyShared} onPress={() => setOnlyShared(false)} />
        <Chip
          label="Shared courses & interests"
          icon="sparkles-outline"
          selected={onlyShared}
          onPress={() => setOnlyShared(true)}
        />
      </View>

      {loading ? (
        <ActivityIndicator color={COLORS.primary} style={{ marginTop: 40 }} />
      ) : (
        <FlatList
          data={results}
          keyExtractor={(item) => item.user.id}
          contentContainerStyle={styles.list}
          keyboardShouldPersistTaps="handled"
          ListHeaderComponent={<ErrorBanner message={error} />}
          renderItem={({ item: { user, shared } }) => {
            const info = [user.major, user.university].filter(Boolean).join(" · ");
            const common = [
              shared.courses.length ? `${shared.courses.length} shared course${shared.courses.length > 1 ? "s" : ""}` : "",
              shared.interests.length ? `${shared.interests.length} shared interest${shared.interests.length > 1 ? "s" : ""}` : "",
            ]
              .filter(Boolean)
              .join(", ");
            return (
              <UserRow
                name={user.name}
                uri={user.profileImage}
                online={user.isActive}
                subtitle={common || info || user.email}
                onPress={() => navigation.navigate("StudentProfile", { userId: user.id })}
                right={
                  <TouchableOpacity
                    style={styles.chatBtn}
                    onPress={() =>
                      navigation.navigate("Chat", { mode: "direct", otherUserId: user.id, otherUserName: user.name })
                    }
                  >
                    <Ionicons name="chatbubble-ellipses-outline" size={20} color={COLORS.primary} />
                  </TouchableOpacity>
                }
              />
            );
          }}
          ListEmptyComponent={
            <EmptyState
              icon="school-outline"
              title="No students found"
              subtitle={onlyShared ? "Add courses and interests to your profile to get suggestions." : "Try another search."}
            />
          }
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  search: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: COLORS.white,
    borderRadius: 12,
    paddingHorizontal: 12,
    marginTop: 14,
  },
  searchInput: { flex: 1, height: 44, marginLeft: 8, color: COLORS.text, fontSize: 15 },
  filters: { flexDirection: "row", flexWrap: "wrap", paddingHorizontal: 16, paddingTop: 14 },
  list: { padding: 16, paddingTop: 4, paddingBottom: 32 },
  chatBtn: { padding: 10, borderRadius: 20, backgroundColor: COLORS.primaryLight },
});
