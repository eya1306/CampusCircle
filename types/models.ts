// Data model for CampusCircle (Firebase Realtime Database).
//
// users/{uid}                              -> UserProfile (includes pushToken)
// communities/{communityId}                -> Community (members/{uid} -> Member)
// joinRequests/{communityId}/{uid}         -> JoinRequest (pending organizer approval)
// messages/{communityId}/{messageId}       -> ChatMessage (group discussion)
// lastMessages/{communityId}               -> LastMessage (preview for members)
// sessions/{communityId}/{sessionId}       -> StudySession (rsvps/{uid} -> RsvpStatus)
// directChats/{chatId}/messages/{id}       -> ChatMessage (1:1 conversation)
// directChats/{chatId}/typing/{uid}        -> boolean
// userChats/{uid}/{chatId}                 -> DirectChatSummary
// unread/{uid}/{conversationKey}           -> number (c_{communityId} or d_{chatId})
// notifications/{uid}/{notificationId}     -> AppNotification

export type CommunityCategory = "club" | "course" | "study_group";
export type MemberRole = "organizer" | "member";
export type RsvpStatus = "going" | "maybe" | "not_going";
export type MessageType = "text" | "image" | "file";
export type NotificationType =
  | "message"
  | "join_request"
  | "join_approved"
  | "join_declined"
  | "member_removed"
  | "session";

export interface UserProfile {
  id: string;
  name: string;
  email: string;
  university?: string;
  major?: string;
  year?: string;
  bio?: string;
  interests?: string[];
  courses?: string[];
  availability?: string;
  profileImage?: string;
  pushToken?: string;
  isActive?: boolean;
  createdAt?: number;
}

export interface Member {
  role: MemberRole;
  joinedAt: number;
}

export interface JoinRequest {
  userId: string;
  userName: string;
  userMajor?: string;
  userUniversity?: string;
  communityId: string;
  communityName?: string;
  createdAt: number;
}

export interface LastMessage {
  text: string;
  senderId?: string;
  senderName: string;
  createdAt: number;
}

export interface Community {
  id: string;
  name: string;
  category: CommunityCategory;
  subject: string;
  description: string;
  isPublic: boolean;
  createdBy: string;
  createdAt: number;
  members?: Record<string, Member>;
}

export interface StudySession {
  id: string;
  communityId: string;
  title: string;
  description?: string;
  startsAt: number;
  location?: string;
  meetingLink?: string;
  createdBy: string;
  createdAt: number;
  rsvps?: Record<string, RsvpStatus>;
}

export interface ChatMessage {
  id: string;
  sender: string;
  senderName: string;
  text: string;
  type?: MessageType;
  fileUrl?: string;
  fileName?: string;
  mimeType?: string;
  fileSize?: number;
  createdAt: number;
}

export interface DirectChatSummary {
  chatId: string;
  otherUserId: string;
  otherUserName: string;
  lastMessage: string;
  updatedAt: number;
}

export interface AppNotification {
  id: string;
  type: NotificationType;
  title: string;
  body: string;
  read: boolean;
  createdAt: number;
  communityId?: string;
  communityName?: string;
  senderId?: string;
  senderName?: string;
  requesterId?: string;
}
