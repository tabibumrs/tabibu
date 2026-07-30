import React, { useEffect, useMemo, useRef, useState } from "react";
import { View, Text, Platform, type ScrollView } from "react-native";
import Animated from "react-native-reanimated";
import * as Haptics from "expo-haptics";
import { router } from "expo-router";
import { ScreenContainer } from "@/components/screens/screen-container";
import { KeyboardAvoidingScrollView } from "@/components/ui/keyboard-avoiding-scroll-view";
import { useModalInsets } from "@/hooks/use-modal-insets";
import { useBreakpoint } from "@/hooks/use-breakpoint";
import { IconSymbol } from "@/components/ui/icon-symbol";
import { Button } from "@/components/ui/button";
import { HapticPressable } from "@/components/ui/haptic-pressable";
import {
  StepProgress,
  type StepProgressStep,
} from "@/components/ui/step-progress";
import {
  DynamicForm,
  hasAnyValue,
  hasIncompleteListItem,
  validateFields,
  type FieldOverrides,
} from "@/components/ui/dynamic-form";
import { Field, FieldLabel, FieldError } from "@/components/ui/field";
import { entering, exiting } from "@/components/ui/animate";
import { useDraft } from "@/hooks/use-draft";
import { useUnsavedChangesGuard } from "@/hooks/use-unsaved-changes-guard";
import { usePatientsStore } from "@/store/patients-store";
import { usePersonsStore } from "@/store/persons-store";
import { useVisitsStore } from "@/store/visits-store";
import { useQueueStore } from "@/store/queue-store";
import { useReferenceStore } from "@/store/reference-store";
import { diff, enumOptions, stripBlank } from "@/lib/forms";
import { normalizePhoneValue } from "@/components/ui/phone-input";
import { cn } from "@/lib/utils";
import type { Sex, Priority } from "@/types/enums";
import type {
  Patient,
  RegisterPatientRequest,
  CreateIdentifierRequest,
  PatientQueueEntry,
  CreateQueueEntryRequest,
} from "@/types/patients";
import type {
  NextOfKinRequest,
  UpdateRelationshipRequest,
  UpdatePersonRequest,
  CreateAddressRequest,
} from "@/types/persons";
import type {
  Visit,
  CreateVisitRequest,
  Encounter,
  CreateEncounterRequest,
} from "@/types/visits";

// ── Draft shape ──────────────────────────────────────────────────────────────

/** Same fields as RegisterPatientRequest, but `birthdate` is a real `Date`
 * (or undefined) while editing — DynamicForm needs that to infer/render
 * DatePicker. Converted to a "YYYY-MM-DD" string only at the API boundary. */
interface DemographicsDraft extends Omit<RegisterPatientRequest, "birthdate"> {
  birthdate: Date | undefined;
}

interface VisitStepDraft {
  /** Stringified VisitType.id — "" means "use the backend's default". */
  visit_type_id: string;
  /** Stringified Department.id — "" means "not set", omitted from every
   * request. One choice routes the visit, the queue entry, and the
   * encounter, so the user is only ever asked once. Field declaration
   * order here doubles as render order (visitConfig has no explicit
   * `order` overrides), so keep this ordered the way it should display. */
  department_id: string;
  payment_type: string;
  /** Stringified EncounterType.id — "" means "use the backend's default
   * (seeded 'Triage' type)". */
  encounter_type_id: string;
  priority: Priority;
  chief_complaint: string;
}

/**
 * Each of these carries its own backend-assigned id directly (not as a
 * parallel sibling field elsewhere in the draft) — the id belongs with the
 * data it identifies, so the update flow below can read it straight off the
 * object it needs to PUT, no separate lookup. `id`-ish fields are hidden
 * from DynamicForm via config (see addressConfig/nextOfKinConfig/
 * identifierConfig below) since they're bookkeeping, not user input. Each
 * also carries a `saved` snapshot of the last body actually persisted
 * (`null` until the first save) — diffed against the current form on every
 * re-save so a re-visit after Back only sends fields that actually changed,
 * and a no-op re-save skips the network call entirely.
 */
interface AddressDraft extends CreateAddressRequest {
  id: number | null;
  saved: CreateAddressRequest | null;
}
interface NextOfKinDraft extends Omit<
  NextOfKinRequest,
  "relationship_type_id" | "sex"
> {
  personId: string | null;
  relationshipId: number | null;
  /** Stringified RelationshipType.id — "" means "use the backend's default
   * (seeded 'Next of Kin' type)". Overrides NextOfKinRequest's own
   * `number | undefined` field the same way VisitStepDraft's department/
   * encounter-type selects do, since DynamicForm's select control works
   * off string option values. */
  relationship_type_id: string;
  /** Overrides NextOfKinRequest's own `Sex | undefined` — DynamicForm
   * model-mode fields stay fully-populated (`""`, not `undefined`), same
   * reasoning as DemographicsDraft's own `sex` field. */
  sex: Sex | "";
  /** The kin's own Person fields (given_name/family_name/sex/primary_phone
   * — the exact `PUT /persons/:id` body shape) are a separate backend call
   * from the Relationship's own fields (`is_emergency_contact`/
   * `relationship_type_id`, both via
   * `PUT /persons/:id/next-of-kin/:relationshipId`) — tracked as two
   * independent snapshots so each diffs and saves on its own, one failing
   * doesn't block the other. */
  savedPerson: UpdatePersonRequest | null;
  savedRelationship: {
    is_emergency_contact: boolean;
    relationship_type_id: string;
  } | null;
}
interface IdentifierDraft extends CreateIdentifierRequest {
  id: number | null;
  saved: CreateIdentifierRequest | null;
}
/** One entry per capturable person attribute the backend's catalog
 * declares (GET /persons/attribute-types) — a hospital can add its own
 * attribute types with zero frontend changes, so this can't be a fixed
 * TS field the way the other drafts are. Entries are created lazily, only
 * once the user actually types into that attribute's accordion section. */
interface AttributeDraft {
  attributeTypeId: number;
  value: string;
  attributeId: number | null;
  savedValue: string | null;
}

/** The model DynamicForm actually renders for the attributes step — one
 * {value} nested object per active attribute type, keyed by its name.
 * Built/read from AttributeDraft[] at render time (see attributesModel/
 * attributesConfig below), not stored in the draft directly, since
 * DynamicForm's model-mode needs one concrete object shape to infer from. */
type AttributesFieldModel = Record<string, { value: string }>;

interface RegistrationDraftData {
  step: number;
  /** Highest step index whose backend call(s) succeeded, -1 = none. */
  savedStep: number;
  demographics: DemographicsDraft;
  /** The exact wire-shaped body last successfully sent for step 0 (POST or
   * PUT) — `null` until the first save. Diffed against the current form on
   * every subsequent "Save & Continue" so only fields that actually
   * changed go over the wire (`PUT /patients/:id` is PATCH-style). This is
   * the one step with a real backend update route (`patients:write`'s
   * `PUT /patients/:id`) — the other steps below still have no update
   * endpoint, so they keep the old disable-after-save behavior. */
  demographicsSaved: RegisterPatientRequest | null;
  address: AddressDraft;
  attributes: AttributeDraft[];
  nextOfKin: NextOfKinDraft[];
  identifiers: IdentifierDraft[];
  visitStep: VisitStepDraft;
  patient: Patient | null;
  createdVisit: Visit | null;
  createdQueueEntry: PatientQueueEntry | null;
  createdEncounter: Encounter | null;
  /** Wire-shaped snapshots of the last body actually sent for each of the
   * visit step's three backend calls — same diff-before-PUT pattern as the
   * other steps, just split three ways since one step's Next press can
   * touch three different entities. `null` until each entity's first save. */
  visitSaved: Omit<CreateVisitRequest, "patient_id"> | null;
  queueSaved: Omit<CreateQueueEntryRequest, "visit_id" | "service"> | null;
  encounterSaved: Partial<CreateEncounterRequest> | null;
}

const DEFAULT_DRAFT: RegistrationDraftData = {
  step: 0,
  savedStep: -1,
  demographics: {
    given_name: "",
    middle_name: "",
    family_name: "",
    salutation: "",
    sex: "",
    birthdate: undefined,
    birthdate_estimated: false,
    blood_group: "",
    allergy_status: "",
    primary_phone: "",
    alt_phone: "",
    email: "",
  },
  demographicsSaved: null,
  address: {
    id: null,
    saved: null,
    preferred: true,
    address_line_1: "",
    address_line_2: "",
    village: "",
    sub_location: "",
    location: "",
    ward: "",
    sub_county: "",
    county: "",
    city: "",
    postal_code: "",
    country: "",
    latitude: 0,
    longitude: 0,
  },
  attributes: [],
  nextOfKin: [
    {
      personId: null,
      relationshipId: null,
      savedPerson: null,
      savedRelationship: null,
      given_name: "",
      family_name: "",
      sex: "",
      relationship_type_id: "",
      primary_phone: "",
      is_emergency_contact: false,
    },
  ],
  identifiers: [
    {
      id: null,
      saved: null,
      identifier_type: "",
      identifier: "",
      preferred: true,
    },
  ],
  visitStep: {
    visit_type_id: "",
    department_id: "",
    payment_type: "",
    encounter_type_id: "",
    priority: "not_urgent",
    chief_complaint: "",
  },
  patient: null,
  createdVisit: null,
  createdQueueEntry: null,
  createdEncounter: null,
  visitSaved: null,
  queueSaved: null,
  encounterSaved: null,
};

const STEPS: StepProgressStep[] = [
  { id: "demographics", label: "Demographics" },
  { id: "additional", label: "Address & additional info" },
  { id: "identification", label: "Identification" },
  { id: "visit", label: "Visit & queue" },
];

// ── Screen ───────────────────────────────────────────────────────────────────

export default function RegisterScreen() {
  const { top, bottom } = useModalInsets();
  const { md } = useBreakpoint();

  const registerPatient = usePatientsStore((s) => s.registerPatient);
  const updatePatient = usePatientsStore((s) => s.updatePatient);
  const createIdentifier = usePatientsStore((s) => s.createIdentifier);
  const updateIdentifier = usePatientsStore((s) => s.updateIdentifier);
  const createQueueEntry = usePatientsStore((s) => s.createQueueEntry);
  const updateQueueEntry = usePatientsStore((s) => s.updateQueueEntry);
  const createAddress = usePersonsStore((s) => s.createAddress);
  const updateAddress = usePersonsStore((s) => s.updateAddress);
  const createNextOfKin = usePersonsStore((s) => s.createNextOfKin);
  const updateRelationship = usePersonsStore((s) => s.updateRelationship);
  const updatePerson = usePersonsStore((s) => s.updatePerson);
  const createAttribute = usePersonsStore((s) => s.createAttribute);
  const updateAttribute = usePersonsStore((s) => s.updateAttribute);
  const createVisit = useVisitsStore((s) => s.createVisit);
  const updateVisit = useVisitsStore((s) => s.updateVisit);
  const createEncounter = useVisitsStore((s) => s.createEncounter);
  const updateEncounter = useVisitsStore((s) => s.updateEncounter);
  const enqueue = useQueueStore((s) => s.enqueue);
  const enums = useReferenceStore((s) => s.enums);
  const visitTypes = useReferenceStore((s) => s.visitTypes);
  const identifierTypes = useReferenceStore((s) => s.identifierTypes);
  const attributeTypes = useReferenceStore((s) => s.attributeTypes);
  const departments = useReferenceStore((s) => s.departments);
  const encounterTypes = useReferenceStore((s) => s.encounterTypes);
  const relationshipTypes = useReferenceStore((s) => s.relationshipTypes);

  const {
    value: draft,
    setValue: setDraft,
    discard,
  } = useDraft<RegistrationDraftData>({
    module: "patients",
    entryId: "registration",
    type: "new",
    label: "New patient registration",
    screen: "/patients/register",
    initial: DEFAULT_DRAFT,
    revive: (d) => ({
      ...d,
      demographics: {
        ...d.demographics,
        birthdate: d.demographics.birthdate
          ? new Date(d.demographics.birthdate as unknown as string)
          : undefined,
        // A previous save could have persisted a bare dial code (e.g. the
        // user picked a country, then deleted the number they'd typed) —
        // resolve it back to empty on resume rather than showing a
        // half-filled phone field that'll just fail validation again.
        primary_phone: normalizePhoneValue(d.demographics.primary_phone),
        alt_phone: normalizePhoneValue(d.demographics.alt_phone),
      },
      // A draft persisted before next-of-kin became a repeatable list (or
      // before its `phone` field was renamed to `primary_phone` to match
      // Person/UpdatePersonRequest) may still have the old shape — merge
      // each item over the current default so a missing/renamed field
      // never crashes a `.trim()`/`.some()` call downstream, instead of
      // trying to keep every historical shape in sync by hand forever.
      nextOfKin: (Array.isArray(d.nextOfKin)
        ? d.nextOfKin
        : DEFAULT_DRAFT.nextOfKin
      ).map((k) => {
        const raw = k as unknown as Record<string, unknown>;
        const primaryPhone =
          typeof raw.primary_phone === "string"
            ? raw.primary_phone
            : typeof raw.phone === "string"
              ? raw.phone
              : "";
        return {
          ...DEFAULT_DRAFT.nextOfKin[0],
          ...k,
          primary_phone: normalizePhoneValue(primaryPhone),
        };
      }),
      // DynamicForm derives its rendered field list from the model's own
      // keys (see modelToFields), not from visitConfig — a draft persisted
      // before department_id/encounter_type_id existed on VisitStepDraft
      // still has the old 4-key shape, so those selects would silently
      // never render. Merge over the current default the same way
      // nextOfKin is bridged above.
      visitStep: { ...DEFAULT_DRAFT.visitStep, ...d.visitStep },
    }),
  });

  useUnsavedChangesGuard({
    when: draft.step > 0 && draft.savedStep < STEPS.length - 1,
    onDiscard: discard,
  });

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const scrollRef = useRef<ScrollView>(null);
  const prevStepRef = useRef(draft.step);
  const direction = draft.step >= prevStepRef.current ? "forward" : "back";
  prevStepRef.current = draft.step;

  useEffect(() => {
    if (error) scrollRef.current?.scrollTo({ y: 0, animated: true });
  }, [error]);

  const isLast = draft.step === STEPS.length - 1;

  function goBack() {
    setError(null);
    setDraft({ ...draft, step: Math.max(0, draft.step - 1) });
  }

  async function handleNext() {
    setError(null);

    // Every step now has real backend update routes for everything it
    // creates, so every step is always re-visitable — each save* function
    // decides internally whether that means POST (first save), PUT-a-diff
    // (something changed since), or just advancing (nothing changed).
    if (draft.step === 0) return saveDemographics();
    if (draft.step === 1) return saveAdditionalInfo();
    if (draft.step === 2) return saveIdentification();
    return saveVisitAndQueue();
  }

  async function saveDemographics() {
    // Normalize a bare-dial-code phone (e.g. reception picked "Kenya" then
    // never typed a number, or typed one and deleted it) back to blank
    // before any check sees it — there's no reason to block registration
    // over an accidental leftover country-code selection.
    const d: DemographicsDraft = {
      ...draft.demographics,
      primary_phone: normalizePhoneValue(draft.demographics.primary_phone),
      alt_phone: normalizePhoneValue(draft.demographics.alt_phone),
    };
    if (!d.given_name.trim() || !d.family_name.trim() || !d.sex) {
      setError("First name, family name, and sex are required.");
      return;
    }
    const formatErrors = validateFields(d, demographicsConfig);
    if (Object.keys(formatErrors).length > 0) {
      setError(Object.values(formatErrors).join("\n"));
      return;
    }

    // Wire-shaped snapshot of the current form — diffed against
    // `demographicsSaved` (the last body actually persisted) so an edit
    // after saving only sends what changed, not the whole record.
    const body: RegisterPatientRequest = {
      ...d,
      birthdate: d.birthdate ? d.birthdate.toISOString().slice(0, 10) : "",
    };

    if (!draft.patient) {
      setSaving(true);
      const result = await registerPatient(
        stripBlank(body) as RegisterPatientRequest,
      );
      setSaving(false);
      if (!result.ok) {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
        setError(result.error);
        return;
      }
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      setDraft({
        ...draft,
        demographics: d,
        patient: result.data,
        demographicsSaved: body,
        savedStep: 0,
        step: 1,
      });
      return;
    }

    // Already registered — this is a re-visit after Back (or a resumed
    // draft). Edit in place via PUT /patients/:id, sending only the fields
    // that changed since the last save.
    const changed = draft.demographicsSaved
      ? diff(draft.demographicsSaved, body)
      : body;
    if (Object.keys(changed).length === 0) {
      setDraft({ ...draft, demographics: d, step: 1 });
      return;
    }

    setSaving(true);
    const result = await updatePatient(draft.patient.id, stripBlank(changed));
    setSaving(false);
    if (!result.ok) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      setError(result.error);
      return;
    }
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    setDraft({
      ...draft,
      demographics: d,
      patient: result.data,
      demographicsSaved: body,
      savedStep: Math.max(draft.savedStep, 0),
      step: 1,
    });
  }

  async function saveAdditionalInfo() {
    const personId = draft.patient?.id;
    if (!personId) {
      setError("Patient record not found — go back and try again.");
      return;
    }
    // Normalize a bare-dial-code phone on each row (see saveDemographics)
    // before either check below sees it — an accidental leftover
    // country-code selection on a next-of-kin row shouldn't block the step.
    const normalizedNextOfKin = draft.nextOfKin.map((k) => ({
      ...k,
      primary_phone: normalizePhoneValue(k.primary_phone),
    }));

    // Fail fast, before any network calls, if a row the user started
    // filling in (any visible field touched — not just the required ones,
    // so e.g. picking a Relationship alone still counts) is missing one of
    // its required fields. A row with nothing touched at all is simply
    // skipped further down (not an error) — the list itself stays optional.
    if (hasIncompleteListItem(normalizedNextOfKin, nextOfKinConfig)) {
      setError("Next of kin needs a first name, family name, and phone.");
      return;
    }
    const kinFormatErrors = normalizedNextOfKin
      .flatMap((k) => Object.values(validateFields(k, nextOfKinConfig)))
      .filter((message, i, all) => all.indexOf(message) === i);
    if (kinFormatErrors.length > 0) {
      setError(kinFormatErrors.join("\n"));
      return;
    }

    setSaving(true);
    const failures: string[] = [];
    let address = draft.address;
    let attributes = draft.attributes;
    let nextOfKin = normalizedNextOfKin;

    // Address — create if new, PUT-a-diff if it already exists.
    const { id: _addressId, saved: _addrSaved, ...addressBody } = draft.address;
    if (address.id === null) {
      if (hasAnyValue(stripBlank(addressBody))) {
        const res = await createAddress(personId, addressBody);
        if (!res.ok) failures.push(`Address: ${res.error}`);
        else
          address = { ...draft.address, id: res.data.id, saved: addressBody };
      }
    } else {
      const changed = address.saved
        ? diff(address.saved, addressBody)
        : addressBody;
      if (Object.keys(changed).length > 0) {
        const res = await updateAddress(
          personId,
          address.id,
          stripBlank(changed),
        );
        if (!res.ok) failures.push(`Address: ${res.error}`);
        else address = { ...draft.address, saved: addressBody };
      }
    }

    // Attributes — same create-or-diff-update split, per active type.
    for (const attr of draft.attributes) {
      const type = attributeTypes.find((t) => t.id === attr.attributeTypeId);
      if (!type) continue;
      if (attr.attributeId === null) {
        if (!attr.value.trim()) continue;
        const res = await createAttribute(personId, {
          attribute_type: type.name,
          value: attr.value.trim(),
        });
        if (!res.ok) {
          failures.push(`${type.name}: ${res.error}`);
        } else {
          attributes = attributes.map((a) =>
            a.attributeTypeId === attr.attributeTypeId
              ? {
                  ...a,
                  attributeId: res.data.id,
                  savedValue: attr.value.trim(),
                }
              : a,
          );
        }
      } else if (attr.value.trim() !== (attr.savedValue ?? "")) {
        const res = await updateAttribute(personId, attr.attributeId, {
          value: attr.value.trim(),
        });
        if (!res.ok) {
          failures.push(`${type.name}: ${res.error}`);
        } else {
          attributes = attributes.map((a) =>
            a.attributeTypeId === attr.attributeTypeId
              ? { ...a, savedValue: attr.value.trim() }
              : a,
          );
        }
      }
    }

    // Next of kin — each row is either created (new) or diff-updated across
    // its two independent backend calls (the kin's own Person fields via
    // updatePerson, the Relationship's is_emergency_contact/
    // relationship_type_id via updateRelationship — see NextOfKinDraft's
    // doc comment for why).
    for (const kin of normalizedNextOfKin) {
      const touched =
        kin.given_name.trim() ||
        kin.family_name.trim() ||
        kin.primary_phone.trim();
      if (kin.personId === null) {
        if (!touched) continue;
        const {
          personId: _p,
          relationshipId: _r,
          savedPerson: _sp,
          savedRelationship: _sr,
          relationship_type_id,
          sex,
          ...kinRest
        } = kin;
        const kinBody: NextOfKinRequest = {
          ...kinRest,
          relationship_type_id: Number(relationship_type_id) || undefined,
          sex: sex || undefined,
        };
        const res = await createNextOfKin(personId, kinBody);
        if (!res.ok) {
          failures.push(`Next of kin: ${res.error}`);
        } else {
          nextOfKin = nextOfKin.map((k) =>
            k === kin
              ? {
                  ...k,
                  personId: res.data.person.id,
                  relationshipId: res.data.relationship.id,
                  savedPerson: {
                    given_name: kin.given_name,
                    family_name: kin.family_name,
                    primary_phone: kin.primary_phone,
                    sex: kin.sex || undefined,
                  },
                  savedRelationship: {
                    is_emergency_contact: kin.is_emergency_contact,
                    relationship_type_id: kin.relationship_type_id,
                  },
                }
              : k,
          );
        }
        continue;
      }

      let updatedKin = kin;
      const currentPerson: UpdatePersonRequest = {
        given_name: kin.given_name,
        family_name: kin.family_name,
        primary_phone: kin.primary_phone,
        sex: kin.sex || undefined,
      };
      const personChanged = kin.savedPerson
        ? diff(kin.savedPerson, currentPerson)
        : currentPerson;
      if (Object.keys(personChanged).length > 0) {
        const res = await updatePerson(kin.personId, personChanged);
        if (!res.ok) failures.push(`Next of kin: ${res.error}`);
        else updatedKin = { ...updatedKin, savedPerson: currentPerson };
      }
      if (kin.relationshipId !== null) {
        const relBody: UpdateRelationshipRequest = {};
        if (
          kin.is_emergency_contact !==
          kin.savedRelationship?.is_emergency_contact
        ) {
          relBody.is_emergency_contact = kin.is_emergency_contact;
        }
        if (
          kin.relationship_type_id !==
          (kin.savedRelationship?.relationship_type_id ?? "")
        ) {
          relBody.relationship_type_id =
            Number(kin.relationship_type_id) || undefined;
        }
        if (Object.keys(relBody).length > 0) {
          const res = await updateRelationship(
            personId,
            kin.relationshipId,
            relBody,
          );
          if (!res.ok) {
            failures.push(`Next of kin: ${res.error}`);
          } else {
            updatedKin = {
              ...updatedKin,
              savedRelationship: {
                is_emergency_contact: kin.is_emergency_contact,
                relationship_type_id: kin.relationship_type_id,
              },
            };
          }
        }
      }
      if (updatedKin !== kin) {
        nextOfKin = nextOfKin.map((k) => (k === kin ? updatedKin : k));
      }
    }
    setSaving(false);

    // Persist whatever succeeded even on partial failure — a retry then
    // only re-attempts the pieces that actually failed, instead of
    // duplicating the ones that already made it to the backend.
    setDraft({
      ...draft,
      address,
      attributes,
      nextOfKin,
      ...(failures.length === 0
        ? { savedStep: Math.max(draft.savedStep, 1), step: 2 }
        : {}),
    });

    if (failures.length > 0) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      setError(failures.join("\n"));
      return;
    }
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
  }

  async function saveIdentification() {
    const patientId = draft.patient?.id;
    if (!patientId) {
      setError("Patient record not found — go back and try again.");
      return;
    }
    // Same "touched but incomplete" gate as next-of-kin — catches both
    // directions: a type picked with no number typed, or a number typed
    // with no type picked.
    if (hasIncompleteListItem(draft.identifiers, identifierConfig)) {
      setError(
        "Choose an identifier type and enter an ID number for each row.",
      );
      return;
    }

    setSaving(true);
    const failures: string[] = [];
    let identifiers = draft.identifiers;
    for (const item of draft.identifiers) {
      const { id: _id, saved: _saved, ...identifierBody } = item;
      if (item.id === null) {
        if (!item.identifier.trim()) continue;
        const res = await createIdentifier(patientId, identifierBody);
        if (!res.ok) {
          failures.push(
            `${item.identifier_type || "Identifier"}: ${res.error}`,
          );
        } else {
          identifiers = identifiers.map((x) =>
            x === item ? { ...x, id: res.data.id, saved: identifierBody } : x,
          );
        }
        continue;
      }
      const changed = item.saved
        ? diff(item.saved, identifierBody)
        : identifierBody;
      if (Object.keys(changed).length === 0) continue;
      const res = await updateIdentifier(patientId, item.id, changed);
      if (!res.ok) {
        failures.push(`${item.identifier_type || "Identifier"}: ${res.error}`);
      } else {
        identifiers = identifiers.map((x) =>
          x === item ? { ...x, saved: identifierBody } : x,
        );
      }
    }
    setSaving(false);

    setDraft({
      ...draft,
      identifiers,
      ...(failures.length === 0
        ? { savedStep: Math.max(draft.savedStep, 2), step: 3 }
        : {}),
    });

    if (failures.length > 0) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      setError(failures.join("\n"));
      return;
    }
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
  }

  async function saveVisitAndQueue() {
    const patient = draft.patient;
    if (!patient) {
      setError("Patient record not found — go back and try again.");
      return;
    }

    setSaving(true);
    // One department choice routes the visit, the queue entry, and the
    // encounter — the user is never asked three times for the same thing.
    const departmentId = Number(draft.visitStep.department_id) || undefined;

    // Visit — create if new, PUT-a-diff if a previous attempt already got
    // this far (e.g. the queue call failed last time and the user retried).
    // Required: a hard stop on failure, nothing downstream can proceed
    // without a visit id.
    let createdVisit = draft.createdVisit;
    let visitSaved = draft.visitSaved;
    const visitBody: Omit<CreateVisitRequest, "patient_id"> = {
      visit_type_id: Number(draft.visitStep.visit_type_id) || 0,
      payment_type: draft.visitStep.payment_type,
      department_id: departmentId,
    };
    if (!createdVisit) {
      const body = stripBlank({
        patient_id: patient.id,
        ...visitBody,
      }) as CreateVisitRequest;
      const res = await createVisit(body);
      if (!res.ok) {
        setSaving(false);
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
        setError(res.error);
        return;
      }
      createdVisit = res.data;
      visitSaved = visitBody;
    } else {
      const changed = visitSaved ? diff(visitSaved, visitBody) : visitBody;
      if (Object.keys(changed).length > 0) {
        const res = await updateVisit(createdVisit.id, stripBlank(changed));
        if (!res.ok) {
          setSaving(false);
          Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
          setError(res.error);
          return;
        }
        createdVisit = res.data;
        visitSaved = visitBody;
      }
    }
    // Persist progress so far before the queue call — if that one fails, a
    // retry must not re-POST (or re-diff-PUT) the visit that already saved.
    setDraft({ ...draft, createdVisit, visitSaved });

    // Queue entry — same create-or-diff-update split. Also required.
    let createdQueueEntry = draft.createdQueueEntry;
    let queueSaved = draft.queueSaved;
    const queueBody: Omit<CreateQueueEntryRequest, "visit_id" | "service"> = {
      priority: draft.visitStep.priority,
      department_id: departmentId,
    };
    if (!createdQueueEntry) {
      const res = await createQueueEntry(patient.id, {
        visit_id: createdVisit.id,
        service: "triage",
        ...queueBody,
      });
      if (!res.ok) {
        setSaving(false);
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
        setError(res.error);
        return;
      }
      createdQueueEntry = res.data;
      queueSaved = queueBody;
    } else {
      const changed = queueSaved ? diff(queueSaved, queueBody) : queueBody;
      if (Object.keys(changed).length > 0) {
        const res = await updateQueueEntry(
          patient.id,
          createdQueueEntry.id,
          changed,
        );
        if (!res.ok) {
          setSaving(false);
          Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
          setError(res.error);
          return;
        }
        createdQueueEntry = res.data;
        queueSaved = queueBody;
      }
    }
    // Persist progress so far before the (optional) encounter call, same
    // reasoning as above.
    setDraft({
      ...draft,
      createdVisit,
      visitSaved,
      createdQueueEntry,
      queueSaved,
    });

    // Encounter — optional and non-fatal, same as before: a failure here
    // never blocks completion, the patient is already registered and queued.
    let createdEncounter = draft.createdEncounter;
    let encounterSaved = draft.encounterSaved;
    const wantsEncounter =
      draft.visitStep.chief_complaint.trim() ||
      draft.visitStep.encounter_type_id;
    if (wantsEncounter) {
      const encounterBody: Partial<CreateEncounterRequest> = {
        chief_complaint: draft.visitStep.chief_complaint.trim(),
        encounter_type_id:
          Number(draft.visitStep.encounter_type_id) || undefined,
        department_id: departmentId,
      };
      if (!createdEncounter) {
        const res = await createEncounter(
          createdVisit.id,
          encounterBody as CreateEncounterRequest,
        );
        if (res.ok) {
          createdEncounter = res.data;
          encounterSaved = encounterBody;
        } else {
          console.warn("[register] createEncounter failed:", res.error);
        }
      } else {
        const changed = encounterSaved
          ? diff(encounterSaved, encounterBody)
          : encounterBody;
        if (Object.keys(changed).length > 0) {
          const res = await updateEncounter(createdEncounter.id, changed);
          if (res.ok) {
            createdEncounter = res.data;
            encounterSaved = encounterBody;
          } else {
            console.warn("[register] updateEncounter failed:", res.error);
          }
        }
      }
    }

    setSaving(false);
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);

    enqueue(patient.id, draft.visitStep.priority, "Outpatient Consultation");
    discard();
    router.replace("/triage");
  }

  function close() {
    router.back();
  }

  // ── Field configs (depend on live reference data) ──────────────────────────

  // Every step's config stays fully editable now — every entity this
  // screen creates has a real backend update route, so no field is ever
  // disabled after saving; see each save* function's create-vs-diff-PUT
  // branching above.
  const demographicsConfig: FieldOverrides<DemographicsDraft> = useMemo(
    () => ({
      given_name: {
        label: "First name",
        required: true,
        half: true,
        order: 1,
        parser: "name",
      },
      family_name: {
        label: "Family name",
        required: true,
        half: true,
        order: 2,
        parser: "name",
      },
      middle_name: {
        label: "Middle name",
        half: true,
        order: 3,
        parser: "name",
      },
      salutation: { half: true, order: 4, placeholder: "e.g. Mr, Mrs, Dr" },
      sex: {
        type: "select",
        required: true,
        half: true,
        order: 5,
        placeholder: "Select…",
        options: enumOptions(enums.sex ?? []),
      },
      birthdate: { type: "date", half: true, order: 6, max: new Date() },
      birthdate_estimated: {
        type: "checkbox",
        order: 7,
        label: "Date of birth is estimated",
      },
      blood_group: {
        type: "select",
        half: true,
        order: 8,
        placeholder: "Unknown",
        options: enumOptions(enums.blood_group ?? []),
      },
      allergy_status: {
        label: "Allergies",
        half: true,
        order: 9,
        placeholder: "e.g. No known allergies",
      },
      primary_phone: {
        type: "phone",
        label: "Phone",
        half: true,
        order: 10,
        parser: "phone",
      },
      alt_phone: {
        type: "phone",
        label: "Alternate phone",
        half: true,
        order: 11,
        parser: "phone",
      },
      email: { half: true, order: 12, parser: "email" },
    }),
    [enums],
  );

  const addressConfig: FieldOverrides<AddressDraft> = useMemo(
    () => ({
      id: { hidden: true },
      saved: { hidden: true },
      preferred: { hidden: true },
      latitude: { hidden: true },
      longitude: { hidden: true },
      address_line_1: { label: "Address line 1", order: 1 },
      address_line_2: { label: "Address line 2", order: 2 },
      village: { half: true, order: 3 },
      ward: { half: true, order: 4 },
      sub_location: { label: "Sub-location", half: true, order: 5 },
      location: { half: true, order: 6 },
      sub_county: { label: "Sub-county", half: true, order: 7 },
      county: { half: true, order: 8 },
      city: { half: true, order: 9 },
      postal_code: { label: "Postal code", half: true, order: 10 },
      country: { half: true, order: 11 },
    }),
    [],
  );

  // Attribute-type catalog is dynamic (hospital-declared), so model/config
  // are built at render time, one {value: string} nested object per type,
  // keyed by the type's own name — DynamicForm's "object" + accordion
  // display renders each as its own collapsed, expand-to-fill-in section.
  const activeAttributeTypes = useMemo(
    () => attributeTypes.filter((t) => !t.retired),
    [attributeTypes],
  );
  const attributesModel: AttributesFieldModel = useMemo(() => {
    const model: AttributesFieldModel = {};
    for (const t of activeAttributeTypes) {
      const existing = draft.attributes.find((a) => a.attributeTypeId === t.id);
      model[t.name] = { value: existing?.value ?? "" };
    }
    return model;
  }, [activeAttributeTypes, draft.attributes]);
  const attributesConfig: FieldOverrides<AttributesFieldModel> = useMemo(() => {
    const config: FieldOverrides<AttributesFieldModel> = {};
    for (const t of activeAttributeTypes) {
      config[t.name] = {
        type: "object",
        nestedDisplay: "accordion",
        nestedConfig: {
          value: {
            label: "",
            placeholder: t.description || `Enter ${t.name.toLowerCase()}`,
          },
        },
      };
    }
    return config;
  }, [activeAttributeTypes]);

  const nextOfKinConfig: FieldOverrides<NextOfKinDraft> = useMemo(
    () => ({
      personId: { hidden: true },
      relationshipId: { hidden: true },
      savedPerson: { hidden: true },
      savedRelationship: { hidden: true },
      given_name: {
        label: "First name",
        required: true,
        half: true,
        parser: "name",
      },
      family_name: {
        label: "Family name",
        required: true,
        half: true,
        parser: "name",
      },
      sex: {
        type: "select",
        half: true,
        placeholder: "Unknown",
        required: true,
        options: enumOptions(enums.sex ?? []),
      },
      // b_is_to_a describes the kin's relation to the patient (the kin is
      // PersonB, the patient is PersonA in repo.CreateNextOfKin) — e.g.
      // b_is_to_a: "Daughter" reads as "this person is the patient's
      // daughter", which is what's being asked here.
      relationship_type_id: {
        label: "Relationship",
        type: "select",
        placeholder: "Next of kin (default)",
        half: true,
        required: true,
        options: relationshipTypes.map((rt) => ({
          label: rt.b_is_to_a,
          value: String(rt.id),
        })),
      },
      primary_phone: {
        label: "Phone",
        type: "phone",
        required: true,
        parser: "phone",
      },
      is_emergency_contact: {
        type: "checkbox",
        label: "Emergency contact",
      },
    }),
    [enums, relationshipTypes],
  );

  const identifierConfig: FieldOverrides<IdentifierDraft> = useMemo(
    () => ({
      id: { hidden: true },
      saved: { hidden: true },
      identifier_type: {
        label: "ID type",
        type: "select",
        required: true,
        placeholder: "Select…",
        half: true,
        options: identifierTypes.map((t) => ({
          label: t.name,
          value: t.name,
        })),
      },
      identifier: { label: "ID number", required: true, half: true },
      preferred: { hidden: true },
    }),
    [identifierTypes],
  );

  const visitConfig: FieldOverrides<VisitStepDraft> = useMemo(
    () => ({
      visit_type_id: {
        label: "Visit type",
        type: "select",
        placeholder: "Outpatient (default)",
        half: true,
        options: visitTypes.map((vt) => ({
          label: vt.name,
          value: String(vt.id),
        })),
      },
      department_id: {
        label: "Department",
        type: "select",
        placeholder: "Select…",
        half: true,
        options: departments.map((d) => ({
          label: d.name,
          value: String(d.id),
        })),
      },
      payment_type: {
        label: "Payment method",
        type: "select",
        placeholder: "Select…",
        half: true,
        options: enumOptions(enums.payment_type ?? []),
      },
      encounter_type_id: {
        label: "Encounter type",
        type: "select",
        placeholder: "Triage (default)",
        half: true,
        options: encounterTypes.map((t) => ({
          label: t.name,
          value: String(t.id),
        })),
      },
      priority: {
        label: "Triage priority",
        type: "toggle-group",
        options: [
          { label: "Not urgent", value: "not_urgent" },
          { label: "Urgent", value: "urgent" },
          { label: "Emergency", value: "emergency" },
        ],
      },
      chief_complaint: {
        label: "Chief complaint",
        type: "textarea",
        placeholder: "e.g. Left shoulder pain",
      },
    }),
    [visitTypes, enums, departments, encounterTypes],
  );

  // Every step always potentially has changes to save (all of them stay
  // editable now), so there's no more no-network-trip "Continue" case to
  // special-case — each save* function itself no-ops the network call when
  // there's genuinely nothing to send.
  const nextLabel = isLast ? "Register & Queue" : "Save & Continue";

  return (
    <ScreenContainer
      skipBottomPad={Platform.OS !== "android"}
      className="bg-background"
      modal={true}
      style={{ marginTop: top }}
    >
      <View className="gap-3 px-4 py-3">
        <View className="flex-row items-center gap-3">
          <HapticPressable
            onPress={close}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel="Close"
            className="h-9 w-9 items-center justify-center rounded-full border border-border bg-card"
          >
            <IconSymbol name="chevron.left" size={16} color="#71717a" />
          </HapticPressable>
          <Text className="text-base font-bold text-foreground">
            Register Patient
          </Text>
        </View>
        <View className="flex flex-row items-center justify-center gap-3 px-4 py-3 w-full">
          <StepProgress
            steps={STEPS}
            current={draft.step}
            completedUpTo={draft.savedStep}
            className="w-full max-w-5xl"
          />
        </View>
      </View>

      <KeyboardAvoidingScrollView
        ref={scrollRef}
        contentContainerStyle={{
          padding: 16,
          paddingBottom: 32,
        }}
      >
        <View className={cn("w-full self-center gap-5", md && "max-w-4xl")}>
          {error ? (
            <Field>
              <FieldError>
                <Text className="text-sm text-danger">{error}</Text>
              </FieldError>
            </Field>
          ) : null}

          <Animated.View
            key={draft.step}
            entering={
              direction === "forward"
                ? entering.slideInRight
                : entering.slideInLeft
            }
            exiting={
              direction === "forward"
                ? exiting.slideOutLeft
                : exiting.slideOutRight
            }
            className="w-full gap-5 rounded-2xl border border-border bg-card p-5 border-continuous"
          >
            <Text className="text-lg font-bold text-foreground">
              {STEPS[draft.step].label}
            </Text>

            {draft.step === 0 ? (
              <DynamicForm<DemographicsDraft>
                model={draft.demographics}
                config={demographicsConfig}
                onChange={(demographics: DemographicsDraft) =>
                  setDraft({ ...draft, demographics })
                }
              />
            ) : null}

            {draft.step === 1 ? (
              <View className="gap-6">
                <View className="gap-2">
                  <FieldLabel>Home address</FieldLabel>
                  <DynamicForm<AddressDraft>
                    model={draft.address}
                    config={addressConfig}
                    onChange={(address: AddressDraft) =>
                      setDraft({ ...draft, address })
                    }
                  />
                </View>

                {attributeTypes.length > 0 ? (
                  <View className="gap-2">
                    <FieldLabel>Additional details</FieldLabel>
                    <DynamicForm<AttributesFieldModel>
                      key={activeAttributeTypes.map((t) => t.id).join(",")}
                      model={attributesModel}
                      config={attributesConfig}
                      onChange={(updated: AttributesFieldModel) =>
                        setDraft({
                          ...draft,
                          attributes: activeAttributeTypes.map((t) => {
                            const existing = draft.attributes.find(
                              (a) => a.attributeTypeId === t.id,
                            );
                            return {
                              attributeTypeId: t.id,
                              value: updated[t.name]?.value ?? "",
                              attributeId: existing?.attributeId ?? null,
                              savedValue: existing?.savedValue ?? null,
                            };
                          }),
                        })
                      }
                    />
                  </View>
                ) : null}

                <DynamicForm<{ nextOfKin: NextOfKinDraft[] }>
                  model={{ nextOfKin: draft.nextOfKin }}
                  config={{
                    nextOfKin: {
                      type: "list",
                      label: "Next of kin",
                      itemConfig: nextOfKinConfig,
                      itemDefault: () => ({
                        personId: null,
                        relationshipId: null,
                        savedPerson: null,
                        savedRelationship: null,
                        given_name: "",
                        family_name: "",
                        sex: "",
                        relationship_type_id: "",
                        primary_phone: "",
                        is_emergency_contact: false,
                      }),
                      itemLabel: (_item, i) => `Next of kin ${i + 1}`,
                      listMin: 0,
                    },
                  }}
                  onChange={(updated: { nextOfKin: NextOfKinDraft[] }) =>
                    setDraft({ ...draft, nextOfKin: updated.nextOfKin })
                  }
                />
              </View>
            ) : null}

            {draft.step === 2 ? (
              <DynamicForm<{ identifiers: IdentifierDraft[] }>
                model={{ identifiers: draft.identifiers }}
                config={{
                  identifiers: {
                    type: "list",
                    label: "Identifier",
                    itemConfig: identifierConfig,
                    itemDefault: () => ({
                      id: null,
                      saved: null,
                      identifier_type: "",
                      identifier: "",
                      preferred: false,
                    }),
                    itemLabel: (_item, i) => `Identifier ${i + 1}`,
                    listMin: 1,
                  },
                }}
                onChange={(updated: { identifiers: IdentifierDraft[] }) =>
                  setDraft({ ...draft, identifiers: updated.identifiers })
                }
              />
            ) : null}

            {draft.step === 3 ? (
              <DynamicForm<VisitStepDraft>
                model={draft.visitStep}
                config={visitConfig}
                onChange={(visitStep: VisitStepDraft) =>
                  setDraft({ ...draft, visitStep })
                }
              />
            ) : null}
          </Animated.View>
        </View>
      </KeyboardAvoidingScrollView>

      <View
        className="flex-row items-center justify-between gap-3 px-4 py-3"
        style={{ paddingBottom: bottom + 12 }}
      >
        <Button
          size="sm"
          variant="ghost"
          disabled={draft.step === 0 || saving}
          onPress={goBack}
          className="h-10 min-h-0 rounded-full px-4"
          textClassName="text-sm"
        >
          Back
        </Button>
        <Button
          size="sm"
          onPress={handleNext}
          loading={saving}
          className="h-10 min-h-0 rounded-full px-6"
          textClassName="text-sm"
          icon={
            isLast ? (
              <IconSymbol name="person.badge.plus" size={15} color="#ffffff" />
            ) : undefined
          }
        >
          {nextLabel}
        </Button>
      </View>
    </ScreenContainer>
  );
}
