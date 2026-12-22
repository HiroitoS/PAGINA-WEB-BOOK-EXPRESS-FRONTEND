import { FiAlertTriangle, FiCheckCircle } from "react-icons/fi";

const quantityClass = "h-10 w-20 rounded-lg border border-gray-300 bg-white px-2 text-right text-sm font-bold tabular-nums text-gray-950 focus:border-red-700 focus:outline-none focus:ring-2 focus:ring-red-100";

function CountField({ row, counts, onCountChange }) {
  return (
    <input
      type="number"
      inputMode="numeric"
      min="0"
      step="1"
      className={quantityClass}
      aria-label={"Conteo de " + row.product + ", guía " + row.guide}
      value={counts[row.reservationId] ?? ""}
      onChange={(event) => onCountChange(row.reservationId, event.target.value)}
      placeholder="—"
    />
  );
}

function Difference({ value }) {
  if (value === null) return <span className="text-gray-400">—</span>;
  if (value === 0) {
    return <span className="inline-flex items-center gap-1 font-semibold text-green-700">
      <FiCheckCircle aria-hidden="true" /> 0
    </span>;
  }
  return <span className="inline-flex items-center gap-1 font-bold text-red-700">
    <FiAlertTriangle aria-hidden="true" /> {value > 0 ? "+" : ""}{value}
  </span>;
}

function LotChoices({ item, quantities, onChange, selected }) {
  const lots = item.lots.filter((lot) => lot.free > 0);
  return (
    <details className="rounded-lg border border-gray-200 bg-gray-50 px-3 py-2">
      <summary className="cursor-pointer text-xs font-semibold text-gray-900">
        {item.product} · Guías ({selected}/{item.planned})
      </summary>
      {lots.length ? (
        <div className="mt-3 grid gap-2 sm:grid-cols-2">
          {lots.map((lot) => (
            <label key={lot.stock_entry_id} className="flex items-center justify-between gap-2 rounded-lg border border-gray-200 bg-white p-2">
              <span className="min-w-0 text-xs text-gray-800">
                Guía <strong>{lot.receipt_number}</strong>
                <span className="block text-gray-600">Libres: {lot.free}</span>
              </span>
              <input type="number" inputMode="numeric" min="0" max={lot.free} step="1"
                className={quantityClass}
                aria-label={"Unidades a reservar de " + item.product + ", guía " + lot.receipt_number}
                value={quantities[lot.stock_entry_id] ?? ""}
                onChange={(event) => onChange(lot.stock_entry_id, event.target.value)}
              />
            </label>
          ))}
        </div>
      ) : (
        <p className="mt-2 text-xs text-red-700">No hay unidades libres de este producto en el origen.</p>
      )}
      <p className={"mt-2 text-xs font-semibold " + (selected === item.planned ? "text-green-700" : "text-red-700")}>
        Seleccionadas: {selected} de {item.planned}
      </p>
    </details>
  );
}

/**
 * Vista compacta del mismo stock del backend: no crea reservas ni movimientos.
 * Las guías se seleccionan solo si el usuario escoge asignación manual.
 */
export default function DistributionPreparationTable({
  preparation, counts, onCountChange, manualSelection, lotQuantities,
  onLotQuantityChange, lotSelection, canManage,
}) {
  const items = preparation.items ?? [];
  const status = preparation.status;
  const reservations = (preparation.reservations ?? []).filter((lot) => lot.status === "active");
  const showingCount = status === "reserved" || status === "prepared";
  const rows = showingCount && reservations.length
    ? reservations.map((lot) => {
      const counted = status === "prepared" ? lot.counted_quantity : counts[lot.id];
      const countProvided = counted !== undefined && counted !== null && String(counted).trim() !== "";
      const number = countProvided ? Number(counted) : null;
      return {
        key: "reservation-" + lot.id,
        product: lot.product,
        productCode: lot.product_code,
        guide: lot.receipt_number,
        planned: lot.quantity,
        free: null,
        reserved: lot.quantity,
        reservationId: lot.id,
        counted: countProvided ? counted : "",
        difference: number !== null && Number.isSafeInteger(number) ? number - lot.quantity : null,
      };
    })
    : items.map((item) => {
      const guides = item.lots.filter((lot) => lot.free > 0).map((lot) => lot.receipt_number);
      return {
        key: "product-" + item.product_id,
        product: item.product,
        productCode: item.product_code,
        guide: guides.length === 1 ? guides[0] : guides.length ? guides.length + " guías" : "Sin lote disponible",
        planned: item.planned,
        free: item.free_at_origin,
        reserved: item.already_reserved,
        reservationId: null,
        counted: "",
        difference: null,
        shortage: item.shortage,
      };
    });
  const totalPlanned = items.reduce((sum, item) => sum + item.planned, 0);
  const totalReserved = showingCount
    ? reservations.reduce((sum, lot) => sum + lot.quantity, 0)
    : items.reduce((sum, item) => sum + item.already_reserved, 0);
  const totalFree = items.reduce((sum, item) => sum + item.free_at_origin, 0);
  const allCounted = showingCount && rows.length > 0 && rows.every((row) => row.difference !== null);
  const totalCounted = allCounted
    ? rows.reduce((sum, row) => sum + Number(row.counted), 0) : null;
  const totalDifference = allCounted ? totalCounted - totalReserved : null;
  const hasMismatch = showingCount && rows.some((row) => row.difference !== null && row.difference !== 0);

  return (
    <section className="space-y-3" aria-label="Detalle y control de preparación">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h5 className="text-sm font-bold text-gray-950">Libros para esta entrega</h5>
          <p className="mt-1 text-xs text-gray-600">
            {items.length} productos · {totalPlanned} unidades planificadas
          </p>
        </div>
        {showingCount && <span className="text-xs font-semibold text-gray-700">
          {status === "prepared" ? "Conteo verificado" : "Conteo pendiente de confirmar"}
        </span>}
      </div>

      <div className="hidden overflow-x-auto rounded-xl border border-gray-200 lg:block">
        <table className="min-w-full divide-y divide-gray-200 text-left text-sm">
          <thead className="bg-gray-100 text-xs text-gray-700">
            <tr>
              <th scope="col" className="px-3 py-3 font-semibold">Libro / grado</th>
              <th scope="col" className="px-2 py-3 font-semibold">Guía / lote</th>
              <th scope="col" className="px-2 py-3 text-right font-semibold">{showingCount ? "Por contar" : "Plan."}</th>
              <th scope="col" className="px-2 py-3 text-right font-semibold">Libres</th>
              <th scope="col" className="px-2 py-3 text-right font-semibold">Reserv.</th>
              <th scope="col" className="px-2 py-3 text-right font-semibold">Conteo</th>
              <th scope="col" className="px-3 py-3 text-right font-semibold">Dif.</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100 bg-white">
            {rows.map((row) => (
              <tr key={row.key} className="align-middle">
                <th scope="row" className="max-w-xs px-3 py-3 font-semibold leading-5 text-gray-950">
                  {row.product}
                  <span className={"mt-1 block text-xs font-normal " +
                    (row.productCode ? "text-gray-600" : "text-amber-700")}>
                    {row.productCode ? "Código: " + row.productCode : "Código pendiente"}
                  </span>
                  {row.shortage > 0 && (
                    <span className="mt-1 block text-xs font-bold text-red-700">Faltan {row.shortage}</span>
                  )}
                </th>
                <td className="px-2 py-3 text-gray-700">{row.guide}</td>
                <td className="px-2 py-3 text-right font-semibold tabular-nums">{row.planned}</td>
                <td className="px-2 py-3 text-right tabular-nums">{row.free ?? "—"}</td>
                <td className="px-2 py-3 text-right tabular-nums">{row.reserved}</td>
                <td className="px-2 py-2 text-right">
                  {status === "reserved" && canManage ? (
                    <CountField row={row} counts={counts} onCountChange={onCountChange} />
                  ) : status === "prepared" ? <span className="tabular-nums">{row.counted}</span> : "—"}
                </td>
                <td className="px-3 py-3 text-right tabular-nums">
                  <Difference value={row.difference} />
                </td>
              </tr>
            ))}
          </tbody>
          <tfoot className="bg-gray-100 font-bold text-gray-950">
            <tr>
              <th scope="row" colSpan={2} className="px-3 py-3 text-left">Totales de la entrega</th>
              <td className="px-2 py-3 text-right tabular-nums">{showingCount ? totalReserved : totalPlanned}</td>
              <td className="px-2 py-3 text-right tabular-nums">{showingCount ? "—" : totalFree}</td>
              <td className="px-2 py-3 text-right tabular-nums">{totalReserved}</td>
              <td className="px-2 py-3 text-right tabular-nums">{totalCounted ?? "—"}</td>
              <td className="px-3 py-3 text-right tabular-nums"><Difference value={totalDifference} /></td>
            </tr>
          </tfoot>
        </table>
      </div>

      <div className="space-y-2 lg:hidden">
        {rows.map((row) => (
          <div key={row.key} className="rounded-xl border border-gray-200 bg-white p-3">
            <p className="text-sm font-semibold leading-5 text-gray-950">{row.product}</p>
            <p className={"mt-1 text-xs " + (row.productCode ? "text-gray-600" : "text-amber-700")}>
              {row.productCode ? "Código: " + row.productCode : "Código pendiente"}
            </p>
            <p className="mt-1 text-xs text-gray-600">Guía / lote: {row.guide}</p>
            <div className="mt-2 grid grid-cols-3 gap-2 rounded-lg bg-gray-50 p-2 text-center">
              <div><p className="text-xs text-gray-600">Plan.</p><strong className="tabular-nums">{row.planned}</strong></div>
              <div><p className="text-xs text-gray-600">Libres</p><strong className="tabular-nums">{row.free ?? "—"}</strong></div>
              <div><p className="text-xs text-gray-600">Reserv.</p><strong className="tabular-nums">{row.reserved}</strong></div>
            </div>
            {status === "reserved" && canManage && (
              <div className="mt-3 flex items-center justify-between">
                <span className="text-xs font-semibold text-gray-700">Conteo físico</span>
                <CountField row={row} counts={counts} onCountChange={onCountChange} />
              </div>
            )}
            {showingCount && row.difference !== null && (
              <p className="mt-2 text-right text-xs font-semibold text-gray-700">
                Diferencia: <Difference value={row.difference} />
              </p>
            )}
            {row.shortage > 0 && <p className="mt-2 text-xs font-bold text-red-700">Faltan {row.shortage}</p>}
          </div>
        ))}
        <div className="rounded-lg bg-gray-100 p-3 text-xs font-semibold text-gray-950">
          Total: {showingCount ? totalReserved : totalPlanned} libros
          {" · "}Reservados: {totalReserved}
          {showingCount && <span>{" · "}Contados: {totalCounted ?? "Pendiente"}</span>}
        </div>
      </div>

      {status === "planned" && !manualSelection && items.some(
        (item) => item.lots.filter((lot) => lot.free > 0).length > 1,
      ) && (
        <details className="rounded-lg border border-gray-200 bg-white p-3">
          <summary className="cursor-pointer text-xs font-bold text-gray-900">
            Ver detalle de guías disponibles
          </summary>
          <div className="mt-2 space-y-2">
            {items.filter((item) => item.lots.filter((lot) => lot.free > 0).length > 1)
              .map((item) => (
                <div key={item.product_id} className="rounded-lg bg-gray-50 p-3">
                  <p className="text-xs font-semibold text-gray-950">{item.product}</p>
                  <p className="mt-1 text-xs text-gray-700">
                    {item.lots.filter((lot) => lot.free > 0).map(
                      (lot) => "Guía " + lot.receipt_number + " (" + lot.free + " libres)",
                    ).join(" · ")}
                  </p>
                </div>
              ))}
          </div>
        </details>
      )}
      {status === "planned" && manualSelection && canManage && (
        <div className="space-y-2 rounded-xl border border-gray-200 bg-white p-3">
          <h6 className="text-xs font-bold text-gray-950">Selección manual por guía</h6>
          {items.map((item) => (
            <LotChoices key={item.product_id} item={item} quantities={lotQuantities}
              onChange={onLotQuantityChange}
              selected={lotSelection.totals[item.product_id] ?? 0} />
          ))}
        </div>
      )}

      {status === "reserved" && hasMismatch && (
        <p role="status" className="flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-xs font-semibold text-red-800">
          <FiAlertTriangle aria-hidden="true" />
          Hay diferencias de conteo. Verifica los libros antes de confirmar la preparación.
        </p>
      )}
      {status === "reserved" && !allCounted && (
        <p className="text-xs text-gray-600">Registra el conteo físico de cada lote para confirmar.</p>
      )}
      {status === "reserved" && allCounted && !hasMismatch && (
        <p role="status" className="flex items-center gap-2 text-xs font-semibold text-green-700">
          <FiCheckCircle aria-hidden="true" /> Conteo conforme, sin diferencias.
        </p>
      )}
    </section>
  );
}
