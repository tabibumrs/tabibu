import { hasAnyValue, type FieldOverrides } from "@/components/ui/dynamic-form";
import { toast } from "@/components/ui/toast";
import { diff, stripBlank } from "@/lib/forms";
import { usePersonsStore } from "@/store/persons-store";
import type { AddressDraft } from "../register-types";

/** No live options, no parsers — a plain constant, not hook-dependent. */
export const addressConfig: FieldOverrides<AddressDraft> = {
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
};

/** Address — create if new (and only if the user actually filled anything
 * in), PUT-a-diff if it already exists. */
export async function saveAddress(
  personId: string,
  address: AddressDraft,
): Promise<{ address: AddressDraft; error: string | null }> {
  const { createAddress, updateAddress } = usePersonsStore.getState();
  const { id: _addressId, saved: _addrSaved, ...addressBody } = address;

  if (address.id === null) {
    if (!hasAnyValue(stripBlank(addressBody))) {
      return { address, error: null };
    }
    const res = await createAddress(personId, addressBody);
    if (!res.ok) {
      toast.error("Couldn't save the address", {
        description: res.error,
        duration: 8000,
      });
      return { address, error: `Address: ${res.error}` };
    }
    return {
      address: { ...address, id: res.data.id, saved: addressBody },
      error: null,
    };
  }

  const changed = address.saved ? diff(address.saved, addressBody) : addressBody;
  if (Object.keys(changed).length === 0) return { address, error: null };
  const res = await updateAddress(personId, address.id, stripBlank(changed));
  if (!res.ok) {
    toast.error("Couldn't save the address", {
      description: res.error,
      duration: 8000,
    });
    return { address, error: `Address: ${res.error}` };
  }
  return { address: { ...address, saved: addressBody }, error: null };
}
