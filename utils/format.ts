const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

const pad = (n: number) => String(n).padStart(2, "0");

export function formatTime(ts: number) {
  const d = new Date(ts);
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function formatShortDate(ts: number) {
  const d = new Date(ts);
  return `${DAYS[d.getDay()]}, ${d.getDate()} ${MONTHS[d.getMonth()]}`;
}

export function formatSessionDate(ts: number) {
  const d = new Date(ts);
  const sameYear = d.getFullYear() === new Date().getFullYear();
  return `${formatShortDate(ts)}${sameYear ? "" : ` ${d.getFullYear()}`} · ${formatTime(ts)}`;
}

/** "14:05" for today, "Mon, 3 Nov" otherwise. */
export function formatMessageTime(ts?: number) {
  if (!ts) return "";
  const d = new Date(ts);
  const now = new Date();
  if (d.toDateString() === now.toDateString()) return formatTime(ts);
  return formatShortDate(ts);
}

/** Formats a Date as YYYY-MM-DD (local time). */
export function toDateInput(d: Date) {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/** Parses "YYYY-MM-DD" + "HH:MM" into a timestamp, or null if invalid. */
export function parseDateTime(date: string, time: string): number | null {
  const dm = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(date.trim());
  const tm = /^(\d{1,2}):(\d{2})$/.exec(time.trim());
  if (!dm || !tm) return null;
  const [y, mo, da] = [Number(dm[1]), Number(dm[2]) - 1, Number(dm[3])];
  const [h, mi] = [Number(tm[1]), Number(tm[2])];
  if (h > 23 || mi > 59) return null;
  const d = new Date(y, mo, da, h, mi);
  if (d.getFullYear() !== y || d.getMonth() !== mo || d.getDate() !== da) return null;
  return d.getTime();
}

/** "Math, Physics , ,AI" -> ["Math", "Physics", "AI"] */
export function parseList(text: string): string[] {
  const seen = new Set<string>();
  return text
    .split(",")
    .map((s) => s.trim())
    .filter((s) => {
      const key = s.toLowerCase();
      if (!s || seen.has(key)) return false;
      seen.add(key);
      return true;
    });
}

export function getInitials(name?: string) {
  if (!name) return "?";
  const parts = name.trim().split(/\s+/);
  return ((parts[0]?.[0] ?? "") + (parts[1]?.[0] ?? "")).toUpperCase() || "?";
}

export function firstName(name?: string) {
  return name?.trim().split(/\s+/)[0] || "Student";
}

export function friendlyAuthError(error: any): string {
  switch (error?.code) {
    case "auth/invalid-email":
      return "Please enter a valid email address.";
    case "auth/invalid-credential":
    case "auth/wrong-password":
    case "auth/user-not-found":
      return "Incorrect email or password.";
    case "auth/email-already-in-use":
      return "An account already exists with this email.";
    case "auth/weak-password":
      return "Password must be at least 6 characters.";
    case "auth/too-many-requests":
      return "Too many attempts. Please try again later.";
    case "auth/network-request-failed":
      return "Network error. Check your connection.";
    default:
      return error?.message ?? "Something went wrong.";
  }
}

export function friendlyDatabaseError(error: any, fallback = "Database request failed."): string {
  const code = String(error?.code ?? "").toUpperCase();
  const msg = String(error?.message ?? "");
  if (code.includes("PERMISSION_DENIED") || /permission[_\s-]*denied/i.test(msg)) {
    return "Firebase Realtime Database permission denied. Open Firebase Console → Realtime Database → Rules and publish database.rules.json.";
  }
  if (/network|offline|unavailable/i.test(msg)) {
    return "Network error. Check your internet connection and try again.";
  }
  return msg || fallback;
}
