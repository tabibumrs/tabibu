// Every global-sheet page registers itself on import (lib/sheets/registry.ts)
// — imported once from app/_layout.tsx. A new page is one new file here.
import "./form-page";
import "./bill-page";
import "@/components/auth/profile-sheet";
import "./appointment-page";
import "./user-page";
import "./document-page";
