/** Cantidades iniciales: una nueva entrega no debe asumir toda la adopción. */
export function initialDistributionQuantities(items, isEditing = false) {
  return Object.fromEntries(items.map((item) => [
    item.product_id,
    String(isEditing ? item.current_planned : 0),
  ]));
}
