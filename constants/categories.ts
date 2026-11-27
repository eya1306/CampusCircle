import { Ionicons } from "@expo/vector-icons";
import { ComponentProps } from "react";
import { CommunityCategory, RsvpStatus } from "@/types/models";

type IconName = ComponentProps<typeof Ionicons>["name"];

export const CATEGORIES: {
  key: CommunityCategory;
  label: string;
  icon: IconName;
  color: string;
}[] = [
  { key: "club", label: "Club", icon: "color-palette-outline", color: "#EC4899" },
  { key: "course", label: "Course", icon: "book-outline", color: "#0EA5E9" },
  { key: "study_group", label: "Study Group", icon: "people-outline", color: "#10B981" },
];

export function getCategory(key?: string) {
  return CATEGORIES.find((c) => c.key === key) ?? CATEGORIES[2];
}

export const RSVP_OPTIONS: { key: RsvpStatus; label: string; icon: IconName }[] = [
  { key: "going", label: "Going", icon: "checkmark-circle-outline" },
  { key: "maybe", label: "Maybe", icon: "help-circle-outline" },
  { key: "not_going", label: "Can't go", icon: "close-circle-outline" },
];
