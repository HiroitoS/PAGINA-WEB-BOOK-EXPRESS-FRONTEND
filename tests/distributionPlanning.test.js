import assert from "node:assert/strict";
import test from "node:test";

import { initialDistributionQuantities } from "../src/utils/distributionPlanning.js";

const adoption = [
  { product_id: 11, assignable: 20, current_planned: 3 },
  { product_id: 12, assignable: 15, current_planned: 5 },
];

test("una distribución nueva comienza sin cantidades asignadas", () => {
  assert.deepEqual(initialDistributionQuantities(adoption), { 11: "0", 12: "0" });
});

test("editar una distribución conserva las cantidades previamente planificadas", () => {
  assert.deepEqual(initialDistributionQuantities(adoption, true), { 11: "3", 12: "5" });
});

test("una adopción vacía no genera líneas de distribución", () => {
  assert.deepEqual(initialDistributionQuantities([]), {});
});
