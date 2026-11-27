import { BottomTabScreenProps } from "@react-navigation/bottom-tabs";
import { CompositeScreenProps } from "@react-navigation/native";
import { NativeStackScreenProps } from "@react-navigation/native-stack";

export type RootStackParamList = {
  // signed out
  Login: undefined;
  CreateAccount: undefined;
  // signed in
  Main: undefined;
  Notifications: undefined;
  CommunityDetails: { communityId: string };
  CreateCommunity: undefined;
  CreateSession: { communityId: string; communityName: string };
  Chat:
    | { mode: "community"; communityId: string; title: string }
    | { mode: "direct"; otherUserId: string; otherUserName: string };
  StudentProfile: { userId: string };
};

export type TabParamList = {
  Home: undefined;
  Discover: undefined;
  Communities: undefined;
  Classmates: undefined;
  Profile: undefined;
};

export type ScreenProps<T extends keyof RootStackParamList> = NativeStackScreenProps<
  RootStackParamList,
  T
>;

export type TabProps<T extends keyof TabParamList> = CompositeScreenProps<
  BottomTabScreenProps<TabParamList, T>,
  NativeStackScreenProps<RootStackParamList>
>;
