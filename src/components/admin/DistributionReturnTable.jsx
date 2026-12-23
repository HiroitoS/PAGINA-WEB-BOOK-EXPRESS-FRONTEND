const numberField =
  "h-10 w-24 rounded-lg border border-gray-300 bg-white px-2 text-right text-sm font-semibold tabular-nums text-gray-950 focus:border-red-700 focus:outline-none focus:ring-2 focus:ring-red-100";

function QuantityInput({ row, value, onChange }) {
  return (
    <input
      type="number"
      inputMode="numeric"
      min="0"
      max={row.available}
      step="1"
      className={numberField}
      aria-label={`Cantidad a retornar de ${row.product}, guía ${row.receiptNumber}`}
      value={value}
      onChange={(event) => onChange(row.id, event.target.value)}
      placeholder="0"
    />
  );
}

export default function DistributionReturnTable({ lines, returned, quantities, onChange }) {
  const rows = lines.map((line) => ({
    id: line.id,
    product: line.product,
    productCode: line.product_code || "",
    receiptNumber: line.receipt_number || "Sin referencia",
    available: Math.max(
      0,
      line.quantity - (returned.get(line.id) ?? 0) - (line.transferred_to_store ?? 0),
    ),
  })).filter((row) => row.available > 0);

  const toReturn = (row) => {
    const raw = String(quantities[row.id] ?? "").trim();
    if (!raw) return 0;
    const value = Number(raw);
    return Number.isSafeInteger(value) && value >= 0 && value <= row.available
      ? value : 0;
  };

  const totalAvailable = rows.reduce((sum, row) => sum + row.available, 0);
  const totalSelected = rows.reduce((sum, row) => sum + toReturn(row), 0);
  const selectedLots = rows.filter((row) => toReturn(row) > 0).length;

  if (!rows.length) {
    return (
      <p className="rounded-lg border border-gray-200 bg-white p-3 text-sm text-gray-700">
        Esta entrega no tiene libros pendientes de retorno.
      </p>
    );
  }

  return (
    <section className="space-y-2" aria-label="Libros que retornan al almacén principal">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h6 className="text-sm font-bold text-gray-950">Libros recibidos en el retorno</h6>
        <p className="text-xs font-semibold text-gray-700">
          {selectedLots} lotes · {totalSelected} libros seleccionados
        </p>
      </div>
      <p className="text-xs leading-5 text-gray-600">
        Escribe solo las cantidades que realmente regresaron y fueron contadas.
        Los campos vacíos no generan devoluciones.
      </p>
      <div className="hidden overflow-x-auto rounded-xl border border-gray-200 md:block">
        <table className="w-full text-left text-sm">
          <thead className="bg-gray-100 text-xs text-gray-700">
            <tr>
              <th scope="col" className="px-3 py-3 font-semibold">Producto / guía de ingreso</th>
              <th scope="col" className="px-3 py-3 text-right font-semibold">Pendiente en destino</th>
              <th scope="col" className="px-3 py-3 text-right font-semibold">Recibido de retorno</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100 bg-white">
            {rows.map((row) => (
              <tr key={row.id} className="align-middle">
                <th scope="row" className="px-3 py-3 font-medium leading-5 text-gray-950">
                  {row.product}
                  <span className="mt-1 block text-xs font-normal text-gray-600">
                    {row.productCode ? `Código: ${row.productCode} · ` : ""}
                    Guía: {row.receiptNumber}
                  </span>
                </th>
                <td className="px-3 py-3 text-right font-semibold tabular-nums">{row.available}</td>
                <td className="px-3 py-2 text-right">
                  <QuantityInput row={row} value={quantities[row.id] ?? ""} onChange={onChange} />
                </td>
              </tr>
            ))}
          </tbody>
          <tfoot className="bg-gray-100 text-sm font-bold text-gray-950">
            <tr>
              <th scope="row" className="px-3 py-3 text-left">
                Total del retorno ({selectedLots} lotes)
              </th>
              <td className="px-3 py-3 text-right tabular-nums">{totalAvailable}</td>
              <td className="px-3 py-3 text-right tabular-nums">{totalSelected}</td>
            </tr>
          </tfoot>
        </table>
      </div>
      <div className="space-y-2 md:hidden">
        {rows.map((row) => (
          <div key={row.id} className="rounded-xl border border-gray-200 bg-white p-3">
            <p className="text-sm font-semibold leading-5 text-gray-950">{row.product}</p>
            <p className="mt-1 text-xs text-gray-600">{row.productCode ? `Código: ${row.productCode} · ` : ""}Guía: {row.receiptNumber}</p>
            <div className="mt-2 flex items-center justify-between gap-3">
              <div>
                <p className="text-xs text-gray-600">Pendiente en destino</p>
                <p className="text-sm font-bold tabular-nums text-gray-950">{row.available}</p>
              </div>
              <label className="text-right text-xs font-semibold text-gray-900">
                Recibido
                <span className="mt-1 block">
                  <QuantityInput row={row} value={quantities[row.id] ?? ""} onChange={onChange} />
                </span>
              </label>
            </div>
          </div>
        ))}
        <div className="rounded-lg bg-gray-100 px-3 py-2 text-xs font-semibold text-gray-950">
          {totalSelected} libros para retornar de {totalAvailable} disponibles
        </div>
      </div>
    </section>
  );
}
