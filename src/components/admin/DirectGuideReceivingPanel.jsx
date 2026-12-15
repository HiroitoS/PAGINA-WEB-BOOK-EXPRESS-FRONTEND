import { useEffect, useState } from "react";
import { getAdminProducts, getAdminProviders } from "../../api/adminApi";
import { getAllCRMSchools } from "../../api/crmApi";
import {
  listarUbicacionesAlmacen, listarGuiasDirectas, crearGuiaDirecta,
  actualizarGuiaDirecta, enviarGuiaDirecta, devolverGuiaDirecta, validarGuiaDirecta,
} from "../../api/warehouseApi";
import { useAuth } from "../../hooks/useAuth";
import { userHasPermission } from "../../utils/adminAccess";
import { warehouseErrorMessage } from "../../utils/warehouseErrorMessage";

const campo = "w-full min-w-0 rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm focus:border-red-700 focus:outline-none";
const boton = "rounded-xl bg-red-700 px-4 py-2 text-sm font-bold text-white disabled:opacity-50";
const fechaHoy = () => new Date().toLocaleDateString("sv-SE");
const lineaInicial = () => ({
  product_id: "", location_id: "", quantity_documented: "",
  quantity_physical: "", quantity_observed: "0", unit_cost_reference: "",
  notes: "", schools: [],
});
const nuevaGuia = () => ({
  provider_id: "", guide_number: "", guide_date: fechaHoy(),
  received_on: fechaHoy(), notes: "", lines: [lineaInicial()],
});
const obtenerLista = (response) => Array.isArray(response) ? response : (response?.results ?? []);

export default function DirectGuideReceivingPanel() {
  const { user } = useAuth();
  const puedeGestionar = userHasPermission(user, ["warehouse.manage_receiving"]);
  const puedeValidar = userHasPermission(user, ["warehouse.validate_receiving"]);
  const [editoriales, setEditoriales] = useState([]);
  const [colegios, setColegios] = useState([]);
  const [ubicaciones, setUbicaciones] = useState([]);
  const [productos, setProductos] = useState([]);
  const [buscarProducto, setBuscarProducto] = useState("");
  const [guias, setGuias] = useState([]);
  const [form, setForm] = useState(nuevaGuia);
  const [editandoId, setEditandoId] = useState(null);
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState("");
  const [mensaje, setMensaje] = useState("");

  async function recargarGuias() {
    const data = await listarGuiasDirectas();
    setGuias(obtenerLista(data));
  }

  useEffect(() => {
    let ignore = false;
    async function cargar() {
      try {
        const [providers, schools, locations, direct] = await Promise.all([
          getAdminProviders({ page_size: 100 }),
          getAllCRMSchools(),
          listarUbicacionesAlmacen(),
          listarGuiasDirectas(),
        ]);
        if (ignore) return;
        setEditoriales(obtenerLista(providers));
        setColegios(obtenerLista(schools));
        setUbicaciones(obtenerLista(locations).filter((loc) => loc.is_active));
        setGuias(obtenerLista(direct));
      } catch (err) {
        if (!ignore) setError(warehouseErrorMessage(err));
      }
    }
    cargar();
    return () => { ignore = true; };
  }, []);

  useEffect(() => {
    let ignore = false;
    async function cargar() {
      if (!form.provider_id) {
        setProductos([]);
        return;
      }
      try {
        const data = await getAdminProducts({
          provider: form.provider_id, search: buscarProducto, page_size: 100,
        });
        if (!ignore) setProductos(obtenerLista(data));
      } catch (err) {
        if (!ignore) setError(warehouseErrorMessage(err));
      }
    }
    cargar();
    return () => { ignore = true; };
  }, [form.provider_id, buscarProducto]);

  function cambiarCabecera(field, value) {
    setForm((prev) => ({
      ...prev, [field]: value,
      ...(field === "provider_id" ? { lines: [lineaInicial()] } : {}),
    }));
  }

  function cambiarLinea(index, field, value) {
    setForm((prev) => ({
      ...prev, lines: prev.lines.map((line, n) => n === index ? {
        ...line, [field]: value,
      } : line),
    }));
  }

  function cambiarAsignaciones(index, schoolId, quantity) {
    setForm((prev) => ({
      ...prev, lines: prev.lines.map((line, n) => {
        if (n !== index) return line;
        const remaining = line.schools.filter((row) => String(row.school_id) !== String(schoolId));
        return {
          ...line,
          schools: schoolId && quantity !== "" ? [
            ...remaining, { school_id: schoolId, quantity },
          ] : remaining,
        };
      }),
    }));
  }

  function payloadValido() {
    if (!form.provider_id || !form.guide_number.trim()) throw new Error("Selecciona editorial e ingresa la guía real.");
    const lines = form.lines.map((line) => {
      const documented = Number(line.quantity_documented);
      const physical = Number(line.quantity_physical);
      const observed = Number(line.quantity_observed);
      const accepted = physical - observed;
      if (!line.product_id || !line.location_id
          || ![documented, physical, observed, accepted].every(Number.isSafeInteger)
          || documented < 0 || physical < 1 || observed < 0 || accepted < 0) {
        throw new Error("Revisa productos, ubicación y cantidades enteras de la guía.");
      }
      const schools = line.schools.map((row) => ({
        school_id: Number(row.school_id), quantity: Number(row.quantity),
      }));
      if (schools.some((row) => !Number.isSafeInteger(row.quantity) || row.quantity < 1)
          || schools.reduce((sum, row) => sum + row.quantity, 0) > accepted) {
        throw new Error("Las cantidades destinadas a colegios superan el total conforme.");
      }
      return {
        product_id: Number(line.product_id), location_id: Number(line.location_id),
        quantity_documented: documented, quantity_physical: physical,
        quantity_accepted: accepted, quantity_observed: observed,
        unit_cost_reference: line.unit_cost_reference === "" ? null : line.unit_cost_reference,
        notes: line.notes, schools,
      };
    });
    return {
      provider_id: Number(form.provider_id),
      guide_number: form.guide_number.trim(), guide_date: form.guide_date,
      received_on: form.received_on, notes: form.notes, lines,
    };
  }

  async function guardar(event) {
    event.preventDefault();
    setError(""); setMensaje("");
    try {
      const payload = payloadValido();
      setOcupado(true);
      const result = editandoId
        ? await actualizarGuiaDirecta(editandoId, payload)
        : await crearGuiaDirecta(payload);
      setEditandoId(result.id);
      setMensaje("Guía guardada en borrador. Todavía no ingresa mercadería al inventario.");
      await recargarGuias();
    } catch (err) {
      setError(err instanceof Error && !err.response ? err.message : warehouseErrorMessage(err));
    } finally {
      setOcupado(false);
    }
  }

  async function operar(guide, action) {
    setError(""); setMensaje("");
    setOcupado(true);
    try {
      const result = action === "enviar" ? await enviarGuiaDirecta(guide.id)
        : action === "devolver" ? await devolverGuiaDirecta(guide.id)
        : await validarGuiaDirecta(guide.id);
      setMensaje(action === "validar"
        ? (result.stock_added ? "Guía validada. Inventario actualizado una sola vez." : result.message)
        : action === "enviar" ? "Guía enviada a revisión." : "Guía devuelta a borrador.");
      await recargarGuias();
      if (result.status === "validated") {
        setEditandoId(null);
        setForm(nuevaGuia());
      }
    } catch (err) {
      setError(warehouseErrorMessage(err));
    } finally {
      setOcupado(false);
    }
  }

  function editar(guide) {
    setEditandoId(guide.id);
    setBuscarProducto("");
    setForm({
      provider_id: String(guide.provider), guide_number: guide.guide_number,
      guide_date: guide.guide_date, received_on: guide.received_on,
      notes: guide.notes ?? "",
      lines: guide.lines.map((line) => ({
        product_id: String(line.product_id), location_id: String(line.location_id),
        quantity_documented: String(line.quantity_documented),
        quantity_physical: String(line.quantity_physical),
        quantity_observed: String(line.quantity_observed),
        unit_cost_reference: line.unit_cost_reference ?? "",
        notes: line.notes ?? "",
        schools: line.schools.map((split) => ({
          school_id: String(split.school_id), quantity: String(split.quantity),
        })),
      })),
    });
  }

  return (
    <section className="space-y-4" aria-label="Ingresar mercadería con guía directa">
      <div className="rounded-2xl border border-gray-200 bg-white p-4">
        <h2 className="text-lg font-black text-gray-950">Guía recibida sin pedido del ERP</h2>
        <p className="mt-1 text-sm text-gray-600">
          Registra una guía real, aunque no exista adopción. Puedes relacionar cada producto
          con uno o varios colegios; la asignación no representa una entrega.
        </p>
        <p className="mt-2 rounded-lg bg-amber-50 p-2 text-xs text-amber-900">
          Usa este formulario solo si la guía todavía no ingresó al inventario del ERP.
          No repitas mercadería ya contabilizada.
        </p>
      </div>

      {error && <p role="alert" className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-800">{error}</p>}
      {mensaje && <p role="status" className="rounded-xl border border-green-200 bg-green-50 p-3 text-sm text-green-900">{mensaje}</p>}

      {puedeGestionar && (
        <form onSubmit={guardar} className="space-y-4 rounded-2xl border border-gray-200 bg-white p-4">
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-black text-gray-950">{editandoId ? `Editar guía ${editandoId}` : "Nueva guía"}</h3>
            <button type="button" className="rounded-lg border border-gray-300 px-3 py-2 text-sm"
              onClick={() => { setForm(nuevaGuia()); setEditandoId(null); }}>Nueva</button>
          </div>
          <div className="grid gap-3 md:grid-cols-2">
            <label className="text-sm font-semibold">Editorial
              <select required className={campo} value={form.provider_id} onChange={(event) => cambiarCabecera("provider_id", event.target.value)}>
                <option value="">Seleccionar editorial</option>
                {editoriales.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
              </select>
            </label>
            <label className="text-sm font-semibold">Guía (serie y número)
              <input required className={campo} value={form.guide_number}
                onChange={(event) => cambiarCabecera("guide_number", event.target.value)} placeholder="Número real de guía" />
            </label>
            <label className="text-sm font-semibold">Fecha de guía
              <input required type="date" className={campo} value={form.guide_date}
                onChange={(event) => cambiarCabecera("guide_date", event.target.value)} />
            </label>
            <label className="text-sm font-semibold">Fecha de recepción física
              <input required type="date" className={campo} value={form.received_on}
                onChange={(event) => cambiarCabecera("received_on", event.target.value)} />
            </label>
          </div>
          <label className="block text-sm font-semibold">Buscar libros de la editorial
            <input className={campo} value={buscarProducto} onChange={(event) => setBuscarProducto(event.target.value)}
              placeholder="Código o nombre de libro" />
          </label>
          {form.lines.map((line, index) => {
            const conforme = Number(line.quantity_physical || 0) - Number(line.quantity_observed || 0);
            const asignado = line.schools.reduce((total, row) => total + Number(row.quantity || 0), 0);
            return (
              <div key={index} className="space-y-3 rounded-xl border border-gray-200 bg-gray-50 p-3">
                <div className="flex items-center justify-between">
                  <h4 className="text-sm font-black">Producto {index + 1}</h4>
                  {form.lines.length > 1 && (
                    <button type="button" onClick={() => setForm((prev) => ({
                      ...prev, lines: prev.lines.filter((_, n) => n !== index),
                    }))} className="text-sm font-bold text-red-700">Quitar</button>
                  )}
                </div>
                <label className="block text-sm font-semibold">Libro y código
                  <select required className={campo} value={line.product_id} onChange={(event) => cambiarLinea(index, "product_id", event.target.value)}>
                    <option value="">Seleccionar libro</option>
                    {productos.concat(line.product_id && !productos.some((p) => String(p.id) === line.product_id)
                      ? [{ id: Number(line.product_id), name: `Producto seleccionado #${line.product_id}` }] : []
                    ).map((p) => <option key={p.id} value={p.id}>{p.code || "Sin código"} · {p.name}</option>)}
                  </select>
                </label>
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                  <label className="text-xs font-semibold">Ubicación
                    <select required value={line.location_id} className={campo}
                      onChange={(event) => cambiarLinea(index, "location_id", event.target.value)}>
                      <option value="">Seleccionar</option>
                      {ubicaciones.map((loc) => <option key={loc.id} value={loc.id}>{loc.name}</option>)}
                    </select>
                  </label>
                  <label className="text-xs font-semibold">Según guía
                    <input required type="number" min="0" step="1" className={campo} value={line.quantity_documented}
                      onChange={(event) => cambiarLinea(index, "quantity_documented", event.target.value)} />
                  </label>
                  <label className="text-xs font-semibold">Contadas
                    <input required type="number" min="1" step="1" className={campo} value={line.quantity_physical}
                      onChange={(event) => cambiarLinea(index, "quantity_physical", event.target.value)} />
                  </label>
                  <label className="text-xs font-semibold">Observadas
                    <input required type="number" min="0" step="1" className={campo} value={line.quantity_observed}
                      onChange={(event) => cambiarLinea(index, "quantity_observed", event.target.value)} />
                  </label>
                </div>
                <p className="text-xs text-gray-700">
                  Conformes: <strong>{Math.max(0, conforme)}</strong> ·
                  Diferencia frente a guía: <strong>{Number(line.quantity_physical || 0) - Number(line.quantity_documented || 0)}</strong>
                </p>
                <label className="block text-xs font-semibold">Costo unitario de referencia (opcional)
                  <input type="number" min="0" step="0.01" className={campo} value={line.unit_cost_reference}
                    onChange={(event) => cambiarLinea(index, "unit_cost_reference", event.target.value)}
                    placeholder="Dejar vacío si no consta" />
                </label>
                <div className="rounded-lg border border-gray-200 bg-white p-3">
                  <p className="text-sm font-bold">Destinos por colegio (opcional)</p>
                  <p className="text-xs text-gray-600">No se reserva ni traslada mercadería al indicar un colegio.</p>
                  {line.schools.map((row, splitIndex) => (
                    <div key={splitIndex} className="mt-2 grid gap-2 sm:grid-cols-[1fr_7rem_auto]">
                      <select className={campo} value={row.school_id}
                        onChange={(event) => setForm((prev) => ({
                          ...prev, lines: prev.lines.map((v, n) => n === index ? ({
                            ...v, schools: v.schools.map((a, k) => k === splitIndex ? ({
                              ...a, school_id: event.target.value,
                            }) : a),
                          }) : v),
                        }))}>
                        <option value="">Elegir colegio</option>
                        {colegios.map((school) => <option key={school.id} value={school.id}>{school.name}</option>)}
                      </select>
                      <input type="number" min="1" step="1" className={campo} value={row.quantity}
                        aria-label="Unidades del colegio"
                        onChange={(event) => setForm((prev) => ({
                          ...prev, lines: prev.lines.map((v, n) => n === index ? ({
                            ...v, schools: v.schools.map((a, k) => k === splitIndex ? ({
                              ...a, quantity: event.target.value,
                            }) : a),
                          }) : v),
                        }))} />
                      <button type="button" className="rounded-lg border px-3 text-xs"
                        onClick={() => setForm((prev) => ({
                          ...prev, lines: prev.lines.map((v, n) => n === index ? ({
                            ...v, schools: v.schools.filter((_, k) => k !== splitIndex),
                          }) : v),
                        }))}>Quitar</button>
                    </div>
                  ))}
                  <div className="mt-2 flex flex-wrap items-center gap-3">
                    <button type="button" className="rounded-lg border border-gray-300 px-3 py-2 text-xs font-bold"
                      onClick={() => setForm((prev) => ({
                        ...prev, lines: prev.lines.map((v, n) => n === index ? ({
                          ...v, schools: [...v.schools, { school_id: "", quantity: "" }],
                        }) : v),
                      }))}>+ Colegio</button>
                    <span className="text-xs text-gray-600">Sin asignar: {Math.max(0, conforme - asignado)}</span>
                  </div>
                </div>
              </div>
            );
          })}
          <button type="button" className="rounded-lg border border-gray-300 px-3 py-2 text-sm font-bold"
            onClick={() => setForm((prev) => ({ ...prev, lines: [...prev.lines, lineaInicial()] }))}>+ Agregar producto</button>
          <label className="block text-sm font-semibold">Observaciones
            <textarea className={campo} rows={2} maxLength={2000} value={form.notes}
              onChange={(event) => cambiarCabecera("notes", event.target.value)} />
          </label>
          <button disabled={ocupado} type="submit" className={boton}>{ocupado ? "Guardando…" : "Guardar borrador de guía"}</button>
        </form>
      )}

      <div className="rounded-2xl border border-gray-200 bg-white p-4">
        <h3 className="font-black">Guías directas registradas</h3>
        <div className="mt-3 space-y-3">
          {guias.length === 0 && <p className="text-sm text-gray-600">Todavía no hay guías directas.</p>}
          {guias.map((guide) => (
            <article key={guide.id} className="space-y-2 rounded-xl border border-gray-200 p-3">
              <p className="font-bold">{guide.editorial} · {guide.guide_number}</p>
              <p className="text-xs text-gray-600">
                {guide.lines.length} productos · {guide.quantity_physical} contados ·
                {guide.quantity_conforming} conformes · {guide.quantity_observed} observados
              </p>
              <p className="text-xs font-bold">
                {guide.status === "draft" ? "Borrador" : guide.status === "submitted" ? "Pendiente de validación" :
                  guide.status === "validated" ? "Validada, ingresada al inventario" : "Anulada"}
              </p>
              <div className="flex flex-wrap gap-2">
                {guide.status === "draft" && puedeGestionar && (
                  <>
                    <button type="button" className="rounded-lg border px-3 py-2 text-xs"
                      onClick={() => editar(guide)}>Editar</button>
                    <button type="button" disabled={ocupado} className={boton}
                      onClick={() => operar(guide, "enviar")}>Enviar a revisión</button>
                  </>
                )}
                {guide.status === "submitted" && puedeValidar && (
                  <>
                    <button type="button" disabled={ocupado} className="rounded-lg border px-3 py-2 text-xs"
                      onClick={() => operar(guide, "devolver")}>Devolver</button>
                    <button type="button" disabled={ocupado} className={boton}
                      onClick={() => operar(guide, "validar")}>Validar e ingresar al inventario</button>
                  </>
                )}
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
