import { UserProfile } from "@/types/models";

const lower = (list?: string[]) => new Set((list ?? []).map((s) => s.toLowerCase()));

/** Courses / interests that two students have in common. */
export function sharedWith(me: UserProfile | null | undefined, other: UserProfile) {
  const myCourses = lower(me?.courses);
  const myInterests = lower(me?.interests);
  return {
    courses: (other.courses ?? []).filter((c) => myCourses.has(c.toLowerCase())),
    interests: (other.interests ?? []).filter((i) => myInterests.has(i.toLowerCase())),
  };
}
