import { Ionicons } from "@expo/vector-icons";
import { useMemo, useState } from "react";
import { ActivityIndicator, FlatList, ScrollView, StyleSheet, TextInput, TouchableOpacity, View } from "react-native";
import Chip from "@/components/Chip";
import CommunityCard from "@/components/CommunityCard";
import EmptyState from "@/components/EmptyState";
import ErrorBanner from "@/components/ErrorBanner";
import ScreenHeader from "@/components/ScreenHeader";
import AppButton from "@/components/AppButton";
import { CATEGORIES, getCategory } from "@/constants/categories";
import { COLORS } from "@/constants/COLOR";
import { useCommunities, useUid } from "@/hooks/use-data";
import { TabProps } from "@/navigation/types";
import { isMember, memberCount } from "@/services/communities";
import { CommunityCategory } from "@/types/models";

export default function DiscoverScreen({ navigation }: TabProps<"Discover">) {
  const uid = useUid();
  const { communities, loading, error } = useCommunities();
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState<CommunityCategory | "all">("all");

  const results = useMemo(() => {
    const q = search.trim().toLowerCase();
    return communities
      // private communities are only visible to their members
      .filter((c) => c.isPublic || isMember(c, uid))
      .filter((c) => category === "all" || c.category === category)
      .filter(
        (c) =>
          !q ||
          [c.name, c.subject, c.description, getCategory(c.category).label]
            .join(" ")
            .toLowerCase()
            .includes(q)
      )
      .sort((a, b) => memberCount(b) - memberCount(a));
  }, [communities, uid, search, category]);

  return (
    <View style={styles.container}>
      <ScreenHeader
        title="Discover"
        subtitle="Clubs, courses and public study groups"
        right={
          <TouchableOpacity onPress={() => navigation.navigate("CreateCommunity")} hitSlop={10}>
            <Ionicons name="add-circle" size={32} color={COLORS.white} />
          </TouchableOpacity>
        }
      >
        <View style={styles.search}>
          <Ionicons name="search" size={18} color={COLORS.textMuted} />
          <TextInput
            style={styles.searchInput}
            placeholder="Search by name, subject or keyword"
            placeholderTextColor={COLORS.textMuted}
            value={search}
            onChangeText={setSearch}
            returnKeyType="search"
          />
          {search ? (
            <TouchableOpacity onPress={() => setSearch("")}>
              <Ionicons name="close-circle" size={18} color={COLORS.textMuted} />
            </TouchableOpacity>
          ) : null}
        </View>
      </ScreenHeader>

      <View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
          <Chip label="All" icon="apps-outline" selected={category === "all"} onPress={() => setCategory("all")} />
          {CATEGORIES.map((c) => (
            <Chip
              key={c.key}
              label={c.label}
              icon={c.icon}
              color={c.color}
              selected={category === c.key}
              onPress={() => setCategory(c.key)}
            />
          ))}
        </ScrollView>
      </View>

      {loading ? (
        <ActivityIndicator color={COLORS.primary} style={{ marginTop: 40 }} />
      ) : (
        <FlatList
          data={results}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.list}
          keyboardShouldPersistTaps="handled"
          ListHeaderComponent={<ErrorBanner message={error} />}
          renderItem={({ item }) => (
            <CommunityCard
              community={item}
              uid={uid}
              onPress={() => navigation.navigate("CommunityDetails", { communityId: item.id })}
            />
          )}
          ListEmptyComponent={
            <EmptyState
              icon="search-outline"
              title={search || category !== "all" ? "No matching communities" : "No communities yet"}
              subtitle="Can't find what you need? Start your own club or study group."
              action={
                <AppButton
                  title="Create a community"
                  icon="add"
                  onPress={() => navigation.navigate("CreateCommunity")}
                />
              }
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
  chips: { paddingHorizontal: 16, paddingTop: 14, paddingBottom: 4 },
  list: { padding: 16, paddingTop: 6, paddingBottom: 32 },
});
