import { useEffect, useState } from "react";
import { FiArrowRight, FiTruck } from "react-icons/fi";
import {
  listarUbicacionesAlmacen,
  trasladarFeriaATienda,
} from "../../api/warehouseApi";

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

export default function FairToStorePanel({ dispatch, operationId, canManage, onSaved, initialExpanded = false }) {
  const [expanded, setExpanded] = useState(initialExpanded);
  const [stores, setStores] = useState([]);
  const [loading, setLoading] = useState(initialExpanded && canManage);
  const [destinationId, setDestinationId] = useState("");
  const [lineId, setLineId] = useState("");
  const [quantity, setQuantity] = useState("");
  const [receiver, setReceiver] = useState("");
  const [confirmed, setConfirmed] = useState(false);
  const [idempotencyKey, setIdempotencyKey] = useState(() => crypto.randomUUID());
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const available = dispatch.lines.filter((line) => (line.remaining_at_destination ?? 0) > 0);
  const chosen = available.find((line) => String(line.id) === lineId);
  const max = chosen?.remaining_at_destination ?? 0;
  const units = Number(quantity);
  const validUnits = quantity.trim() !== "" && Number.isSafeInteger(units)
    && units >= 1 && units <= max;
  const validReceiver = receiver.trim().split(/\s+/).length >= 2;
  const canSubmit = canManage && !busy && !!destinationId && !!chosen
    && validUnits && validReceiver && confirmed;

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
      const result = await trasladarFeriaATienda(operationId, {
        idempotency_key: idempotencyKey,
        line_id: Number(lineId),
        destination_id: Number(destinationId),
        quantity: units,
        receiver_name: receiver.trim(),
        confirmed: true,
      });
      setNotice(`Registradas ${units} unidad(es) recibidas en Tienda; no se contaron como ventas.`);
      setIdempotencyKey(crypto.randomUUID());
      setQuantity("");
      setLineId("");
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
              : "Si Tienda recibe libros de esta feria, registra aquí el traslado directo."}
            {" "}No es una devolución al Principal ni una venta.
          </p>
        </div>
        {canManage && available.length > 0 && (
          <button type="button" onClick={() => {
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
            Ver movimientos a Tienda ({transfers.length})
          </summary>
          <div className="mt-3 space-y-2">
            {transfers.map((item) => {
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
        <form onSubmit={submit} className="mt-3 space-y-3 border-t border-gray-200 pt-4">
          <p className="text-xs leading-5 text-amber-900">
            Registra únicamente los libros que ya llegaron y fueron contados en Tienda.
            Este movimiento actualiza ambas ubicaciones inmediatamente y conserva el lote de origen.
            La guía interna es para control de Almacén; cualquier documento de transporte
            exigible se gestiona por separado.
          </p>
          <label htmlFor="feria-tienda-destino" className="block text-xs font-semibold text-gray-900">
            Tienda que recibe
          </label>
          <select id="feria-tienda-destino" value={destinationId}
            onChange={(event) => setDestinationId(event.target.value)}
            className="min-h-11 w-full rounded-lg border border-gray-300 bg-white px-3 text-sm">
            <option value="">Selecciona el punto de venta</option>
            {stores.map((store) => <option key={store.id} value={store.id}>{store.name}</option>)}
          </select>
          {loading && <p className="text-xs text-gray-600">Consultando tiendas…</p>}
          {!loading && stores.length === 0 && (
            <p className="text-xs text-amber-800">No hay puntos de venta activos. Regístralos en Ubicaciones.</p>
          )}
          <label htmlFor="feria-tienda-lote" className="block text-xs font-semibold text-gray-900">
            Producto y lote
          </label>
          <select id="feria-tienda-lote" value={lineId}
            onChange={(event) => { setLineId(event.target.value); setQuantity(""); }}
            className="min-h-11 w-full rounded-lg border border-gray-300 bg-white px-3 text-sm">
            <option value="">Selecciona el libro</option>
            {available.map((line) => (
              <option key={line.id} value={line.id}>
                {line.product} · Guía {line.receipt_number} · Saldo {line.remaining_at_destination}
              </option>
            ))}
          </select>
          <label htmlFor="feria-tienda-cantidad" className="block text-xs font-semibold text-gray-900">
            Cantidad recibida por Tienda {chosen ? `(máximo de esta entrega: ${max})` : ""}
          </label>
          <input id="feria-tienda-cantidad" type="number" min="1"
            max={max || undefined} step="1" value={quantity}
            onChange={(event) => setQuantity(event.target.value)}
            className="min-h-11 w-full rounded-lg border border-gray-300 px-3 text-sm" />
          <label htmlFor="feria-tienda-responsable" className="block text-xs font-semibold text-gray-900">
            Nombres y apellidos de quien recibió en Tienda
          </label>
          <input id="feria-tienda-responsable" value={receiver} maxLength={180}
            onChange={(event) => setReceiver(event.target.value)}
            className="min-h-11 w-full rounded-lg border border-gray-300 px-3 text-sm" />
          <label className="flex items-start gap-2 text-xs text-gray-800">
            <input type="checkbox" checked={confirmed} className="mt-0.5"
              onChange={(event) => setConfirmed(event.target.checked)} />
            Confirmo que los libros llegaron a Tienda y fueron contados físicamente.
          </label>
          <button type="submit" disabled={!canSubmit}
            className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-red-700 px-4 text-sm font-bold text-white hover:bg-red-800 disabled:cursor-not-allowed disabled:opacity-50">
            <FiTruck aria-hidden="true" /> Confirmar traslado recibido en Tienda
          </button>
        </form>
      )}
      {notice && <p role="status" className="mt-3 text-xs font-semibold text-gray-800">{notice}</p>}
      {error && <p role="alert" className="mt-3 text-xs font-semibold text-red-700">{error}</p>}
    </section>
  );
}
