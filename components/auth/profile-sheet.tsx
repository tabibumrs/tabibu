import { View } from "react-native";
import { router } from "expo-router";
import { Alert } from "@/components/ui/alert";
import { useSheet, useSheetChrome } from "@/components/sheets/sheet-context";
import { registerSheet, type SheetPageProps } from "@/lib/sheets/registry";
import { sheets } from "@/lib/sheets/runtime";
import { useSessionStore } from "@/store/session-store";
import type { Profile } from "@/types/admin";
import { AuthForm } from "./auth-form";
import { BackendUrlStep } from "./backend-url-step";
import { ProfilePicker } from "./profile-picker";

export type ProfileSheetStep = "profiles" | "server" | "signin";

export interface ProfileSheetRequest {
  step: ProfileSheetStep;
  /** Close once a server is set instead of continuing to sign in — the
   * login screen, which signs in itself. */
  connectOnly?: boolean;
}

/**
 * Open the profile sheet from anywhere — the dashboard's profile pill,
 * Settings, the login screen. Defaults to the profiles list.
 *
 * @example profileSheet.open()
 * @example profileSheet.open({ step: "server" })              // add an account
 * @example profileSheet.open({ step: "server", connectOnly: true }) // login screen
 */
export const profileSheet = {
  open(request: Partial<ProfileSheetRequest> = {}) {
    sheets.open(`auth.${request.step ?? "profiles"}`, {
      connectOnly: request.connectOnly ? "1" : undefined,
    });
  },
};

type ProfileParams = { connectOnly?: string };

// Signed out means the sheet was opened over the login screen. There, a
// chosen profile (or a newly set server) only pre-fills the login screen
// and closes the sheet — signing in happens on the login screen itself,
// which is where every method lives (password today, SSO/passkey later).
// Signed in, the sheet keeps the whole add/re-auth flow so the user never
// leaves the app.
const onLoginScreen = () => !useSessionStore.getState().isAuthenticated;

/**
 * Profiles — every profile task is a page of the global sheet: switch
 * between saved profiles, add one (server URL → sign in), re-authenticate
 * one whose token is gone. Each step is pushed inside the same sheet, so
 * the header chevron steps back and a swipe closes the whole flow.
 */
function ProfilesPage({ params }: SheetPageProps<ProfileParams>) {
  const sheet = useSheet();
  const isAuthenticated = useSessionStore((s) => s.isAuthenticated);

  // Same confirm as Settings → Account's "Sign Out".
  function confirmSignOut() {
    Alert.alert(
      "Sign out?",
      "You'll need to sign in again to use this account.",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Sign Out",
          style: "destructive",
          onPress: async () => {
            await useSessionStore.getState().signOut();
            sheet.close();
            router.replace("/auth/login");
          },
        },
      ],
    );
  }

  // Sign-out lives in the footer pill, on the Profiles page only and only
  // while someone is signed in — nothing to sign out of on the login screen.
  useSheetChrome({
    title: "Profiles",
    actions: isAuthenticated
      ? [
          {
            key: "sign-out",
            label: "Sign out",
            icon: "rectangle.portrait.and.arrow.right",
            primary: true,
            tint: "danger",
            onPress: confirmSignOut,
          },
        ]
      : undefined,
  });

  function startReauth(profile: Profile) {
    useSessionStore.getState().prefillFromProfile(profile);
    if (onLoginScreen()) sheet.close();
    else sheet.push("auth.signin", params);
  }

  return (
    <View className="px-4 pb-8 pt-2">
      <ProfilePicker
        onAdd={() => {
          useSessionStore.getState().resetAuthFlow();
          sheet.push("auth.server", params);
        }}
        onNeedsReauth={startReauth}
        onSwitched={sheet.close}
      />
    </View>
  );
}

function ServerPage({ params }: SheetPageProps<ProfileParams>) {
  const sheet = useSheet();
  const backendUrl = useSessionStore((s) => s.authBackendUrl);
  useSheetChrome({ title: "Server" });
  return (
    <View className="px-4 pb-8 pt-2">
      <BackendUrlStep
        // Keyed so re-entering the step starts from the current URL rather
        // than whatever was typed last time.
        key={backendUrl ?? "none"}
        initialUrl={backendUrl ?? undefined}
        onContinue={(url) => {
          useSessionStore.getState().setAuthBackendUrl(url);
          if (params.connectOnly === "1" || onLoginScreen()) sheet.close();
          else sheet.push("auth.signin", params);
        }}
      />
    </View>
  );
}

function SignInPage({ params }: SheetPageProps<ProfileParams>) {
  const sheet = useSheet();
  useSheetChrome({ title: "Sign in" });
  return (
    <View className="px-4 pb-8 pt-2">
      <AuthForm
        onSuccess={sheet.close}
        onChangeServer={() => sheet.push("auth.server", params)}
      />
    </View>
  );
}

const SNAP = [0.5, 0.88];
registerSheet({ id: "auth.profiles", Page: ProfilesPage, snapPoints: SNAP });
registerSheet({ id: "auth.server", Page: ServerPage, snapPoints: SNAP });
registerSheet({ id: "auth.signin", Page: SignInPage, snapPoints: SNAP });
