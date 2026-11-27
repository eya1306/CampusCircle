import { Ionicons } from "@expo/vector-icons";
import { useMemo } from "react";
import { ActivityIndicator, ScrollView, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import AppButton from "@/components/AppButton";
import Avatar from "@/components/Avatar";
import Chip from "@/components/Chip";
import EmptyState from "@/components/EmptyState";
import ErrorBanner from "@/components/ErrorBanner";
import ScreenHeader from "@/components/ScreenHeader";
import { getCategory } from "@/constants/categories";
import { COLORS, SHADOW } from "@/constants/COLOR";
import { useCommunities, useUid, useUserProfile } from "@/hooks/use-data";
import { ScreenProps } from "@/navigation/types";
import { isMember } from "@/services/communities";
import { sharedWith } from "@/utils/matching";

/** Public profile of another student (or yourself). */
export default function StudentProfileScreen({ route, navigation }: ScreenProps<"StudentProfile">) {
  const { userId } = route.params;
  const uid = useUid();
  const { profile, loading, error } = useUserProfile(userId);
  const { profile: me } = useUserProfile(uid);
  const { communities } = useCommunities();
  const isMe = userId === uid;

  const commonCommunities = useMemo(
    () => communities.filter((c) => isMember(c, userId) && (isMe || isMember(c, uid))),
    [communities, userId, uid, isMe]
  );

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator color={COLORS.primary} />
      </View>
    );
  }

  if (!profile) {
    return (
      <View style={styles.container}>
        <ScreenHeader title="Student" onBack={() => navigation.goBack()} />
        <View style={{ padding: 16 }}>
          <ErrorBanner message={error} />
          <EmptyState icon="person-outline" title="This profile could not be loaded" />
        </View>
      </View>
    );
  }

  const shared = isMe ? { courses: [], interests: [] } : sharedWith(me, profile);
  const info = [profile.major, profile.year].filter(Boolean).join(" · ");

  return (
    <View style={styles.container}>
      <ScreenHeader title={isMe ? "My public profile" : profile.name} onBack={() => navigation.goBack()} />
      <ScrollView contentContainerStyle={styles.scroll}>
        <View style={styles.hero}>
          <Avatar name={profile.name} uri={profile.profileImage} size={96} online={profile.isActive} />
          <Text style={styles.name}>{profile.name}</Text>
          {info ? <Text style={styles.info}>{info}</Text> : null}
          {profile.university ? (
            <View style={styles.row}>
              <Ionicons name="business-outline" size={14} color={COLORS.textMuted} />
              <Text style={styles.university}>{profile.university}</Text>
            </View>
          ) : null}
          {!isMe && (
            <AppButton
              title="Send message"
              icon="chatbubble-ellipses-outline"
              style={{ alignSelf: "stretch", marginTop: 16 }}
              onPress={() =>
                navigation.navigate("Chat", { mode: "direct", otherUserId: profile.id, otherUserName: profile.name })
              }
            />
          )}
        </View>

        {profile.bio ? (
          <Section title="About">
            <Text style={styles.body}>{profile.bio}</Text>
          </Section>
        ) : null}

        <Section title="Courses">
          {profile.courses?.length ? (
            <View style={styles.chips}>
              {profile.courses.map((c) => (
                <Chip key={c} label={c} icon="book-outline" selected={shared.courses.includes(c)} />
              ))}
            </View>
          ) : (
            <Text style={styles.muted}>No courses added.</Text>
          )}
        </Section>

        <Section title="Interests">
          {profile.interests?.length ? (
            <View style={styles.chips}>
              {profile.interests.map((i) => (
                <Chip key={i} label={i} color={COLORS.accent} selected={shared.interests.includes(i)} />
              ))}
            </View>
          ) : (
            <Text style={styles.muted}>No interests added.</Text>
          )}
        </Section>

        <Section title="Availability">
          <Text style={profile.availability ? styles.body : styles.muted}>
            {profile.availability || "Not specified."}
          </Text>
        </Section>

        <Section title={isMe ? "Communities" : "Communities in common"}>
          {commonCommunities.length ? (
            commonCommunities.map((c) => {
              const cat = getCategory(c.category);
              return (
                <TouchableOpacity
                  key={c.id}
                  style={styles.community}
                  onPress={() => navigation.navigate("CommunityDetails", { communityId: c.id })}
                >
                  <Ionicons name={cat.icon} size={18} color={cat.color} />
                  <Text style={styles.communityName}>{c.name}</Text>
                  <Ionicons name="chevron-forward" size={18} color={COLORS.textMuted} />
                </TouchableOpacity>
              );
            })
          ) : (
            <Text style={styles.muted}>None yet.</Text>
          )}
        </Section>
      </ScrollView>
    </View>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <View style={styles.section}>
      <Text style={styles.sectionTitle}>{title}</Text>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  center: { flex: 1, justifyContent: "center", alignItems: "center", backgroundColor: COLORS.background },
  scroll: { padding: 16, paddingBottom: 40 },
  hero: { alignItems: "center", backgroundColor: COLORS.card, borderRadius: 18, padding: 20, ...SHADOW },
  name: { fontSize: 22, fontWeight: "800", color: COLORS.text, marginTop: 12 },
  info: { fontSize: 14, color: COLORS.textMuted, marginTop: 4 },
  row: { flexDirection: "row", alignItems: "center", marginTop: 4 },
  university: { fontSize: 14, color: COLORS.textMuted, marginLeft: 4 },
  section: { backgroundColor: COLORS.card, borderRadius: 18, padding: 16, marginTop: 12, ...SHADOW },
  sectionTitle: { fontSize: 15, fontWeight: "800", color: COLORS.text, marginBottom: 10 },
  body: { fontSize: 15, color: COLORS.text, lineHeight: 22 },
  muted: { fontSize: 14, color: COLORS.textMuted },
  chips: { flexDirection: "row", flexWrap: "wrap" },
  community: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: COLORS.border,
  },
  communityName: { flex: 1, marginLeft: 10, fontSize: 15, color: COLORS.text },
});
