import { useEffect, useMemo, useState } from "react";
import { ScopedTheme } from "uniwind";
import { Linking, View } from "react-native";
import { nav } from "@/lib/navigation";
import { ScreenLayout } from "@/components/screens/screen-layout";
import type { ScreenLayoutConfig } from "@/components/screens/screen-layout";
import {
  PersonGradientBackground,
  PersonPhotoBackground,
} from "@/components/backgrounds";
import { Avatar } from "@/components/ui/avatar";
import { AvatarPicker } from "@/components/ui/files";
import { usePrivilege } from "@/hooks/use-privilege";
import { HapticPressable } from "@/components/ui/haptic-pressable";
import { IconSymbol } from "@/components/ui/icon-symbol";
import { Text } from "@/components/ui/text";
import { DataInfoCard } from "@/components/ui/data";
import type { DataRowConfig } from "@/components/ui/data";
import type { FieldOverrides } from "@/components/ui/dynamic-form";
import { RelationshipChipRow } from "./relationship-chip-row";
import { usePersonsStore } from "@/store/persons-store";
import { usePatientsStore } from "@/store/patients-store";
import { useAdminStore } from "@/store/admin-store";
import { useReferenceStore } from "@/store/reference-store";
import { forms } from "@/lib/forms/runtime";
import { diff, enumOptions, formatLabel, stripBlank } from "@/lib/forms";
import { useThemeColor } from "@/hooks/use-theme-color";
import { fullName } from "@/lib/format";
import type {
  Person,
  UpdatePersonRequest,
  RelationshipWithPerson,
} from "@/types/persons";
import type { Sex } from "@/types/enums";

const NOT_FOUND_CONFIG: ScreenLayoutConfig = {
  module: "persons",
  title: "Person",
};

interface PersonDetailContentProps {
  id: string;
  /** Set by the split-view detail pane (see app/(tabs)/persons/index.tsx) —
   * the split-view's own outer frame already reserves the sidebar gutter
   * once. A normally-pushed screen ([id].tsx) omits this. */
  ignoreSidebarInset?: boolean;
}

/**
 * The shared detail body for both the pushed-screen route ([id].tsx, phone)
 * and the split-view detail pane (index.tsx, wide) — one implementation,
 * two shells. Callers should key this by `id`
 * (`<PersonDetailContent key={id} .../>`) so switching the selected person
 * in split-view mode gets a clean remount instead of trying to reset every
 * piece of internal state (loading flags, edit-card snapshots) by hand.
 */
export function PersonDetailContent({
  id,
  ignoreSidebarInset,
}: PersonDetailContentProps) {
  const getPerson = usePersonsStore((s) => s.getPerson);
  const updatePerson = usePersonsStore((s) => s.updatePerson);
  const fetchRelationships = usePersonsStore((s) => s.fetchRelationships);
  const getPatient = usePatientsStore((s) => s.getPatient);
  const fetchUsers = useAdminStore((s) => s.fetchUsers);
  const enums = useReferenceStore((s) => s.enums);

  const [person, setPerson] = useState<Person | null>(null);
  const [notFound, setNotFound] = useState(false);
  const [nextOfKin, setNextOfKin] = useState<RelationshipWithPerson[]>([]);
  const [kinOf, setKinOf] = useState<RelationshipWithPerson[]>([]);
  const [linkedPatientId, setLinkedPatientId] = useState<string | null>(null);
  const [hasUserAccount, setHasUserAccount] = useState(false);
  const [refreshIcon, setRefreshIcon] = useState<
    "arrow.clockwise" | "spin.arrow.clockwise"
  >("arrow.clockwise");

  async function loadPerson() {
    const res = await getPerson(id);
    if (res.ok) setPerson(res.data);
    else setNotFound(true);
  }

  async function loadLinks() {
    const [patientRes, usersRes, kinRes, kinOfRes] = await Promise.all([
      getPatient(id),
      fetchUsers({ person_id: id }),
      fetchRelationships(id, "as_subject"),
      fetchRelationships(id, "as_kin"),
    ]);
    setLinkedPatientId(patientRes.ok ? patientRes.data.id : null);
    setHasUserAccount(usersRes.ok && usersRes.data.data.length > 0);
    setNextOfKin(kinRes.ok ? kinRes.data.data : []);
    setKinOf(kinOfRes.ok ? kinOfRes.data.data : []);
  }

  // `id` never changes within one mounted instance — callers key this
  // component by `id` (see this file's own doc comment) so a different
  // person is a fresh mount, not a prop change to react to. The initial
  // `useState(null)` above is already the correct reset; this effect only
  // needs to kick off the fetches. Deferred one microtask — same reasoning
  // as patients/index.tsx's own `load` calls: moves the (eventual, post-
  // await) setState calls outside the effect's own synchronous body.
  useEffect(() => {
    queueMicrotask(loadPerson);
    queueMicrotask(loadLinks);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  async function handleReload() {
    setRefreshIcon("spin.arrow.clockwise");
    await Promise.all([loadPerson(), loadLinks()]).finally(() =>
      setRefreshIcon("arrow.clockwise"),
    );
  }

  // A stable component per photo — ScreenLayout renders `background` as a
  // component, so a fresh inline one each render would remount the image.
  const photoUrl = person?.photo_url;
  const photoBackground = useMemo(
    () =>
      photoUrl
        ? function PhotoBackground() {
            return <PersonPhotoBackground uri={photoUrl} />;
          }
        : undefined,
    [photoUrl],
  );

  if (notFound) {
    return (
      <ScreenLayout config={{ ...NOT_FOUND_CONFIG, ignoreSidebarInset }}>
        <View className="flex-1 items-center justify-center px-6">
          <Text muted>Person not found.</Text>
        </View>
      </ScreenLayout>
    );
  }

  const config: ScreenLayoutConfig = {
    module: "persons",
    title: person ? fullName(person.given_name, person.family_name) : "Person",
    showBack: true,
    ignoreSidebarInset,
    background: photoBackground ?? PersonGradientBackground,
    blurTintColor: "transparent",
    actions: [
      {
        label: "Reload",
        icon: refreshIcon,
        onPress: handleReload,
      },
      {
        label: "Restrict access",
        icon: "lock.fill",
        onPress: () => {},
      },
      {
        label: "Delete person",
        icon: "trash",
        variant: "destructive",
        onPress: () => {},
      },
    ],
  };

  return (
    // ScreenLayout already scrolls its children itself (its default
    // scrollable={true} wraps them in @/components/ui/parallax-scroll-view,
    // the same primitive the standalone ScreenLayoutFlashList branch wires
    // onto for a list body) — no extra ScreenLayoutScrollView wrapper here.
    // That component's native implementation renders `Tabs.ScrollView` and
    // requires a `ScreenLayoutTabs`/`Tabs.Container` ancestor, which a plain,
    // non-tabbed detail screen like this one never has.
    // The backdrop is dark in both app themes, so everything on it — the
    // header chrome included — renders with the dark theme's tokens.
    <ScopedTheme theme="dark">
      <ScreenLayout config={config}>
        <PersonHeader
          person={person}
          onPhotoChange={(url) =>
            setPerson((p) => (p ? { ...p, photo_url: url || undefined } : p))
          }
        />
        <View className="gap-3 px-4 pb-8">
          {person ? (
            <DetailsCard person={person} onSave={updatePerson} enums={enums} />
          ) : null}
  
          {linkedPatientId || hasUserAccount ? (
            <View className="gap-2 rounded-3xl bg-white/10 p-5 border-continuous">
              <Text weight="semibold">Linked records</Text>
              {linkedPatientId ? (
                <HapticPressable
                  onPress={() =>
                    nav.patient(linkedPatientId)
                  }
                  className="flex-row items-center justify-between py-1"
                >
                  <Text>Patient record</Text>
                  <IconSymbol name="chevron.right" size={16} color="#8E8E93" />
                </HapticPressable>
              ) : null}
              {hasUserAccount ? (
                <View className="flex-row items-center justify-between py-1">
                  <Text>User account</Text>
                  <Text muted size="sm">
                    Linked
                  </Text>
                </View>
              ) : null}
            </View>
          ) : null}
  
          <View className="gap-3 rounded-3xl bg-white/10 p-5 border-continuous">
            <Text weight="semibold">Next of kin</Text>
            <RelationshipChipRow
              relationships={nextOfKin}
              onAdd={() => {
                forms.open("persons.create-next-of-kin", { personId: id });
              }}
            />
          </View>
  
          {kinOf.length > 0 ? (
            <View className="gap-3 rounded-3xl bg-white/10 p-5 border-continuous">
              <Text weight="semibold">Next of kin to</Text>
              <RelationshipChipRow relationships={kinOf} />
            </View>
          ) : null}
        </View>
      </ScreenLayout>
    </ScopedTheme>
  );
}

/** Large avatar + name + quick actions — painted over `PersonGradientBackground`
 * (set as the whole screen's `ScreenLayoutConfig.background`, not just this
 * header strip; see this file's `config` above). The glass avatar lets that
 * backdrop show through it, per the iOS Contacts reference. */
function PersonHeader({
  person,
  onPhotoChange,
}: {
  person: Person | null;
  onPhotoChange?: (url: string) => void;
}) {
  const canEdit = usePrivilege("persons:write");
  const primaryPhone = person?.primary_phone;
  const email = person?.email;
  const subtitle = [person?.sex ? formatLabel(person.sex) : null, primaryPhone]
    .filter(Boolean)
    .join(" · ");

  return (
    <View className="items-center gap-3 px-4 pb-8 pt-4">
      {person && canEdit ? (
        <AvatarPicker
          table="persons"
          id={person.id}
          kind="avatar"
          given={person.given_name}
          family={person.family_name}
          photoUrl={person.photo_url}
          size={120}
          onChange={onPhotoChange}
        />
      ) : (
        <Avatar
          glass
          given={person?.given_name}
          family={person?.family_name}
          photoUrl={person?.photo_url}
          size={120}
          variant="people"
        />
      )}

      <View className="items-center gap-1">
        <Text className="text-center text-3xl font-bold text-foreground">
          {person ? fullName(person.given_name, person.family_name) : " "}
        </Text>
        {subtitle ? (
          <Text muted className="text-center">
            {subtitle}
          </Text>
        ) : null}
      </View>

      <View className="mt-3 flex-row gap-6">
        <QuickAction
          icon="message.fill"
          label="Chat"
          disabled
          onPress={() => {}}
        />
        <QuickAction
          icon="phone.fill"
          label="Call"
          disabled={!primaryPhone}
          onPress={() => primaryPhone && Linking.openURL(`tel:${primaryPhone}`)}
        />
        <QuickAction
          icon="envelope.fill"
          label="Email"
          disabled={!email}
          onPress={() => email && Linking.openURL(`mailto:${email}`)}
        />
      </View>
    </View>
  );
}

function QuickAction({
  icon,
  label,
  onPress,
  disabled,
}: {
  icon: "message.fill" | "phone.fill" | "envelope.fill";
  label: string;
  onPress: () => void;
  disabled?: boolean;
}) {
  const foreground = useThemeColor("foreground");
  const mutedForeground = useThemeColor("muted-foreground");

  return (
    <View className="items-center gap-1.5">
      <HapticPressable
        glass
        interactive
        radius={999}
        disabled={disabled}
        onPress={onPress}
        style={{
          width: 52,
          height: 52,
          alignItems: "center",
          justifyContent: "center",
          opacity: disabled ? 0.4 : 1,
        }}
      >
        <IconSymbol
          name={icon}
          size={20}
          color={disabled ? mutedForeground : foreground}
        />
      </HapticPressable>
      <Text size="xs" muted>
        {label}
      </Text>
    </View>
  );
}

interface DetailsView {
  salutation: string;
  sex: Sex | "";
  primary_phone: string;
  email: string;
}

function toDetailsView(person: Person): DetailsView {
  return {
    salutation: person.salutation ?? "",
    sex: person.sex,
    primary_phone: person.primary_phone ?? "",
    email: person.email ?? "",
  };
}

function detailsWireBody(v: DetailsView): UpdatePersonRequest {
  return {
    salutation: v.salutation,
    sex: v.sex,
    primary_phone: v.primary_phone,
    email: v.email,
  };
}

const detailsViewConfig: DataRowConfig<DetailsView> = {};

function DetailsCard({
  person,
  onSave,
  enums,
}: {
  person: Person;
  onSave: (
    id: string,
    body: UpdatePersonRequest,
  ) => Promise<{ ok: boolean; error?: string }>;
  enums: Record<string, string[]>;
}) {
  const [saved, setSaved] = useState<UpdatePersonRequest>(() =>
    detailsWireBody(toDetailsView(person)),
  );
  const [saving, setSaving] = useState(false);

  const editConfig: FieldOverrides<DetailsView> = {
    salutation: { half: true, order: 1, placeholder: "e.g. Mr, Mrs, Dr" },
    sex: {
      type: "select",
      half: true,
      order: 2,
      placeholder: "Select…",
      options: enumOptions(enums.sex ?? []),
    },
    primary_phone: { type: "phone", parser: "phone", order: 3, label: "Phone" },
    email: { parser: "email", order: 4 },
  };

  async function handleSave(updated: DetailsView) {
    const nextBody = detailsWireBody(updated);
    const changed = diff(saved, nextBody);
    if (Object.keys(changed).length === 0) return;
    setSaving(true);
    const res = await onSave(person.id, stripBlank(changed));
    setSaving(false);
    if (res.ok) setSaved(nextBody);
  }

  return (
    <DataInfoCard<DetailsView>
      title="Details"
      icon="person.fill"
      data={toDetailsView(person)}
      config={detailsViewConfig}
      editConfig={editConfig}
      onSave={handleSave}
      saving={saving}
      className="rounded-3xl bg-white/10"
    />
  );
}
