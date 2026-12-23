import { useEffect, useState } from "react";
import { Link } from "react-router";
import { FiAlertTriangle, FiArrowRight, FiCheckCircle, FiClipboard, FiFileText, FiPrinter, FiRotateCcw, FiTruck } from "react-icons/fi";
import {
  consultarDocumentoInterno, crearDocumentoInterno,
  confirmarSalidaInterna, confirmarLlegadaInterna,
  registrarDiferenciaLlegada, resolverDiferenciaLlegada,
} from "../../api/warehouseApi";
import ArrivalIncidentPanel, { ArrivalIncidentHistory } from "./ArrivalIncidentPanel";
import printInternalDispatch from "./printInternalDispatch";
import PreparedFairDestinationCorrection from "./PreparedFairDestinationCorrection";
import FairReturnPanel from "./FairReturnPanel";
import FairToStorePanel from "./FairToStorePanel";
import DistributionCloseIncidentsPanel from "./DistributionCloseIncidentsPanel";

const buttonPrimary = "inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-red-700 px-4 text-sm font-bold text-white transition hover:bg-red-800 disabled:cursor-not-allowed disabled:opacity-50";
const fieldClass = "mt-1 min-h-11 w-full rounded-xl border border-gray-300 bg-white px-3 text-sm text-gray-950 focus:border-red-700 focus:outline-none focus:ring-2 focus:ring-red-100";
const blankCount = {};
const grePattern = /^EG[A-Z0-9]{2}-[0-9]{1,8}$/;
const recipientPattern = /^[A-Za-zÁÉÍÓÚÜÑáéíóúüñ]+(?:[ '-][A-Za-zÁÉÍÓÚÜÑáéíóúüñ]+)+$/;

function validRecipient(value) {
  const cleaned = value.trim().replace(/\s+/g, " ");
  return cleaned.length >= 6 && recipientPattern.test(cleaned);
}

function readError(err) {
  if (!err?.response) return "No se pudo conectar. Comprueba el servidor.";
  const fields = err.response.data || {};
  const message = fields.detail ?? Object.values(fields)[0];
  return Array.isArray(message) ? message[0] : typeof message === "string"
    ? message : "No se pudo completar la operación. Revisa la información.";
}

const stages = [
  { id: "prepared", title: "Preparada", icon: FiClipboard },
  { id: "documented", title: "Guía interna", icon: FiFileText },
  { id: "in_transit", title: "En tránsito", icon: FiTruck },
  { id: "received", title: "Recibida", icon: FiCheckCircle },
];

function Progress({ state }) {
  const stageIndex = state === "received" ? 3 : state === "in_transit" ? 2
    : state === "documented" ? 1 : 0;
  return (
    <ol className="grid grid-cols-4 gap-1 rounded-xl bg-gray-100 p-1">
      {stages.map(({ id, title, icon: Icon }, index) => (
        <li key={id} aria-current={index === stageIndex ? "step" : undefined}
          className={
            "flex min-w-0 flex-col items-center gap-1 rounded-lg px-1 py-2 text-center text-xs sm:flex-row sm:justify-center sm:gap-2 " +
            (index <= stageIndex
              ? "bg-white font-bold text-gray-950 shadow-sm"
              : "text-gray-500")
          }>
          <Icon aria-hidden="true" className={index < stageIndex ? "text-gray-900" : ""} />
          <span className="leading-4">{title}</span>
        </li>
      ))}
    </ol>
  );
}

export default function DistributionDispatchPanel({
  operation, canManage, canMoveStock, canResolveIncidents, onChanged,
}) {
  const [dispatch, setDispatch] = useState(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [revision, setRevision] = useState(0);
  const [documentKey, setDocumentKey] = useState(() => crypto.randomUUID());
  const [basis, setBasis] = useState("");
  const [guideRef, setGuideRef] = useState("");
  const [exemption, setExemption] = useState("");
  const [dispatchChecked, setDispatchChecked] = useState(false);
  const [arrivalChecked, setArrivalChecked] = useState(false);
  const [receiverName, setReceiverName] = useState("");
  const [counts, setCounts] = useState(blankCount);
  const [receivedView, setReceivedView] = useState(null);

  useEffect(() => {
    let ignore = false;
    consultarDocumentoInterno(operation.id)
      .then((data) => { if (!ignore) setDispatch(data); })
      .catch((err) => { if (!ignore) setError(readError(err)); })
      .finally(() => { if (!ignore) setLoading(false); });
    return () => { ignore = true; };
  }, [operation.id, revision]);

  async function run(action, extra = {}) {
    if (busy) return;
    setError("");
    setNotice("");
    setBusy(true);
    try {
      let next;
      if (action === "document") {
        next = await crearDocumentoInterno(operation.id, documentKey);
        setDocumentKey(crypto.randomUUID());
        setNotice("Guía interna generada. Todavía no se ha movido mercadería.");
      } else if (action === "dispatch" || action === "internal") {
        next = await confirmarSalidaInterna(operation.id, {
          evidence_kind: action === "internal" ? "internal_control" : basis,
          external_guide_reference: action === "internal" ? "" : guideRef.trim().toUpperCase(),
          exception_justification: action === "internal" ? "" : exemption.trim(),
          physical_dispatch_confirmed: dispatchChecked,
        });
        setNotice("Salida registrada en el control interno. Los libros están en tránsito.");
      } else if (action === "report_incident") {
        next = await registrarDiferenciaLlegada(operation.id, {
          receiver_name: receiverName.trim(),
          observations: extra.observations,
          counts: dispatch.lines.map((line) => ({
            line_id: line.id, counted: Number(counts[line.id]),
          })),
        });
        setNotice("Incidencia registrada. La entrega continúa en tránsito; no se ingresaron libros al destino.");
      } else if (action === "resolve_incident") {
        next = await resolverDiferenciaLlegada(operation.id, {
          incident_id: extra.incidentId,
          resolution_note: extra.resolutionNote,
          counts: dispatch.lines.map((line) => ({
            line_id: line.id, counted: Number(counts[line.id]),
          })),
        });
        setNotice("Recuento conforme registrado por Jefatura. Ya puedes confirmar la recepción física.");
      } else {
        next = await confirmarLlegadaInterna(operation.id, {
          receiver_name: receiverName.trim(),
          arrival_confirmed: arrivalChecked,
          counts: dispatch.lines.map((line) => ({
            line_id: line.id, counted: Number(counts[line.id]),
          })),
        });
        setNotice("Llegada confirmada. Los libros se contabilizaron una sola vez en destino.");
      }
      setDispatch(next);
      setRevision((v) => v + 1);
      onChanged?.(next.operation_status);
    } catch (err) {
      setError(readError(err));
    } finally {
      setBusy(false);
    }
  }

  const state = dispatch?.exists ? dispatch.status : "prepared";
  const receivedAction = receivedView?.operationId === operation.id
    ? receivedView.action : null;
  function showReceivedAction(action) {
    setReceivedView((current) => ({
      operationId: operation.id,
      action: current?.operationId === operation.id && current.action === action
        ? null : action,
    }));
  }
  const needsSpecificFair = operation.mode === "fair"
    && operation.destination_kind === "fair"
    && operation.destination_fair_event_id === null;
  const receiverValid = validRecipient(receiverName);
  const greValid = grePattern.test(guideRef.trim().toUpperCase())
    && Number(guideRef.trim().split("-")[1]) > 0;
  const exceptionValid = canResolveIncidents && exemption.trim().length >= 60
    && exemption.trim().split(/\s+/).length >= 9;
  const receptionValid = dispatch?.lines?.length > 0 && dispatch.lines.every(
    (line) => counts[line.id] !== undefined && String(counts[line.id]).trim() !== ""
      && Number.isSafeInteger(Number(counts[line.id])) && Number(counts[line.id]) >= 0,
  );

  return (
    <section className="space-y-3 rounded-xl border border-gray-200 bg-white p-3 shadow-sm sm:p-4"
      aria-label="Documento interno, salida y recepción">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <p className="text-xs font-bold uppercase tracking-wide text-red-700">
            Despacho de mercadería
          </p>
          <h4 className="mt-1 text-base font-black text-gray-950">Salida y recepción</h4>
          <p className="mt-1 text-xs leading-5 text-gray-600">
            La salida y la recepción se confirman en momentos distintos.
            Preparar o imprimir un documento no mueve libros.
          </p>
        </div>
        {dispatch?.exists && (
          <span className="rounded-lg border border-gray-300 px-3 py-2 text-xs font-bold text-gray-900">
            {dispatch.document_number}
          </span>
        )}
      </div>
      <Progress state={state} />
      {error && <p role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800">{error}</p>}
      {notice && <p role="status" className="rounded-lg border border-gray-200 bg-gray-50 p-3 text-sm font-semibold text-gray-900">{notice}</p>}
      {loading && <p role="status" className="text-sm text-gray-600">Consultando documento interno…</p>}

      {!loading && dispatch && !dispatch.exists && needsSpecificFair && (
        <PreparedFairDestinationCorrection
          operation={operation}
          canCorrect={canManage && canResolveIncidents}
          onCorrected={() => {
            setNotice("Feria específica asignada con historial. Ya puedes crear la orden interna.");
            onChanged?.("prepared");
          }}
        />
      )}

      {!loading && dispatch && !dispatch.exists && !needsSpecificFair && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-gray-200 bg-gray-50 p-3">
          <p className="max-w-xl text-sm leading-6 text-gray-700">
            La preparación está verificada. Genera la guía interna de movimiento con los productos, sus lotes y el destino,
            sin mover aún las existencias.
          </p>
          {canManage && (
            <button type="button" className={buttonPrimary} disabled={busy || !dispatch.can_create}
              onClick={() => run("document")}>
              <FiFileText aria-hidden="true" /> Generar guía interna
            </button>
          )}
        </div>
      )}

      {!loading && dispatch?.exists && (
        <>
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-gray-200 bg-gray-50 p-3">
            <div>
              <p className="text-sm font-bold text-gray-950">
                {dispatch.total} libros · {dispatch.lines.length} lotes
              </p>
              <p className="mt-1 text-xs text-gray-600">
                {dispatch.source} → {dispatch.destination}
              </p>
            </div>
            <button type="button" onClick={() => {
              if (!printInternalDispatch(dispatch)) {
                setError("El navegador bloqueó la ventana de impresión. Permite ventanas emergentes para imprimir.");
              }
            }} className="inline-flex min-h-10 items-center gap-2 rounded-lg border border-gray-300 bg-white px-3 text-xs font-bold text-gray-950 hover:border-red-600">
              <FiPrinter aria-hidden="true" /> Ver / imprimir guía interna
            </button>
          </div>

          {dispatch.status === "received" && dispatch.reconciliation && (
            <section aria-label="Resumen de movimientos de la entrega"
              className="space-y-3 rounded-xl border border-gray-200 bg-white p-4">
              <div>
                <h5 className="text-sm font-black text-gray-950">Control de entrega y retornos</h5>
                <p className="mt-1 text-xs leading-5 text-gray-600">
                  Resumen logístico para {dispatch.mode === "fair" ? "feria"
                    : dispatch.mode === "consignment" ? "consignación" : "punto de venta"}.
                  Todavía no representa una liquidación comercial.
                </p>
              </div>
              <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
                {[
                  ["Entregados", dispatch.reconciliation.delivered],
                  ["Retornados al origen", dispatch.reconciliation.returned],
                  ...(dispatch.mode === "fair" ? [[
                    "Trasladados a Tienda", dispatch.reconciliation.transferred_to_store ?? 0,
                  ]] : []),
                  ["Sin retorno ni traslado registrado", dispatch.reconciliation.not_returned],
                ].map(([title, amount]) => (
                  <div key={title} className="rounded-lg border border-gray-200 bg-gray-50 p-3">
                    <p className="text-xs text-gray-600">{title}</p>
                    <p className="mt-1 text-lg font-black tabular-nums text-gray-950">{amount}</p>
                  </div>
                ))}
              </div>
              <p className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs leading-5 text-amber-950">
                El saldo sin movimiento posterior no significa que los libros sigan físicamente
                en destino ni que se hayan vendido. Almacén registra entregas, traslados
                y retornos; Ventas y Administración concilian por separado las ventas y diferencias.
                La recepción no cierra automáticamente la rendición comercial.
              </p>
            </section>
          )}

          {dispatch.status === "documented" && canManage && canMoveStock && (
            <section className="space-y-3 rounded-xl border border-gray-200 bg-gray-50 p-4">
              <h5 className="text-sm font-bold text-gray-950">Registrar salida del almacén</h5>
              <p className="text-xs leading-5 text-gray-700">
                La guía interna identifica los libros, el colegio y el destino.
                Al confirmar se descuenta del origen y pasa a «En tránsito»;
                el destino lo incorpora cuando confirma la recepción.
              </p>
              <label className="flex items-start gap-2 text-xs text-gray-900">
                <input type="checkbox" checked={dispatchChecked} className="mt-0.5"
                  onChange={(event) => setDispatchChecked(event.target.checked)} />
                He revisado la guía interna y confirmo este movimiento de mercadería.
              </label>
              <p className="text-xs text-amber-900">
                Control de Almacén. No emite ni sustituye una guía de remisión tributaria;
                cualquier documento de transporte exigible se gestiona fuera de este módulo.
              </p>
              <button type="button" disabled={busy || !dispatchChecked} className={buttonPrimary}
                onClick={() => run("internal")}>
                <FiTruck aria-hidden="true" /> Confirmar salida interna
              </button>
            </section>
          )}
          {dispatch.status === "documented" && canResolveIncidents && (
            <details className="rounded-xl border border-amber-200 bg-amber-50 p-4">
              <summary className="cursor-pointer text-sm font-bold text-amber-950">
                Registro complementario de documentos de transporte · Jefatura
              </summary>
              <div className="mt-3 space-y-3">
              <p className="text-xs leading-5 text-amber-900">
                El documento BE-SI ya se generó automáticamente: puedes imprimirlo
                y utilizarlo para verificar los lotes y responsables de esta entrega.
                Para confirmar la salida, identifica el sustento legal real del transporte.
                Si corresponde una GRE, registra su número verdadero emitido fuera del ERP.
                No es la guía de compra de Santillana, Bruño u otra editorial.
              </p>
              <p className="rounded-lg border border-amber-300 bg-white p-3 text-xs leading-5 text-amber-950">
                <strong>¿No tienes una GRE del traslado?</strong> No inventes una serie
                para habilitar el botón ni uses el número BE-SI como si fuera SUNAT.
                Consulta el caso concreto con el contador. Solo Jefatura puede
                registrar una excepción legal previamente verificada, con su sustento.
                La guía interna no acredita por sí sola una exoneración.
              </p>
              <fieldset className="space-y-2 rounded-xl border border-amber-200 bg-white p-3">
                <legend className="text-xs font-bold text-amber-950">Sustento comprobado por el responsable</legend>
                <label className="flex items-start gap-2 text-xs text-gray-900">
                  <input type="radio" name={`basis-${operation.id}`} className="mt-0.5"
                    checked={basis === "external_guide"} onChange={() => setBasis("external_guide")} />
                  Tengo una GRE real del traslado y registraré su número
                </label>
                {canResolveIncidents && (
                  <label className="flex items-start gap-2 text-xs text-gray-900">
                    <input type="radio" name={`basis-${operation.id}`} className="mt-0.5"
                      checked={basis === "exception"} onChange={() => setBasis("exception")} />
                    Existe una excepción legal verificada y autorizada por Jefatura
                  </label>
                )}
              </fieldset>
              {basis === "external_guide" && (
                <label className="block text-xs font-bold text-gray-900">
                  Número de la GRE real del traslado (no guía del proveedor)
                  <input className={fieldClass} maxLength={120} value={guideRef}
                    onChange={(event) => setGuideRef(event.target.value.toUpperCase())}
                    placeholder="Serie y número de la GRE emitida" />
                  <span className="mt-1 block text-xs font-normal leading-5 text-gray-700">
                    Copia el número exacto del documento emitido, por ejemplo EG01-00000001.
                    El formato se valida, pero el ERP no verifica emisión ni aceptación SUNAT.
                  </span>
                  {guideRef && !greValid && (
                    <span role="status" className="mt-1 block text-xs font-semibold text-red-700">
                      Revisa la serie y el correlativo de la GRE.
                    </span>
                  )}
                </label>
              )}
              {basis === "exception" && (
                <div className="space-y-2 rounded-xl border border-amber-300 bg-white p-3">
                  <label className="block text-xs font-bold text-gray-900">
                    Sustento legal supervisado (mínimo 60 caracteres y 9 palabras)
                    <textarea rows={3}
                      className="mt-2 w-full rounded-xl border border-gray-300 bg-white p-3 text-sm font-normal text-gray-950 focus:border-red-700 focus:outline-none focus:ring-2 focus:ring-red-100"
                      maxLength={500} value={exemption}
                      onChange={(event) => setExemption(event.target.value)}
                      placeholder="Indicar el supuesto legal aplicable y su sustento previamente revisado" />
                  </label>
                  <p className="text-xs leading-5 text-gray-700">
                    {exemption.trim().length} caracteres · {exemption.trim().split(/\s+/).filter(Boolean).length} palabras.
                    {!exceptionValid
                      ? " Jefatura debe explicar el supuesto legal y las pruebas revisadas."
                      : " Extensión suficiente; la validez legal debe comprobarse fuera del ERP."}
                  </p>
                </div>
              )}
              <label className="flex items-start gap-2 text-xs leading-5 text-gray-900">
                <input type="checkbox" checked={dispatchChecked} className="mt-0.5"
                  onChange={(event) => setDispatchChecked(event.target.checked)} />
                Confirmo que la mercadería saldrá realmente del almacén y he
                comprobado su documentación correspondiente.
              </label>
              {canManage && canMoveStock && (
                <button type="button" disabled={
                  busy || !dispatchChecked
                  || (basis === "external_guide" && !greValid)
                  || (basis === "exception" && !exceptionValid)
                  || !basis
                } className={buttonPrimary} onClick={() => run("dispatch")}>
                  <FiTruck aria-hidden="true" /> Confirmar salida física
                </button>
              )}
              </div>
            </details>
          )}

          {dispatch.status === "in_transit" && (
            <div className="space-y-3 rounded-xl border border-gray-200 bg-gray-50 p-3">
              <h5 className="text-sm font-bold text-gray-950">
                Recepción en el destino
              </h5>
              <p className="text-xs leading-5 text-gray-700">
                Los libros están en tránsito; todavía no se suman al destino.
                Registra el conteo por lote y el responsable que recibe.
              </p>
              <div className="space-y-2">
                {dispatch.lines.map((line) => (
                  <label key={line.id}
                    className="grid gap-3 rounded-xl border border-gray-200 bg-white p-3 sm:grid-cols-[minmax(0,1fr)_7rem] sm:items-center">
                    <span className="min-w-0 text-xs leading-5 text-gray-900">
                      <strong>{line.product}</strong>
                      <span className="block text-gray-600">
                        Guía {line.receipt_number} · Despachadas {line.quantity}
                      </span>
                    </span>
                    <span className="text-xs font-semibold text-gray-700">
                      Contadas
                      <input type="number" min="0" step="1" inputMode="numeric"
                        aria-label={`Unidades recibidas de ${line.product}`}
                        value={counts[line.id] ?? ""}
                        onChange={(event) => setCounts((previous) => ({
                          ...previous, [line.id]: event.target.value,
                        }))}
                        className="mt-1 h-10 w-28 rounded-lg border border-gray-300 bg-white px-3 text-right text-sm font-bold tabular-nums text-gray-950 focus:border-red-700 focus:outline-none focus:ring-2 focus:ring-red-100" />
                    </span>
                  </label>
                ))}
              </div>
              <label className="block text-xs font-bold text-gray-900">
                Nombres y apellidos de quien recibe
                <input className={fieldClass} maxLength={180} value={receiverName}
                  onChange={(event) => setReceiverName(event.target.value)}
                  placeholder="Ej. Rosa Quispe" />
                {receiverName && !receiverValid && (
                  <span role="status" className="mt-1 block text-xs font-normal text-red-700">
                    Indica al menos dos palabras, sin números ni símbolos.
                  </span>
                )}
              </label>
              <ArrivalIncidentPanel
                dispatch={dispatch}
                counts={counts}
                receiverValid={receiverValid}
                busy={busy}
                canReport={canManage && canMoveStock}
                canResolve={canResolveIncidents}
                onReport={(observations) => run("report_incident", { observations })}
                onResolve={(incidentId, resolutionNote) => run("resolve_incident", {
                  incidentId, resolutionNote,
                })}
              />
              <label className="flex items-start gap-2 text-xs leading-5 text-gray-900">
                <input type="checkbox" checked={arrivalChecked}
                  onChange={(event) => setArrivalChecked(event.target.checked)} className="mt-0.5" />
                {dispatch.evidence_kind === "simulation"
                  ? "Confirmo el conteo de esta entrega en el entorno de pruebas."
                  : "Confirmo que la persona indicada recibió y contó físicamente los libros."}
              </label>
              {canManage && canMoveStock && (
                <button type="button" className={buttonPrimary}
                  disabled={busy || !receptionValid || !arrivalChecked
                    || dispatch.open_incident || !receiverValid
                    || dispatch.lines.some((line) => Number(counts[line.id]) !== line.quantity)}
                  onClick={() => run("arrival")}>
                  <FiCheckCircle aria-hidden="true" /> Confirmar recepción en destino
                </button>
              )}
            </div>
          )}

          {dispatch.status === "received" && (
            <div className="flex items-start gap-3 rounded-xl border border-gray-300 bg-gray-50 p-4">
              <FiCheckCircle aria-hidden="true" className="mt-0.5 shrink-0 text-lg text-gray-900" />
              <div className="text-sm text-gray-950">
                <strong>Recepción confirmada en {dispatch.destination}.</strong>
                <p className="mt-1 text-xs text-gray-700">
                  Recibió: {dispatch.recipient_name} · {dispatch.total} libros.
                  El movimiento interno quedó registrado una sola vez.
                </p>
              </div>
            </div>
          )}
          {dispatch.status === "received" && operation.destination_school_conflict && (
            <p role="alert" className="rounded-xl border border-red-300 bg-red-50 p-3 text-sm font-semibold text-red-800">
              Esta feria contiene entregas asociadas a colegios diferentes. No se permiten
              retornos ni regularizaciones automáticas hasta conciliar la custodia real con Jefatura.
            </p>
          )}
          {dispatch.status === "received" && (
            <section className="space-y-3 rounded-xl border border-gray-200 bg-gray-50 p-3"
              aria-label="Acciones después de la recepción">
              <div>
                <h5 className="text-sm font-bold text-gray-950">¿Qué necesitas registrar ahora?</h5>
                <p className="mt-1 text-xs text-gray-600">
                  Solo registra otro movimiento cuando los libros cambien de ubicación
                  o se detecte una diferencia. Recibir mercadería no registra ventas.
                </p>
                {operation.mode === "fair" && (
                  <p className="mt-2 text-xs font-medium text-gray-800">
                    Al terminar la feria, retorna los sobrantes al almacén de origen.
                    Si Tienda los recibió directamente desde la feria, registra ese traslado en su lugar.
                    Para enviar después desde Principal a Tienda, usa una nueva solicitud de mercadería.
                  </p>
                )}
              </div>
              <div className="flex flex-wrap gap-2">
                {["fair", "consignment", "point_of_sale"].includes(operation.mode)
                  && !operation.destination_school_conflict && (
                  <button type="button" aria-pressed={receivedAction === "return"}
                    onClick={() => showReceivedAction("return")}
                    className={receivedAction === "return"
                      ? "inline-flex min-h-10 items-center gap-2 rounded-lg bg-gray-950 px-3 text-xs font-bold text-white"
                      : "inline-flex min-h-10 items-center gap-2 rounded-lg border border-gray-300 bg-white px-3 text-xs font-bold text-gray-950 hover:border-red-600"}>
                    <FiRotateCcw aria-hidden="true" />
                    {canManage && canMoveStock ? "Registrar retorno" : "Ver retornos"}
                  </button>
                )}
                {operation.mode === "fair" && !operation.destination_school_conflict && (
                  <button type="button" aria-pressed={receivedAction === "store"}
                    onClick={() => showReceivedAction("store")}
                    className={receivedAction === "store"
                      ? "inline-flex min-h-10 items-center gap-2 rounded-lg bg-gray-950 px-3 text-xs font-bold text-white"
                      : "inline-flex min-h-10 items-center gap-2 rounded-lg border border-gray-300 bg-white px-3 text-xs font-bold text-gray-950 hover:border-red-600"}>
                    <FiArrowRight aria-hidden="true" />
                    {canManage && canMoveStock ? "Trasladar a Tienda" : "Ver traslados a Tienda"}
                  </button>
                )}
                <button type="button" aria-pressed={receivedAction === "incident"}
                  onClick={() => showReceivedAction("incident")}
                  className={receivedAction === "incident"
                    ? "inline-flex min-h-10 items-center gap-2 rounded-lg bg-gray-950 px-3 text-xs font-bold text-white"
                    : "inline-flex min-h-10 items-center gap-2 rounded-lg border border-gray-300 bg-white px-3 text-xs font-bold text-gray-950 hover:border-red-600"}>
                  <FiAlertTriangle aria-hidden="true" />
                  {dispatch.close_incidents?.length ? "Ver diferencias registradas" : "Registrar diferencia"}
                </button>
              </div>
              {receivedAction === "store" && operation.mode === "fair"
                && !operation.destination_school_conflict && (
                <FairToStorePanel
                  initialExpanded
                  dispatch={dispatch}
                  operationId={operation.id}
                  canManage={canManage && canMoveStock}
                  onSaved={(next) => {
                    setDispatch(next);
                    setNotice("Traslado a Tienda confirmado. La feria y las existencias se actualizaron.");
                    setRevision((value) => value + 1);
                    onChanged?.(next.operation_status);
                  }}
                />
              )}
              {receivedAction === "return" && !operation.destination_school_conflict
                && ["fair", "consignment", "point_of_sale"].includes(operation.mode) && (
                <FairReturnPanel
                  initialExpanded
                  dispatch={dispatch}
                  operationId={operation.id}
                  mode={operation.mode}
                  canPrepare={canManage && canMoveStock}
                  canConfirm={canManage && canMoveStock && canResolveIncidents}
                  onSaved={(next) => {
                    setDispatch(next);
                    setNotice("Retorno físico registrado. Las existencias quedaron actualizadas con historial.");
                    setRevision((value) => value + 1);
                    onChanged?.(next.operation_status);
                  }}
                />
              )}
              {operation.mode === "fair"
                && (dispatch.destination_returns?.length ?? 0) > 0 && (
                <Link to="/admin/erp/almacen/solicitudes"
                  className="inline-flex min-h-10 items-center gap-2 rounded-lg border border-gray-300 bg-white px-3 text-xs font-bold text-gray-950 hover:border-red-600">
                  <FiArrowRight aria-hidden="true" />
                  Solicitar libros desde Principal a Tienda
                </Link>
              )}
              {receivedAction === "incident" && (
                <DistributionCloseIncidentsPanel
                  initialExpanded
                  operationId={operation.id}
                  dispatch={dispatch}
                  canReport={canManage && canMoveStock}
                  onChanged={() => setRevision((value) => value + 1)}
                />
              )}
            </section>
          )}
          {dispatch.status === "received" && (
            <ArrivalIncidentHistory incidents={dispatch.arrival_incidents ?? []} />
          )}
        </>
      )}
    </section>
  );
}
