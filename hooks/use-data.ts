import { useEffect, useMemo, useState } from "react";
import { useAuth } from "@/context/AuthContext";
import { subscribeLastMessage, subscribeUnreadCounts } from "@/services/chat";
import {
  subscribeCommunities,
  subscribeCommunity,
  subscribeJoinRequests,
  subscribeMyJoinRequest,
} from "@/services/communities";
import { subscribeNotifications } from "@/services/notifications";
import { subscribeSessions } from "@/services/sessions";
import { subscribeUser, subscribeUsers } from "@/services/users";
import {
  AppNotification,
  Community,
  JoinRequest,
  LastMessage,
  StudySession,
  UserProfile,
} from "@/types/models";
import { friendlyDatabaseError } from "@/utils/format";

/** Firebase uid of the signed-in student ("" when signed out). */
export function useUid() {
  return useAuth().uid;
}

export function useUserProfile(uid?: string) {
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(Boolean(uid));
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!uid) {
      setProfile(null);
      setLoading(false);
      setError(null);
      return;
    }
    setLoading(true);
    setError(null);
    return subscribeUser(
      uid,
      (p) => {
        setProfile(p);
        setLoading(false);
        setError(null);
      },
      (err) => {
        setLoading(false);
        setError(friendlyDatabaseError(err, "Could not load user profile."));
      }
    );
  }, [uid]);

  return { profile, loading, error };
}

export function useUsers() {
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(
    () =>
      subscribeUsers(
        (list) => {
          setUsers(list);
          setLoading(false);
          setError(null);
        },
        (err) => {
          setLoading(false);
          setError(friendlyDatabaseError(err, "Could not load students."));
        }
      ),
    []
  );

  const byId = useMemo(() => {
    const map: Record<string, UserProfile> = {};
    users.forEach((u) => (map[u.id] = u));
    return map;
  }, [users]);

  return { users, byId, loading, error };
}

export function useCommunities() {
  const [communities, setCommunities] = useState<Community[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(
    () =>
      subscribeCommunities(
        (list) => {
          setCommunities(list);
          setLoading(false);
          setError(null);
        },
        (err) => {
          setLoading(false);
          setError(friendlyDatabaseError(err, "Could not load communities."));
        }
      ),
    []
  );

  return { communities, loading, error };
}

export function useCommunity(id?: string) {
  const [community, setCommunity] = useState<Community | null>(null);
  const [loading, setLoading] = useState(Boolean(id));
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!id) {
      setCommunity(null);
      setLoading(false);
      setError(null);
      return;
    }
    setLoading(true);
    setError(null);
    return subscribeCommunity(
      id,
      (c) => {
        setCommunity(c);
        setLoading(false);
        setError(null);
      },
      (err) => {
        setLoading(false);
        setError(friendlyDatabaseError(err, "Could not load community."));
      }
    );
  }, [id]);

  return { community, loading, error };
}

export function useJoinRequests(communityId?: string, enabled = true) {
  const [requests, setRequests] = useState<JoinRequest[]>([]);
  useEffect(() => {
    if (!communityId || !enabled) {
      setRequests([]);
      return;
    }
    return subscribeJoinRequests(communityId, setRequests);
  }, [communityId, enabled]);
  return requests;
}

export function useJoinRequestsFor(communityIds: string[]) {
  const [byCommunity, setByCommunity] = useState<Record<string, JoinRequest[]>>({});
  const key = [...communityIds].sort().join(",");

  useEffect(() => {
    const ids = key ? key.split(",") : [];
    setByCommunity({});
    const unsubs = ids.map((id) =>
      subscribeJoinRequests(id, (list) => setByCommunity((prev) => ({ ...prev, [id]: list })))
    );
    return () => unsubs.forEach((u) => u());
  }, [key]);

  return useMemo(
    () => Object.values(byCommunity).flat().sort((a, b) => b.createdAt - a.createdAt),
    [byCommunity]
  );
}

export function useMyJoinRequest(communityId?: string, uid?: string) {
  const [pending, setPending] = useState(false);
  useEffect(() => {
    if (!communityId || !uid) {
      setPending(false);
      return;
    }
    return subscribeMyJoinRequest(communityId, uid, setPending);
  }, [communityId, uid]);
  return pending;
}

export function useUnreadCounts(uid?: string) {
  const [counts, setCounts] = useState<Record<string, number>>({});
  useEffect(() => {
    if (!uid) {
      setCounts({});
      return;
    }
    return subscribeUnreadCounts(uid, setCounts);
  }, [uid]);

  const total = useMemo(
    () => Object.values(counts).reduce((sum, n) => sum + (n > 0 ? n : 0), 0),
    [counts]
  );

  return { counts, total };
}

export function useNotifications(uid?: string) {
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [loading, setLoading] = useState(Boolean(uid));

  useEffect(() => {
    if (!uid) {
      setNotifications([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    return subscribeNotifications(
      uid,
      (list) => {
        setNotifications(list);
        setLoading(false);
      },
      () => setLoading(false)
    );
  }, [uid]);

  const unreadCount = useMemo(
    () => notifications.filter((n) => !n.read).length,
    [notifications]
  );

  return { notifications, unreadCount, loading };
}

export function useSessions(communityId?: string) {
  const [sessions, setSessions] = useState<StudySession[]>([]);
  useEffect(() => {
    if (!communityId) return;
    return subscribeSessions(communityId, setSessions);
  }, [communityId]);
  return sessions;
}

/** Sessions of several communities (e.g. all communities the student joined). */
export function useSessionsFor(communityIds: string[]) {
  const [byCommunity, setByCommunity] = useState<Record<string, StudySession[]>>({});
  const key = [...communityIds].sort().join(",");

  useEffect(() => {
    const ids = key ? key.split(",") : [];
    setByCommunity({});
    const unsubs = ids.map((id) =>
      subscribeSessions(id, (list) => setByCommunity((prev) => ({ ...prev, [id]: list })))
    );
    return () => unsubs.forEach((u) => u());
  }, [key]);

  return useMemo(
    () => Object.values(byCommunity).flat().sort((a, b) => a.startsAt - b.startsAt),
    [byCommunity]
  );
}

/** Latest discussion message for each of the given communities. */
export function useLastMessagesFor(communityIds: string[]) {
  const [messages, setMessages] = useState<Record<string, LastMessage | null>>({});
  const key = [...communityIds].sort().join(",");

  useEffect(() => {
    const ids = key ? key.split(",") : [];
    setMessages({});
    const unsubs = ids.map((id) =>
      subscribeLastMessage(id, (msg) => setMessages((prev) => ({ ...prev, [id]: msg })))
    );
    return () => unsubs.forEach((u) => u());
  }, [key]);

  return messages;
}
