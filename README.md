# CampusCircle

> **A Cross-Platform Mobile Application for Campus Clubs, Study Groups, and Student Communication**

- **Prepared by:** Eya Thebty & Baha Aoua
- **Submitted to:** Safa Zahi
- **Platform:** Android, iOS, and Web (React Native + Expo SDK 58 + TypeScript + Firebase)

---

## Table of Contents

1. [Overview & Problem Statement](#1-overview--problem-statement)
2. [Key Features](#2-key-features)
3. [Tech Stack](#3-tech-stack)
4. [Architecture & Project Structure](#4-architecture--project-structure)
5. [Navigation Map](#5-navigation-map)
6. [Firebase Realtime Database Schema](#6-firebase-realtime-database-schema)
7. [Security & Access Permissions](#7-security--access-permissions)
8. [Getting Started](#8-getting-started)
9. [Running on Your Phone (Expo Go)](#9-running-on-your-phone-expo-go)
10. [Available Scripts](#10-available-scripts)
11. [Troubleshooting](#11-troubleshooting)
12. [Future Roadmap](#12-future-roadmap)

---

## 1. Overview & Problem Statement

University students frequently rely on scattered tools—separate messaging apps, social media pages, and notice boards—to find campus clubs, connect with classmates who share the same courses, coordinate group work, and keep track of study sessions.

**CampusCircle** unifies these workflows into a single organized mobile application where students can:
- Create a student profile with their university, field of study, year, courses, interests, and availability.
- Discover and search campus clubs, course spaces, and study groups.
- Create communities and manage membership with organizer approval and member removal.
- Communicate in real time inside group discussions or 1:1 classmate chats with emojis, images, and file attachments (PDFs, slides, documents, archives).
- Schedule study sessions with physical locations or online meeting links and collect member RSVPs.
- Stay informed via unread message badges, a Notification Center, in-app toasts, and push/local notifications.

---

## 2. Key Features

### Student Accounts & Profiles
- Email/password registration, sign-in, password reset (`sendPasswordResetEmail`), and persistent sessions (`AsyncStorage` on mobile, browser storage on web).
- Rich student profiles storing **university**, **field of study (major)**, **academic year**, **bio**, **courses**, **interests**, **availability**, and **profile photo**.
- Real-time **online/offline presence** powered by Firebase `.info/connected` and `onDisconnect`.
- Public student profile viewer (`StudentProfileScreen`) showing shared courses/interests and communities in common.
- Full profile editing and secure password-reauthenticated **account deletion** (automatically cleans up memberships, solo-organized communities, unread counters, and notifications).

### Community Discovery & Creation
- Browse and search public communities by name, subject, keyword, or category (**Club**, **Course**, **Study Group**).
- Create **public** (discoverable) or **private** (invite-only) communities with a category, subject, and description.
- Creator is automatically assigned the **Organizer** role.

### Join-Request Approval & Member Management
- **Request to Join**: Non-members submit a join request on public communities (with a live pending banner and a **Cancel request** option).
- **Organizer Approval**: Organizers receive an instant notification and can **Accept** or **Decline** pending requests from three places:
  1. The **Pending join requests** section directly on the **Home Dashboard**
  2. The **Notifications Center**
  3. The **Pending join requests** panel inside **Community Details**
- **Member Management**: Organizers can add existing students directly, promote/demote other organizers, remove members with one tap (notifying the removed member), or delete the entire community.

### Real-Time Messaging (Rich Media + Unread Badges)
- Dedicated **Community Discussions** (group chats for members) and **1:1 Classmate Chats** (with live typing indicators and online status).
- **Rich attachments** (works on Firebase's free Spark plan without requiring paid Cloud Storage):
  - **Emoji Picker**: Built-in categorized emoji tray (Smileys, Campus/Study, Gestures).
  - **Images**: Pick from photo library with optional caption and tap any image bubble for a **full-screen preview + Save** modal.
  - **Any File**: Attach PDFs, Word docs, slides, spreadsheets, ZIP archives, or code files (up to 4 MB). Tapping downloads on Web or opens the native Share/Open sheet on Android & iOS.
- **Unread Message Badges (Messenger / Instagram Style)**:
  - Atomic unread counters increment for every recipient when a message is sent and reset automatically when the chat is opened.
  - Displayed as bold previews + count pills (`1`, `5`, `99+`) on the Home Dashboard, per-community badges on My Communities, and live red badges on the bottom tab bar (**Home** for unread messages, **Communities** for pending join requests).

### Study Sessions & RSVP
- Organizers publish study sessions with a **title**, **description**, **date & time** (with quick-date chips), and a **physical location** and/or **online meeting link** (clickable).
- Members respond with **Going**, **Maybe**, or **Can't go**, with live attendance counts.
- Upcoming sessions across all joined communities are aggregated on the **Home Dashboard**.

### Classmates Directory & Matching
- Search students by name, university, major, courses, or interests.
- Toggle **Shared courses & interests** to surface classmates taking the same courses or sharing interests, and start a 1:1 chat in one tap.

### Push, Local & In-App Notifications
- Registers device **Expo Push Tokens** (`users/{uid}/pushToken`) and configures an Android high-importance notification channel (`CampusCircle`).
- Sends real-time notifications for new messages, join requests, join approvals/declines, member removals, and newly scheduled study sessions.
- Displays a floating **In-App Notification Toast** at the top of the screen (tap to jump straight to the chat or community), triggers local/browser notifications, and keeps a full **Notifications Center** with unread count and **Mark all read**.

---

## 3. Tech Stack

| Layer | Technology | Version |
| :--- | :--- | :--- |
| Framework | React Native + Expo | `0.88.1` / `expo@58.0.26` |
| Language | TypeScript (strict mode) | `~5.9.2` |
| UI & Routing | Expo Router + React Navigation (Native Stack & Bottom Tabs) | `~58.0.32` / `^7.x` |
| Backend | Firebase Authentication + Firebase Realtime Database | `^12.6.0` |
| Notifications | `expo-notifications` + Expo Push API + Web Notifications | `~58.1.9` |
| Media & Files | `expo-image`, `expo-image-picker`, `expo-document-picker`, `expo-file-system`, `expo-sharing` | SDK 58 |
| UX Polish | `expo-haptics`, `react-native-gesture-handler`, `react-native-reanimated`, React Compiler | SDK 58 |
| Code Quality | ESLint (`eslint-config-expo`) + TypeScript (`tsc --noEmit`) | `^9.25.0` |

---

## 4. Architecture & Project Structure

The codebase follows a clean layered architecture separating **UI screens**, **reusable components**, **reactive hooks**, **Firebase data services**, and **cross-platform utilities**:

```text
CampusCircle/
├── app/                              # Expo Router entry point
│   ├── _layout.tsx                   # Root layout with GestureHandlerRootView & StatusBar
│   └── index.tsx                     # Mounts RootNavigator
├── navigation/                       # App navigation graph
│   ├── RootNavigator.tsx             # Auth-aware stack, NavigationContainer & global NotificationToast
│   ├── MainTabs.tsx                  # 5-tab bottom bar with live unread & request badges
│   └── types.ts                      # Typed route parameter definitions
├── context/
│   └── AuthContext.tsx               # Reactive Firebase Auth session, presence & push registration
├── screens/                          # Application screens
│   ├── auth/
│   │   ├── LoginScreen.tsx           # Email/password login & password reset
│   │   └── CreateAccountScreen.tsx   # Student registration (university, major, courses, interests)
│   ├── HomeScreen.tsx                # Dashboard: stats, pending requests, upcoming sessions, unread chats
│   ├── DiscoverScreen.tsx            # Search & category filter for clubs, courses, study groups
│   ├── MyCommunitiesScreen.tsx       # Joined/organized communities with unread & request pills
│   ├── ClassmatesScreen.tsx          # Student directory with shared course/interest filtering
│   ├── ProfileScreen.tsx             # Own profile, photo upload, editing, sign out & account deletion
│   ├── StudentProfileScreen.tsx      # Public view of any student's profile & common communities
│   ├── CommunityDetailsScreen.tsx    # Overview, join requests, Sessions tab (RSVP), Members tab (Remove/Role)
│   ├── CreateCommunityScreen.tsx     # Create a club, course, or study group (public/private)
│   ├── CreateSessionScreen.tsx       # Schedule a study session & notify community members
│   ├── ChatScreen.tsx                # Group & 1:1 messaging with emojis, images & file attachments
│   └── NotificationsScreen.tsx       # Notification Center with inline Accept/Decline actions
├── components/                       # Reusable UI primitives
│   ├── ActionSheetModal.tsx          # Cross-platform action sheet (iOS, Android, Web)
│   ├── AppButton.tsx                 # Primary, outline, ghost & danger button variants
│   ├── Avatar.tsx                    # Profile picture or initials fallback with online dot
│   ├── Chip.tsx                      # Filter & tag pills
│   ├── CommunityCard.tsx             # Community summary card with unread/request badges
│   ├── EmojiPicker.tsx               # Categorized emoji tray for ChatScreen
│   ├── EmptyState.tsx                # Consistent empty-state placeholder
│   ├── ErrorBanner.tsx               # Inline error banner for validation & database errors
│   ├── FormField.tsx                 # Labeled text input with icon & password toggle
│   ├── NotificationToast.tsx         # Floating real-time notification banner
│   ├── ScreenHeader.tsx              # Branded header with safe-area padding & action slot
│   ├── SessionCard.tsx               # Study session card with location/link & RSVP buttons
│   └── UserRow.tsx                   # Standardized student/member list row
├── services/                         # Firebase Realtime Database operations
│   ├── users.ts                      # Profile CRUD & online presence (onDisconnect)
│   ├── communities.ts                # Community CRUD, join requests, approval, roles & removal
│   ├── chat.ts                       # Group/1:1 messages, attachments, typing & unread counters
│   ├── sessions.ts                   # Study session CRUD & RSVP tracking
│   └── notifications.ts              # Push token registration, RTDB notifications & Expo Push dispatch
├── hooks/
│   └── use-data.ts                   # Real-time React hooks with error & loading state
├── constants/
│   ├── COLOR.ts                      # CampusCircle palette & shared shadows
│   └── categories.ts                 # Club/Course/Study Group metadata & RSVP options
├── types/
│   └── models.ts                     # TypeScript interfaces for all RTDB entities
├── utils/
│   ├── dialog.ts                     # Cross-platform showAlert & showConfirm (works on Web + Native)
│   ├── files.ts                      # Base64 asset encoding & cross-platform file download/sharing
│   ├── format.ts                     # Dates, file sizes, initials, friendly Auth & RTDB error messages
│   ├── haptics.ts                    # Tactile feedback helpers
│   └── matching.ts                   # Shared courses & interests matching algorithm
├── firebaseConfig.ts                 # Firebase app, Auth persistence & RTDB initialization
├── database.rules.json               # Firebase Realtime Database security rules
├── app.json                          # Expo configuration & plugins
└── package.json                      # Dependencies & scripts
```

---

## 5. Navigation Map

```text
RootNavigator (NavigationIndependentTree + NavigationContainer)
├── Signed Out
│   ├── Login
│   └── CreateAccount
└── Signed In (+ floating NotificationToast)
    ├── Main (Bottom Tabs)
    │   ├── Home          [Badge: total unread messages]
    │   ├── Discover
    │   ├── Communities   [Badge: pending join requests]
    │   ├── Classmates
    │   └── Profile
    ├── Notifications
    ├── CommunityDetails
    ├── CreateCommunity
    ├── CreateSession
    ├── Chat (mode: "community" | "direct")
    └── StudentProfile
```

---

## 6. Firebase Realtime Database Schema

All application data is stored in Firebase Realtime Database under ten top-level paths:

```json
{
  "users": {
    "{uid}": {
      "name": "Eya Thebty",
      "email": "eya@university.edu",
      "university": "University of Tunis",
      "major": "Computer Science",
      "year": "2nd year",
      "bio": "...",
      "courses": ["Mobile Dev", "Databases"],
      "interests": ["AI", "Robotics"],
      "availability": "Weekday evenings",
      "profileImage": "data:image/jpeg;base64,...",
      "pushToken": "ExponentPushToken[...]",
      "isActive": true,
      "createdAt": 1764000000000
    }
  },
  "communities": {
    "{communityId}": {
      "name": "GDSC Campus Club",
      "category": "club | course | study_group",
      "subject": "Mobile & Web",
      "description": "...",
      "isPublic": true,
      "createdBy": "{uid}",
      "createdAt": 1764000000000,
      "members": {
        "{uid}": { "role": "organizer | member", "joinedAt": 1764000000000 }
      }
    }
  },
  "joinRequests": {
    "{communityId}": {
      "{requesterUid}": {
        "userId": "{requesterUid}",
        "userName": "Ahmed",
        "userMajor": "CS",
        "userUniversity": "...",
        "communityName": "GDSC Campus Club",
        "createdAt": 1764000000000
      }
    }
  },
  "messages": {
    "{communityId}": {
      "{messageId}": {
        "sender": "{uid}",
        "senderName": "Eya Thebty",
        "text": "Here is TP 2!",
        "type": "text | image | file",
        "fileUrl": "data:application/pdf;base64,...",
        "fileName": "TP2.pdf",
        "mimeType": "application/pdf",
        "fileSize": 245760,
        "createdAt": 1764000000000
      }
    }
  },
  "lastMessages": {
    "{communityId}": {
      "text": "📎 TP2.pdf",
      "senderId": "{uid}",
      "senderName": "Eya Thebty",
      "createdAt": 1764000000000
    }
  },
  "sessions": {
    "{communityId}": {
      "{sessionId}": {
        "title": "Exam Revision – Chapter 3",
        "description": "...",
        "startsAt": 1764100000000,
        "location": "Library Room B12",
        "meetingLink": "https://meet.google.com/...",
        "createdBy": "{uid}",
        "createdAt": 1764000000000,
        "rsvps": { "{uid}": "going | maybe | not_going" }
      }
    }
  },
  "directChats": {
    "{uidA_uidB}": {
      "messages": { "{messageId}": { "...": "same schema as community messages" } },
      "typing": { "{uid}": true }
    }
  },
  "userChats": {
    "{uid}": {
      "{chatId}": {
        "otherUserId": "{otherUid}",
        "otherUserName": "Baha Aoua",
        "lastMessage": "Hello!",
        "updatedAt": 1764000000000
      }
    }
  },
  "unread": {
    "{uid}": {
      "c_{communityId}": 3,
      "d_{chatId}": 1
    }
  },
  "notifications": {
    "{uid}": {
      "{notifId}": {
        "type": "message | join_request | join_approved | join_declined | member_removed | session",
        "title": "Join request · GDSC",
        "body": "Ahmed wants to join GDSC.",
        "read": false,
        "createdAt": 1764000000000,
        "communityId": "{communityId}",
        "requesterId": "{requesterUid}"
      }
    }
  }
}
```

---

## 7. Security & Access Permissions

Access control is enforced server-side via [`database.rules.json`](database.rules.json):

| Database Path | Read Permission | Write Permission |
| :--- | :--- | :--- |
| `users/$uid` | Any signed-in student | Owner (`auth.uid === $uid`) only |
| `communities/$id` | Any signed-in student | Creator (on create) or Organizers; members may only remove themselves (leave) |
| `joinRequests/$id/$uid` | Organizers of `$id` or the requester `$uid` | Requester (create on public community / cancel) or Organizer (accept/decline) |
| `messages/$id` & `lastMessages/$id` | **Members of `$id` only** | Members can post messages (as themselves); organizers can clear on delete |
| `sessions/$id` | Public community or members | Organizers manage sessions; members write their own `rsvps/$uid` |
| `directChats/$chatId` | **Only the 2 participants** (`uid1_uid2`) | Only participants can send messages or update their own `typing/$uid` |
| `userChats/$uid` | Owner (`auth.uid === $uid`) only | Owner or chat participant updating summary |
| `unread/$uid/$key` | Owner (`auth.uid === $uid`) only | Owner can reset to `0`; senders may only increment |
| `notifications/$uid/$id` | Owner (`auth.uid === $uid`) only | Owner can mark read/delete; authenticated users can create new notifications |

---

## 8. Getting Started

### Prerequisites
- **Node.js** (LTS 22.13+ recommended for Expo SDK 58; works on Node 20.20+ with engine warnings)
- **npm**
- A **Firebase project** with **Authentication (Email/Password)** and **Realtime Database** enabled (currently configured for `masterclass-8d285` in [`firebaseConfig.ts`](firebaseConfig.ts))

### Installation

```bash
# 1. Install dependencies
npm install

# 2. Start the Expo development server
npx expo start -c
```

### Setting Up Your Own Firebase Project (Optional)
If you want to connect CampusCircle to a different Firebase project:
1. Open [Firebase Console](https://console.firebase.google.com/) and create a project.
2. Enable **Authentication → Sign-in method → Email/Password**.
3. Create a **Realtime Database**, open its **Rules** tab, paste the entire contents of [`database.rules.json`](database.rules.json), and click **Publish**.
4. Register a Web app (`</>`) in **Project Settings → Your apps** and copy its `firebaseConfig` object (including `databaseURL`) into [`firebaseConfig.ts`](firebaseConfig.ts).

---

## 9. Running on Your Phone (Expo Go)

1. Install **Expo Go** (SDK 58) from the **Google Play Store** (Android) or **App Store** (iOS).
2. Run in your project folder:
   ```bash
   npx expo start -c
   ```
3. Make sure your phone and computer are on the **same Wi-Fi network**:
   - **Android:** Open **Expo Go** → tap **Scan QR code**.
   - **iPhone:** Open the **Camera** app → point at the QR code → tap **Open in Expo Go**.
4. **On university/campus Wi-Fi** (where local network access is often blocked), use tunnel mode instead:
   ```bash
   npx expo start --tunnel -c
   ```
5. To test in a desktop browser:
   ```bash
   npm run web
   ```

---

## 10. Test Scenarios (4 Core Flows + 2 Negative Cases)

To reproduce the 6 mandatory test cases documented in `rapport.pdf`:

1. **T1 — Account & Profile**: Tap **Create an account**, fill in Name, University Email, University, Courses, and Password (≥ 6 chars), then submit → lands on `HomeScreen`. Sign out from **Profile** and sign back in on `LoginScreen`.
2. **T2 — Community Discovery & Join Approval**: With Account A, create a public community (e.g., `GDSC`). With Account B, search `GDSC` in **Discover** → tap **Request to join**. Back on Account A, accept the request from **Home** (or **Notifications** / **Community Details**). Account B now has access to the community chat, and Account A can also remove a member from the **Members** tab.
3. **T3 — Rich Real-Time Messaging & Unread Badges**: Inside the community chat, send a text message, pick an emoji (😊), attach an image (🖼️), and attach a file such as `TP2.pdf` (< 4 MB, 📎). Verify the unread count pill appears on the other member's **Home** dashboard and tab bar, and resets to `0` once opened.
4. **T4 — Study Session, RSVP & State Persistence**: As an organizer, open **Community Details → Sessions → Schedule a session** with a future date and a room or `https://` link → returns automatically to Community Details. Tap **Going** on the session, reload the app, and confirm the session and RSVP persist.
5. **T5 (Negative 1 — Empty / Invalid Format)**: Try scheduling a session with a past date (e.g., `2020-01-01`) or a link without `http://` / `https://`, or creating a community with a 2-character name → submission is blocked locally and an inline red `ErrorBanner` explains the exact issue.
6. **T6 (Negative 2 — Duplicate / Size Limit / Permission)**: Try registering with an already-used email (`An account already exists with this email.`), attaching a file > 4 MB (`Please choose a file smaller than 4 MB.`), or writing without published Firebase rules (`PERMISSION_DENIED` surfaced cleanly in `ErrorBanner` with no infinite spinner).

---

## 11. Available Scripts

| Command | Description |
| :--- | :--- |
| `npm start` | Start Expo dev server |
| `npm run android` | Start Expo targeting Android |
| `npm run ios` | Start Expo targeting iOS |
| `npm run web` | Start Expo in web browser |
| `npm run typecheck` | Run TypeScript compiler check (`tsc --noEmit`) |
| `npm run lint` | Run ESLint via `expo lint` |

---

## 12. Troubleshooting

- **"Project is incompatible with this version of Expo Go"**: Make sure Expo Go on your phone is updated to **SDK 58** (matching `expo@^58.0.26` in `package.json`).
- **Expo Go stuck loading on phone**: Stop the server and run `npx expo start --tunnel -c`.
- **"Firebase Realtime Database permission denied"**: Verify that [`database.rules.json`](database.rules.json) is published in **Firebase Console → Realtime Database → Rules** for the project configured in [`firebaseConfig.ts`](firebaseConfig.ts).
- **Push notifications on Android Expo Go**: In-app toast banners, local notifications, unread badges, and the Notification Center work out of the box in Expo Go. For background remote push notifications on Android, create a development build (`npx expo prebuild` / EAS Build).

---

## 13. Future Roadmap

Reserved for future versions beyond the MVP (per the project proposal):
- Voice messages and audio notes
- Live campus location sharing for meetups
- Personalized club & study-group recommendation engine
- Dedicated EAS development/production builds with Firebase Cloud Messaging (FCM) & APNs background push notifications
