import { useEffect, useState } from "react";
import { FiArrowRight, FiTruck } from "react-icons/fi";
import {
  listarUbicacionesAlmacen,
  trasladarVariosLotesFeriaATienda,
} from "../../api/warehouseApi";

const quantityInput = "h-10 w-24 rounded-lg border border-gray-300 bg-white px-3 text-right text-sm font-semibold tabular-nums text-gray-950 focus:border-red-700 focus:outline-none focus:ring-2 focus:ring-red-100";

function describeError(error) {
  const data = error?.response?.data;
  if (typeof data?.detail === "string") return data.detail;
  if (Array.isArray(data?.detail)) return data.detail.join(" ");
  if (data && typeof data === "object") {
    const first = Object.values(data).find((value) => value);
    if (Array.isArray(first)) return first.join(" ");
    if (typeof first === "string") return first;
  }
  return "No pudimos registrar el traslado. Revisa las existencias y vuelve a intentarlo.";
}

export default function FairToStorePanel({
  dispatch, operationId, canManage, onSaved, initialExpanded = false,
}) {
  const [expanded, setExpanded] = useState(initialExpanded);
  const [stores, setStores] = useState([]);
  const [loading, setLoading] = useState(initialExpanded && canManage);
  const [destinationId, setDestinationId] = useState("");
  const [quantities, setQuantities] = useState({});
  const [receiver, setReceiver] = useState("");
  const [confirmed, setConfirmed] = useState(false);
  const [idempotencyKey, setIdempotencyKey] = useState(() => crypto.randomUUID());
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const available = dispatch.lines.filter((line) => (line.remaining_at_destination ?? 0) > 0);
  const selected = available.flatMap((line) => {
    const raw = String(quantities[line.id] ?? "").trim();
    const number = Number(raw);
    return raw && Number.isSafeInteger(number) && number > 0
      ? [{ line_id: line.id, quantity: number }] : [];
  });
  const invalid = available.some((line) => {
    const raw = String(quantities[line.id] ?? "").trim();
    if (raw === "") return false;
    const number = Number(raw);
    return !Number.isSafeInteger(number) || number < 0
      || number > line.remaining_at_destination;
  });
  const totalSelected = selected.reduce((sum, line) => sum + line.quantity, 0);
  const validReceiver = receiver.trim().split(/\s+/).length >= 2;
  const canSubmit = canManage && !busy && !loading && !!destinationId
    && !invalid && selected.length > 0 && validReceiver && confirmed;

  useEffect(() => {
    if (!expanded || !canManage) return undefined;
    let ignore = false;
    listarUbicacionesAlmacen()
      .then((data) => {
        if (ignore) return;
        const all = Array.isArray(data) ? data : data?.results ?? [];
        setStores(all.filter((item) => item.kind === "store" && item.is_active));
      })
      .catch(() => {
        if (!ignore) setError("No se pudieron consultar los puntos de venta activos.");
      })
      .finally(() => { if (!ignore) setLoading(false); });
    return () => { ignore = true; };
  }, [expanded, canManage]);

  async function submit(event) {
    event.preventDefault();
    if (!canSubmit) return;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const result = await trasladarVariosLotesFeriaATienda(operationId, {
        idempotency_key: idempotencyKey,
        destination_id: Number(destinationId),
        lines: selected,
        receiver_name: receiver.trim(),
        confirmed: true,
      });
      setNotice(
        `Registrados ${totalSelected} libros de ${selected.length} lotes en Tienda. ` +
        "El movimiento se contabilizó una vez y no representa ventas.",
      );
      setIdempotencyKey(crypto.randomUUID());
      setQuantities({});
      setConfirmed(false);
      onSaved?.(result);
    } catch (err) {
      setError(describeError(err));
    } finally {
      setBusy(false);
    }
  }

  const transfers = dispatch.fair_store_transfers ?? [];
  const totalTransferred = transfers.reduce((sum, item) => sum + item.quantity, 0);
  const batches = dispatch.fair_store_batches ?? [];
  const groupedIds = new Set(batches.flatMap((batch) => batch.lines.map((item) => item.id)));
  const ungrouped = transfers.filter((item) => !groupedIds.has(item.id));

  return (
    <section className="rounded-xl border border-gray-200 bg-white p-3"
      aria-label="Traslado directo de feria a punto de venta">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h5 className="flex items-center gap-2 text-sm font-bold text-gray-950">
            <FiArrowRight aria-hidden="true" /> De feria a punto de venta
          </h5>
          <p className="mt-1 text-xs leading-5 text-gray-600">
            {totalTransferred
              ? `${totalTransferred} libro(s) trasladados directamente a Tienda.`
              : "Selecciona los libros que recibiría Tienda directamente desde la feria."}
            {" "}Esto no representa una venta ni un retorno al Principal.
          </p>
        </div>
        {canManage && available.length > 0 && (
          <button type="button"
            onClick={() => {
              if (!expanded) setLoading(true);
              setExpanded((value) => !value);
            }}
            className="min-h-10 rounded-lg border border-gray-300 px-3 text-xs font-bold text-gray-950 hover:border-red-600">
            {expanded ? "Cerrar" : "Registrar traslado a Tienda"}
          </button>
        )}
      </div>

      {transfers.length > 0 && (
        <details className="mt-3 rounded-lg border border-gray-200 bg-gray-50 p-3">
          <summary className="cursor-pointer text-xs font-bold text-gray-950">
            Ver historial de traslados ({batches.length + ungrouped.length} operaciones)
          </summary>
          <div className="mt-3 space-y-2">
            {batches.map((batch) => (
              <div key={batch.id} className="rounded-lg border border-gray-200 bg-white p-3 text-xs text-gray-800">
                <p className="font-bold text-gray-950">
                  {batch.reference} · {batch.total} libros · {batch.lines.length} lotes
                </p>
                <p className="mt-1">Destino: {batch.destination} · Recibió: {batch.receiver_name}</p>
                <ul className="mt-2 space-y-1 border-t border-gray-100 pt-2">
                  {batch.lines.map((item) => {
                    const line = dispatch.lines.find((row) => row.id === item.line_id);
                    return (
                      <li key={item.id}>
                        {line?.product ?? "Producto"} · {item.quantity} unidad(es)
                        <span className="ml-2 text-gray-500">{item.reference}</span>
                      </li>
                    );
                  })}
                </ul>
              </div>
            ))}
            {ungrouped.map((item) => {
              const line = dispatch.lines.find((row) => row.id === item.line_id);
              return (
                <div key={item.id} className="rounded-lg bg-white p-3 text-xs text-gray-800">
                  <strong>{item.reference}</strong> · {line?.product ?? "Producto"} · {item.quantity} unidad(es)
                  <p className="mt-1">Destino: {item.destination} · Recibió: {item.receiver_name}</p>
                </div>
              );
            })}
          </div>
        </details>
      )}
      {expanded && canManage && (
        <form onSubmit={submit} className="mt-3 space-y-4 border-t border-gray-200 pt-4">
          <p className="text-xs leading-5 text-gray-700">
            Registra los libros que realmente llegaron y se contaron en Tienda. Puedes indicar
            varios productos en una sola operación. Si primero regresaron al Principal,
            registra el retorno y luego solicita un nuevo traslado desde el Principal.
          </p>
          <label className="block text-xs font-semibold text-gray-900">
            Tienda que recibe
            <select value={destinationId}
              onChange={(event) => setDestinationId(event.target.value)}
              className="mt-1 min-h-11 w-full rounded-lg border border-gray-300 bg-white px-3 text-sm">
              <option value="">Selecciona el punto de venta</option>
              {stores.map((store) => <option key={store.id} value={store.id}>{store.name}</option>)}
            </select>
          </label>
          {loading && <p className="text-xs text-gray-600">Consultando tiendas…</p>}
          {!loading && stores.length === 0 && (
            <p className="text-xs text-amber-800">No hay puntos de venta activos. Regístralos en Ubicaciones.</p>
          )}

          <div className="overflow-x-auto rounded-xl border border-gray-200">
            <table className="w-full min-w-lg text-left text-sm">
              <thead className="bg-gray-100 text-xs text-gray-700">
                <tr>
                  <th scope="col" className="px-3 py-3 font-semibold">Producto y guía de origen</th>
                  <th scope="col" className="px-3 py-3 text-right font-semibold">En feria</th>
                  <th scope="col" className="px-3 py-3 text-right font-semibold">A Tienda</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {available.map((line) => (
                  <tr key={line.id}>
                    <th scope="row" className="px-3 py-3 font-medium leading-5 text-gray-950">
                      {line.product}
                      <span className="mt-1 block text-xs font-normal text-gray-600">
                        {line.product_code ? `Código: ${line.product_code} · ` : ""}
                        Guía {line.receipt_number}
                      </span>
                    </th>
                    <td className="px-3 py-3 text-right tabular-nums">
                      {line.remaining_at_destination}
                    </td>
                    <td className="px-3 py-2 text-right">
                      <input
                        type="number" min="0" max={line.remaining_at_destination} step="1"
                        inputMode="numeric" className={quantityInput}
                        aria-label={`Cantidad a Tienda de ${line.product}, guía ${line.receipt_number}`}
                        value={quantities[line.id] ?? ""}
                        onChange={(event) => setQuantities((previous) => ({
                          ...previous, [line.id]: event.target.value,
                        }))}
                        placeholder="0"
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot className="bg-gray-100 font-bold text-gray-950">
                <tr>
                  <th scope="row" className="px-3 py-3">
                    Total a trasladar ({selected.length} lotes)
                  </th>
                  <td className="px-3 py-3 text-right tabular-nums">
                    {available.reduce((sum, line) => sum + line.remaining_at_destination, 0)}
                  </td>
                  <td className="px-3 py-3 text-right tabular-nums">{totalSelected}</td>
                </tr>
              </tfoot>
            </table>
          </div>
          {invalid && (
            <p role="alert" className="text-xs font-semibold text-red-700">
              Revisa las cantidades: deben ser enteras y no superar los saldos en Feria.
            </p>
          )}

          <label className="block text-xs font-semibold text-gray-900">
            Nombres y apellidos de quien recibió en Tienda
            <input value={receiver} maxLength={180}
              onChange={(event) => setReceiver(event.target.value)}
              className="mt-1 min-h-11 w-full rounded-lg border border-gray-300 px-3 text-sm text-gray-950" />
          </label>
          <label className="flex items-start gap-2 text-xs text-gray-800">
            <input type="checkbox" checked={confirmed} className="mt-0.5"
              onChange={(event) => setConfirmed(event.target.checked)} />
            Confirmo que todos los libros indicados llegaron a Tienda y fueron contados.
          </label>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-sm font-semibold text-gray-900">
              {selected.length} lotes · {totalSelected} libros
            </span>
            <button type="submit" disabled={!canSubmit}
              className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-red-700 px-4 text-sm font-bold text-white hover:bg-red-800 disabled:cursor-not-allowed disabled:opacity-50">
              <FiTruck aria-hidden="true" /> Confirmar recepción en Tienda
            </button>
          </div>
          <p className="text-xs text-gray-600">
            El sistema valida todos los lotes juntos: si alguno no tiene saldo suficiente,
            no se registra ningún movimiento.
          </p>
        </form>
      )}
      {notice && <p role="status" className="mt-3 text-xs font-semibold text-gray-800">{notice}</p>}
      {error && <p role="alert" className="mt-3 text-xs font-semibold text-red-700">{error}</p>}
    </section>
  );
}
