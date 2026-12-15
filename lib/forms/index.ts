// Side-effect-only imports — each registers its own forms via
// registerForm() at module scope. Adding a new lib/forms/<domain>/ folder
// means one new line here, nothing else.
import "./patients";
import "./visits";
import "./clinical";
import "./persons";
import "./orders/create-order";
import "./billing/generate-bill";
import "./billing/record-payment";
import "./inventory/create-item";
import "./inventory/create-batch";
import "./inventory/adjust-stock";
import "./inventory/create-drug";
import "./inventory/create-orderable";
import "./admin";
