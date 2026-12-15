import { OrdersWorklist } from "@/components/orders/orders-worklist";

/** Every order, across departments — the unscoped worklist. */
export default function OrdersScreen() {
  return <OrdersWorklist module="orders" title="Orders" subtitle="All patient orders" />;
}
