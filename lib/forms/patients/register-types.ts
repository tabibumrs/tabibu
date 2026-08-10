import type { FormDraft } from "@/types/forms";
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
  UpdatePersonRequest,
  CreateAddressRequest,
} from "@/types/persons";
import type { Visit, CreateVisitRequest } from "@/types/visits";

/** Same fields as RegisterPatientRequest, but `birthdate` is a real `Date`
 * (or undefined) while editing — DynamicForm needs that to infer/render
 * DatePicker. Converted to a "YYYY-MM-DD" string only at the API boundary. */
export interface DemographicsDraft
  extends Omit<RegisterPatientRequest, "birthdate"> {
  birthdate: Date | undefined;
}

export interface VisitStepDraft {
  /** Stringified VisitType.id — "" means "use the backend's default". */
  visit_type_id: string;
  /** Stringified Department.id — "" means "not set", omitted from every
   * request. One choice routes both the visit and the queue entry, so the
   * user is only ever asked once. */
  department_id: string;
  payment_type: string;
  priority: Priority;
}

/**
 * Each of these carries its own backend-assigned id directly (not as a
 * parallel sibling field elsewhere in the draft) — the id belongs with the
 * data it identifies. `id`-ish fields are hidden from DynamicForm via
 * config since they're bookkeeping, not user input. Each also carries a
 * `saved` snapshot of the last body actually persisted (`null` until the
 * first save) — diffed against the current form on every re-save so a
 * re-visit after Back only sends fields that actually changed, and a
 * no-op re-save skips the network call entirely.
 */
export interface AddressDraft extends CreateAddressRequest {
  id: number | null;
  saved: CreateAddressRequest | null;
}

export interface NextOfKinDraft
  extends Omit<NextOfKinRequest, "relationship_type_id" | "sex"> {
  personId: string | null;
  relationshipId: number | null;
  /** Stringified RelationshipType.id — "" means "use the backend's default
   * (seeded 'Next of Kin' type)". */
  relationship_type_id: string;
  /** Overrides NextOfKinRequest's own `Sex | undefined` — DynamicForm
   * model-mode fields stay fully-populated (`""`, not `undefined`). */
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

export interface IdentifierDraft extends CreateIdentifierRequest {
  id: number | null;
  saved: CreateIdentifierRequest | null;
}

/** One entry per capturable person attribute the backend's catalog
 * declares (GET /persons/attribute-types) — a hospital can add its own
 * attribute types with zero frontend changes. Entries are created lazily,
 * only once the user actually types into that attribute's accordion
 * section. */
export interface AttributeDraft {
  attributeTypeId: number;
  value: string;
  attributeId: number | null;
  savedValue: string | null;
}

/** The model DynamicForm actually renders for the attributes step — one
 * {value} nested object per active attribute type, keyed by its name.
 * Built/read from AttributeDraft[] at render time, not stored in the
 * draft directly, since DynamicForm's model-mode needs one concrete
 * object shape to infer from. */
export type AttributesFieldModel = Record<string, { value: string }>;

export interface RegistrationDraftData extends FormDraft {
  demographics: DemographicsDraft;
  /** The exact wire-shaped body last successfully sent for step 0 (POST or
   * PUT) — `null` until the first save. Diffed against the current form on
   * every subsequent "Save & Continue" so only fields that actually
   * changed go over the wire. */
  demographicsSaved: RegisterPatientRequest | null;
  address: AddressDraft;
  attributes: AttributeDraft[];
  nextOfKin: NextOfKinDraft[];
  identifiers: IdentifierDraft[];
  visitStep: VisitStepDraft;
  patient: Patient | null;
  createdVisit: Visit | null;
  createdQueueEntry: PatientQueueEntry | null;
  /** Wire-shaped snapshots of the last body actually sent for each of the
   * visit step's two backend calls — same diff-before-PUT pattern as the
   * other steps, just split two ways since one step's Next press can touch
   * two different entities. `null` until each entity's first save. No
   * encounter is created here — registration isn't itself a clinical
   * encounter; an encounter is only created later, at the point a real one
   * (e.g. vitals collection) actually happens. */
  visitSaved: Omit<CreateVisitRequest, "patient_id"> | null;
  queueSaved: Omit<CreateQueueEntryRequest, "visit_id" | "service"> | null;
}

export const DEFAULT_DRAFT: RegistrationDraftData = {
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
    priority: "not_urgent",
  },
  patient: null,
  createdVisit: null,
  createdQueueEntry: null,
  visitSaved: null,
  queueSaved: null,
};
