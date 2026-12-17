import { Fragment, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, Navigate, useSearchParams } from "react-router";
import { FiBox, FiPackage, FiMapPin, FiChevronDown, FiInfo } from "react-icons/fi";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useAuth } from "../../../hooks/useAuth";
import InventoryConsolidatedPanel from "../../../components/admin/InventoryConsolidatedPanel";
import { userHasPermission } from "../../../utils/adminAccess";
import { consultarAvisosRecepcion, consultarExistencias, consultarResumenInventario, consultarValorizacionPorEditorial, listarEntradasInventario } from "../../../api/warehouseApi";

function mensajeError(error) {
  if (!error?.response) return "No pudimos conectarnos. Revisa tu conexión y vuelve a intentarlo.";
  if (error.response.status === 403) return "No tienes autorización para consultar el inventario.";
  return "No pudimos consultar las existencias. Actualiza la página para intentarlo nuevamente.";
}

function dinero(valor) {
  if (valor === null || valor === undefined || valor === "") return "Por definir";
  return new Intl.NumberFormat("es-PE", { style: "currency", currency: "PEN" }).format(Number(valor));
}

const seccionesAlmacen = [
  { nombre: "Existencias", descripcion: "Libros y cantidades", icono: FiBox, vista: "existencias" },
  { nombre: "Entradas", descripcion: "Historial de ingresos", icono: FiPackage, vista: "entradas" },
  { nombre: "Consolidado", descripcion: "Editorial, colegio y almacén", icono: FiBox, vista: "consolidado" },
];

export default function ERPInventarioPage() {
  const { user } = useAuth();
  const puedeVerUbicaciones = userHasPermission(user, ["warehouse.view_warehouse_locations"]);
  const detalleRef = useRef(null);
  const [mostrarValorizacion, setMostrarValorizacion] = useState(false);
  const reducirMovimiento = useReducedMotion();
  const [existencias, setExistencias] = useState([]);
  const [entradas, setEntradas] = useState([]);
  const [valorPorEditorial, setValorPorEditorial] = useState([]);
  const [errorValorizacion, setErrorValorizacion] = useState("");
  const [searchParams, setSearchParams] = useSearchParams();
  const [detalleId, setDetalleId] = useState(null);
  const [resumen, setResumen] = useState(null);
  const [avisos, setAvisos] = useState({ recientes: [], pendientes_aprobacion: 0 });
  const busqueda = searchParams.get("buscar") ?? "";
  const editorial = searchParams.get("editorial") ?? "";
  const vistaSolicitada = searchParams.get("vista");
  // Enlaces antiguos con ?vista=movimientos muestran el historial de entradas.
  const pestana = vistaSolicitada === "movimientos" ? "entradas"
    : ["entradas", "consolidado"].includes(vistaSolicitada) ? vistaSolicitada : "existencias";

  function cambiarFiltro(clave, valor) {
    setSearchParams((anterior) => {
      const siguiente = new URLSearchParams(anterior);
      if (valor) siguiente.set(clave, valor);
      else siguiente.delete(clave);
      return siguiente;
    }, { replace: true });
  }
  function seleccionarSeccion(vista) {
    cambiarFiltro("vista", vista === "existencias" ? "" : vista);
    if (window.matchMedia("(max-width: 639px)").matches) {
      requestAnimationFrame(() => detalleRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }));
    }
  }

  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState("");

  const cargar = useCallback(async (ignorar) => {
    const [stock, movimientos, summary, editorialReport, recentAlerts] = await Promise.all([
      consultarExistencias(), listarEntradasInventario(), consultarResumenInventario(),
      consultarValorizacionPorEditorial().then(
        (data) => ({ data, error: "" }),
        () => ({ data: [], error: "No se pudo cargar el desglose por editorial. Actualiza la página para reintentarlo." }),
      ),
      consultarAvisosRecepcion().catch(() => ({ recientes: [], pendientes_aprobacion: 0 })),
    ]);
    if (ignorar()) return;
    setExistencias(stock);
    setEntradas(Array.isArray(movimientos) ? movimientos : movimientos.results ?? []);
    setResumen(summary);
    setAvisos(recentAlerts);
    setValorPorEditorial(Array.isArray(editorialReport.data) ? editorialReport.data : []);
    setErrorValorizacion(editorialReport.error);
  }, []);

  useEffect(() => {
    let ignore = false;

    // Diferir la consulta evita actualizar estado de forma síncrona
    // durante el efecto. La bandera impide actualizar un componente desmontado.
    Promise.resolve().then(() => cargar(() => ignore)).catch((err) => {
      if (!ignore) setError(mensajeError(err));
    }).finally(() => {
      if (!ignore) setCargando(false);
    });

    return () => { ignore = true; };
  }, [cargar]);

  const editoriales = useMemo(() =>
    [...new Set(existencias.map((item) => item.editorial))].sort((a, b) => a.localeCompare(b, "es")),
  [existencias]);

  const visibles = useMemo(() => existencias.filter((item) =>
    (!editorial || item.editorial === editorial) &&
    `${item.product} ${item.editorial}`.toLocaleLowerCase("es").includes(busqueda.trim().toLocaleLowerCase("es"))
  ), [existencias, editorial, busqueda]);

  const indicadores = [
    { titulo: "Existencia física", valor: resumen?.physical ?? 0, ayuda: "Incluye observados" },
    { titulo: "Conformes", valor: resumen?.conforming ?? 0, ayuda: "Aptos físicamente; pueden estar reservados" },
    { titulo: "Observados", valor: resumen?.nonconforming ?? 0, ayuda: "Separados del disponible" },
    {
      titulo: "Valor conforme",
      valor: dinero(resumen?.value_reference),
      ayuda: Number(resumen?.unvalued_units || 0) > 0 ? "Faltan costos por registrar" : "Costo histórico referencial",
      parcial: Number(resumen?.unvalued_units || 0) > 0,
    },
  ];
  const desgloseValorizacion = [
    {
      titulo: "Valor físico referencial",
      valor: resumen?.physical_value_reference,
      ayuda: "Conformes más observados",
      parcial: !resumen?.physical_valuation_complete,
    },
    {
      titulo: "Mercadería observada",
      valor: resumen?.observed_value_reference,
      ayuda: "No disponible para venta",
      parcial: Number(resumen?.unvalued_observed_units || 0) > 0,
    },
    {
      titulo: "Adicionales recibidos",
      valor: resumen?.extra_included ?? 0,
      ayuda: "Ya incluidos en existencias",
      cantidad: true,
    },
  ];

  // Compatibilidad con los enlaces de la vista antigua.
  if (vistaSolicitada === "ubicaciones" && puedeVerUbicaciones) {
    return <Navigate to="/admin/erp/almacen/ubicaciones" replace />;
  }
  if (vistaSolicitada === "traslados") {
    return <Navigate to="/admin/erp/almacen/traslados" replace />;
  }
  if (["cortesias", "salidas"].includes(vistaSolicitada)) {
    return <Navigate to="/admin/erp/almacen/cortesias" replace />;
  }

  return (
    <main className="mx-auto w-full min-w-0 max-w-6xl space-y-3">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-xs font-bold uppercase tracking-wide text-red-700">ERP · Almacén</p>
          <h1 className="mt-1 text-2xl font-black tracking-tight text-gray-950">Inventario</h1>
          <p className="mt-1 max-w-2xl text-sm leading-6 text-gray-600">Controla las existencias, ingresos y costos de tus libros.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Link to="/admin/erp/almacen/stock-por-almacen"
            className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-red-700 px-4 text-sm font-bold text-white transition-colors hover:bg-red-800">
            <FiMapPin size={16} aria-hidden="true" />
            Existencias por almacén
          </Link>
          {puedeVerUbicaciones && (
            <Link to="/admin/erp/almacen/ubicaciones"
              className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-gray-300 bg-white px-3 text-sm font-semibold text-gray-700 transition-colors hover:border-red-300 hover:text-red-700">
              Gestionar ubicaciones
            </Link>
          )}
        </div>
      </header>
      {(avisos.recientes.length > 0 || avisos.pendientes_aprobacion > 0) && (
        <section aria-label="Novedades de recepción" className="rounded-xl border border-gray-200 bg-white px-3 py-3 sm:px-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-black text-gray-950">Novedades de mercadería</h2>
              <p className="mt-1 text-xs text-gray-600">Ingresos confirmados durante los últimos 7 días.</p>
            </div>
            <Link to="/admin/erp/almacen/recepciones"
              className="inline-flex min-h-10 items-center rounded-lg border border-gray-300 px-3 text-xs font-bold text-gray-800 hover:text-red-700">
              Ver recepciones
            </Link>
          </div>
          {avisos.pendientes_aprobacion > 0 && (
            <p className="mt-3 rounded-lg bg-amber-50 px-3 py-2 text-xs font-bold text-amber-900">
              {avisos.pendientes_aprobacion} recepción(es) esperan aprobación de jefatura.
            </p>
          )}
          {avisos.recientes.length > 0 && (
            <div className="mt-3 flex flex-wrap gap-2">
              {avisos.recientes.slice(0, 4).map((item) => (
                <div key={item.id} className="min-w-0 flex-1 basis-48 rounded-lg bg-gray-50 p-3 text-xs">
                  <p className="font-bold text-gray-900">{item.editorial} · {item.documento}</p>
                  <p className="mt-1 text-gray-700">{item.aceptadas} unidades ingresadas</p>
                  {(item.observadas > 0 || item.faltantes_guia > 0) && (
                    <p className="mt-1 font-bold text-amber-900">
                      Diferencia: {item.observadas} observadas, {item.faltantes_guia} faltantes frente a guía.
                    </p>
                  )}
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      <section aria-label="Panel de control del inventario"
        className="space-y-3 rounded-2xl border border-gray-200 bg-white p-3 shadow-sm sm:p-4">
        <div className="flex flex-col gap-2 lg:flex-row lg:items-center lg:justify-between">
          <h2 className="text-sm font-black text-gray-950">Consultar inventario</h2>
          <nav aria-label="Vistas de inventario" className="grid grid-cols-3 gap-1 rounded-xl bg-gray-100 p-1 lg:w-auto">
            {seccionesAlmacen.map((item) => {
              const Icon = item.icono;
              const selected = pestana === item.vista;
              return (
                <button key={item.vista} type="button" onClick={() => seleccionarSeccion(item.vista)}
                  aria-pressed={selected}
                  title={item.descripcion}
                  className={`flex min-h-11 min-w-0 items-center justify-center gap-1.5 rounded-lg px-2 text-xs font-bold transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-600 sm:px-4 sm:text-sm ${selected
                    ? "bg-white text-red-700 shadow-sm ring-1 ring-gray-200"
                    : "text-gray-700 hover:bg-white/70 hover:text-gray-950"}`}>
                  <Icon size={16} aria-hidden="true" className="hidden shrink-0 sm:block" />
                  <span className="truncate">{item.nombre}</span>
                </button>
              );
            })}
          </nav>
        </div>

        <div className="grid grid-cols-2 gap-2 lg:grid-cols-4">
          {indicadores.map((item) => (
            <div key={item.titulo}
              className="min-w-0 rounded-xl border border-gray-200 bg-gray-50 px-3 py-2.5 transition-colors duration-150 hover:border-gray-300">
              <p className="text-xs font-semibold text-gray-600">{item.titulo}</p>
              <p className="mt-1 break-words text-xl font-black tabular-nums leading-tight text-gray-950">
                {cargando || error ? "—" : item.valor}
              </p>
              <p className={`mt-1 text-xs leading-4 ${item.parcial ? "font-bold text-amber-800" : "text-gray-500"}`}>
                {item.ayuda}
              </p>
            </div>
          ))}
        </div>

        <div className="flex justify-end border-t border-gray-100 pt-2">
          <button type="button" aria-expanded={mostrarValorizacion}
            aria-controls="desglose-valorizacion-inventario"
            onClick={() => setMostrarValorizacion((actual) => !actual)}
            className="inline-flex min-h-10 items-center justify-between gap-2 rounded-lg px-2 text-xs font-bold text-gray-700 transition-colors hover:bg-gray-50 hover:text-red-700 sm:justify-center">
            <FiInfo size={15} aria-hidden="true" />
            {mostrarValorizacion ? "Ocultar detalle" : "Ver detalle de valorización"}
            <FiChevronDown aria-hidden="true"
              className={`transition-transform duration-150 ${mostrarValorizacion ? "rotate-180" : ""}`} />
          </button>
        </div>

        <AnimatePresence initial={false}>
          {mostrarValorizacion && (
            <motion.div id="desglose-valorizacion-inventario"
              initial={reducirMovimiento ? false : { height: 0, opacity: 0 }}
              animate={{ height: "auto", opacity: 1 }}
              exit={reducirMovimiento ? undefined : { height: 0, opacity: 0 }}
              transition={{ duration: reducirMovimiento ? 0 : 0.18, ease: "easeOut" }}
              className="overflow-hidden">
              <div className="grid gap-2 border-t border-gray-100 pt-3 sm:grid-cols-3">
                {desgloseValorizacion.map((item) => (
                  <div key={item.titulo} className="min-w-0 rounded-lg bg-gray-50 p-3">
                    <p className="text-xs font-semibold text-gray-600">{item.titulo}</p>
                    <p className="mt-1 text-base font-black tabular-nums text-gray-950">
                      {cargando || error ? "—" : item.cantidad ? item.valor : dinero(item.valor)}
                    </p>
                    <p className={`mt-1 text-xs ${item.parcial && !cargando ? "font-semibold text-amber-800" : "text-gray-500"}`}>
                      {item.parcial && !cargando ? "Valorización parcial · " : ""}{item.ayuda}
                    </p>
                  </div>
                ))}
              </div>
              <p className="mt-2 text-xs leading-5 text-gray-600">
                El valor se basa en el costo histórico de cada lote, no en el precio de venta ni en el saldo a pagar
                a las editoriales. Los traslados solo cambian la ubicación de los libros.
              </p>
            </motion.div>
          )}
        </AnimatePresence>

        {error && (
          <p role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800">
            {error}
          </p>
        )}
      </section>

      {pestana === "consolidado" ? (
        <div ref={detalleRef} className="scroll-mt-24">
          <InventoryConsolidatedPanel />
        </div>
      ) : (
      <section ref={detalleRef} aria-label="Detalle de la operación seleccionada" className="scroll-mt-24 overflow-hidden rounded-xl border border-gray-200 bg-white">
        <div className="flex items-center justify-between border-b border-gray-100 px-3 py-2">
          <h2 className="text-sm font-bold text-gray-900">
            {pestana === "existencias" ? "Existencias por producto" : "Historial de ingresos"}
          </h2>
          <span className="text-xs text-gray-500">{error ? "Consulta no disponible" : pestana === "existencias" ? `${existencias.length} productos` : `${entradas.length} ingresos`}</span>
        </div>

        {pestana === "existencias" ? (
          <div className="space-y-4 p-3 sm:p-4">
            <div className="flex flex-wrap gap-2">
              <input aria-label="Buscar libro o editorial" placeholder="Buscar libro o editorial…" value={busqueda}
                onChange={(event) => cambiarFiltro("buscar", event.target.value)}
                className="min-w-0 flex-1 rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-red-600 focus:outline-none" />
              <select aria-label="Filtrar por editorial" value={editorial} onChange={(event) => cambiarFiltro("editorial", event.target.value)}
                className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm sm:w-52">
                <option value="">Todas las editoriales</option>
                {editoriales.map((nombre) => <option key={nombre} value={nombre}>{nombre}</option>)}
              </select>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-gray-200 bg-gray-50 px-3 py-3">
              <p className="max-w-2xl text-xs leading-5 text-gray-700">
                Este listado suma las existencias de todas las ubicaciones.
                Para saber dónde están los libros —Almacén Principal, feria, tienda o consignación—
                consulta su ubicación física. «Conformes» también puede incluir unidades reservadas.
              </p>
              <Link to="/admin/erp/almacen/stock-por-almacen"
                className="inline-flex min-h-10 items-center gap-2 rounded-lg border border-red-700 bg-white px-3 text-xs font-bold text-red-700 transition-colors hover:bg-red-50">
                <FiMapPin size={15} aria-hidden="true" /> Ver ubicación de los libros
              </Link>
            </div>
            <div className="max-h-96 space-y-2 overflow-y-auto overscroll-contain sm:hidden">
              {visibles.map((item) => (
                <article key={item.product_id} className="min-w-0 rounded-lg border border-gray-200 bg-white p-3">
                  <h3 className="break-words text-sm font-bold text-gray-950">{item.product}</h3>
                  <Link to={`/admin/erp/almacen/stock-por-almacen?buscar=${encodeURIComponent(item.product)}`}
                    className="mt-2 inline-flex items-center gap-1 text-xs font-bold text-red-700 hover:underline">
                    <FiMapPin aria-hidden="true" /> Ver almacén y lote
                  </Link>
                  <p className="mt-1 text-xs text-gray-600">{item.editorial}</p>
                  <dl className="mt-3 grid grid-cols-2 gap-2">
                    {[
                      ["Existencia física", item.physical],
                      ["Conformes", item.available],
                      ["Observados", item.nonconforming],
                      ["Adicionales incluidos", item.extra_included],
                    ].map(([label, cantidad]) => (
                      <div key={label} className="min-w-0 rounded-lg bg-gray-50 px-2 py-2">
                        <dt className="text-xs leading-4 text-gray-600">{label}</dt>
                        <dd className="mt-1 text-base font-black tabular-nums text-gray-950">{cantidad}</dd>
                      </div>
                    ))}
                  </dl>
                  <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-gray-100 pt-3 text-xs">
                    <span className="text-gray-700">
                      Costo promedio: <strong className="text-gray-950">{dinero(item.unit_cost_average_reference)}</strong>
                    </span>
                    <span className="text-gray-700">
                      Valor disponible: <strong className="text-gray-950">{dinero(item.value_reference)}</strong>
                    </span>
                  </div>
                  {Number(item.unvalued_units ?? 0) > 0 && (
                    <p className="mt-1 text-xs text-amber-800">
                      Valorización pendiente: faltan costos de {item.unvalued_units} unidades.
                    </p>
                  )}
                </article>
              ))}
            </div>
            <div className="hidden max-h-96 overflow-auto overscroll-contain sm:block">
              <table className="w-full min-w-max text-left text-sm">
                <thead className="sticky top-0 border-b border-gray-200 bg-gray-50 text-xs text-gray-600">
                  <tr>
                    <th scope="col" className="p-2">Producto</th>
                    <th scope="col" className="p-2">Editorial</th>
                    <th scope="col" className="p-2 text-right">Físico</th>
                    <th scope="col" className="p-2 text-right">Conformes</th>
                    <th scope="col" className="p-2 text-right">Observados</th>
                    <th scope="col" className="p-2 text-right">Adicionales</th>
                    <th scope="col" className="p-2 text-right">Costo prom. c/u</th>
                    <th scope="col" className="p-2 text-right">Valor disponible</th>
                  </tr>
                </thead>
                <tbody>
                  {visibles.map((item) => <tr key={item.product_id} className="border-b border-gray-100 transition hover:bg-gray-50">
                    <td className="p-2 font-semibold text-gray-900">
                      <span className="block">{item.product}</span>
                      <Link to={`/admin/erp/almacen/stock-por-almacen?buscar=${encodeURIComponent(item.product)}`}
                        className="mt-1 inline-flex items-center gap-1 text-xs font-bold text-red-700 hover:underline">
                        <FiMapPin aria-hidden="true" /> Ver ubicación
                      </Link>
                    </td>
                    <td className="p-2 text-gray-600">{item.editorial}</td>
                    {[item.physical, item.available, item.nonconforming, item.extra_included].map((value, indice) => (
                      <td key={indice} className="p-2 text-right font-semibold tabular-nums">{value}</td>
                    ))}
                    <td className="p-2 text-right font-semibold tabular-nums">
                      {dinero(item.unit_cost_average_reference)}
                    </td>
                    <td className="p-2 text-right font-bold tabular-nums">
                      {dinero(item.value_reference)}
                      {Number(item.unvalued_units ?? 0) > 0 && (
                        <span className="block text-xs font-normal text-amber-800">Costo incompleto</span>
                      )}
                    </td>
                  </tr>)}
                </tbody>
              </table>
            </div>
            {!cargando && !error && visibles.length === 0 && (
              <p className="p-4 text-left text-sm text-gray-600">No hay existencias para los filtros seleccionados.</p>
            )}
            {cargando && <p role="status" className="p-4 text-left text-sm text-gray-600">Consultando existencias…</p>}
            <p className="text-xs leading-5 text-gray-600">
              Costo promedio c/u = valor disponible ÷ unidades disponibles, calculado con los costos de cada lote.
              Si falta un costo, se muestra «Por definir». Este valor de inventario no es el saldo a pagar a la editorial:
              ese importe se conciliará con facturas, devoluciones y pagos.
            </p>
            <p className="text-xs text-gray-500">Disponible descuenta las cortesías registradas. Los adicionales son históricos; ventas y otras salidas se incorporarán después.</p>
            <details className="rounded-xl border border-gray-200 bg-white">
              <summary className="cursor-pointer px-3 py-2.5 text-sm font-bold text-gray-900 transition hover:bg-gray-50">
                Ver desglose por editorial ({valorPorEditorial.length})
              </summary>
              <p className="border-t border-gray-100 px-3 py-2 text-xs text-gray-600">
                Selecciona una editorial para filtrar los productos de arriba.
              </p>
              {errorValorizacion && (
                <p role="status" className="m-3 rounded-lg bg-amber-50 p-3 text-xs text-amber-900">{errorValorizacion}</p>
              )}
              <div className="overflow-x-auto">
                <table className="w-full min-w-max text-left text-xs">
                  <thead className="bg-gray-50 text-gray-600">
                    <tr>
                      <th scope="col" className="p-2">Editorial</th>
                      <th scope="col" className="p-2 text-right">Físico</th>
                      <th scope="col" className="p-2 text-right">Conformes</th>
                      <th scope="col" className="p-2 text-right">Observado</th>
                      <th scope="col" className="p-2 text-right">Adic. históricos</th>
                      <th scope="col" className="p-2 text-right">Valor disponible</th>
                      <th scope="col" className="p-2 text-right">Valor observado</th>
                      <th scope="col" className="p-2 text-right">Valor físico</th>
                    </tr>
                  </thead>
                  <tbody>
                    {valorPorEditorial.map((item) => (
                      <tr key={item.editorial_id} className="border-t border-gray-100 hover:bg-gray-50">
                        <td className="p-2">
                          <button type="button" onClick={() => cambiarFiltro("editorial", item.editorial)}
                            aria-pressed={editorial === item.editorial}
                            className={editorial === item.editorial
                              ? "font-bold text-red-700 underline underline-offset-4"
                              : "font-semibold text-gray-900 hover:text-red-700 hover:underline"}>
                            {item.editorial}
                          </button>
                        </td>
                        <td className="p-2 text-right tabular-nums">{item.physical}</td>
                        <td className="p-2 text-right tabular-nums">{item.available}</td>
                        <td className="p-2 text-right tabular-nums">{item.observed}</td>
                        <td className="p-2 text-right tabular-nums">{item.extra_received}</td>
                        <td className="p-2 text-right tabular-nums">
                          {dinero(item.available_value_reference)}
                          {Number(item.unvalued_available_units) > 0 && <span className="block text-amber-800">Parcial</span>}
                        </td>
                        <td className="p-2 text-right tabular-nums">
                          {dinero(item.observed_value_reference)}
                          {Number(item.unvalued_observed_units) > 0 && <span className="block text-amber-800">Parcial</span>}
                        </td>
                        <td className="p-2 text-right font-bold tabular-nums">
                          {dinero(item.physical_value_reference)}
                          {!item.valuation_complete && <span className="block text-amber-800">Parcial</span>}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                {!cargando && !error && !errorValorizacion && valorPorEditorial.length === 0 && (
                  <p className="p-3 text-center text-sm text-gray-500">Aún no hay mercadería valorizada por editorial.</p>
                )}
              </div>
              <p className="border-t border-gray-100 p-3 text-xs text-gray-500">
                El valor físico incluye también mercadería observada, que no está disponible para venta.
                Los adicionales ya están incluidos en las cantidades conformes.
              </p>
            </details>

          </div>
        ) : (
          <div  className="p-3 sm:p-4">
            <h2 className="text-sm font-bold text-gray-900">Historial de movimientos de mercadería</h2>
            <p className="mb-3 mt-1 text-xs text-gray-600">Cada registro conserva cuánto ingresó originalmente, su guía, colegio y valor histórico. Las cortesías y su descuento de stock se consultan en Cortesías; los traslados se consultan en Traslados y las ventas se incorporarán posteriormente.</p>
            <div className="max-h-96 space-y-2 overflow-y-auto overscroll-contain sm:hidden">
              {entradas.map((item) => (
                <article key={item.id} className="min-w-0 rounded-xl border border-gray-200 bg-white p-3">
                  <div className="flex flex-wrap items-center justify-between gap-1">
                    <span className="text-xs font-semibold text-gray-600">Guía {item.guide}</span>
                    <span className="text-xs text-gray-500">{item.school}</span>
                  </div>
                  <h3 className="mt-1 break-words text-sm font-bold text-gray-950">{item.product}</h3>
                  <dl className="mt-3 grid grid-cols-2 gap-2">
                    {[
                      ["Al pedido", item.on_order],
                      ["Adicionales", item.extra_included],
                      ["Total conforme", item.available],
                      ["Valor de entrada", dinero(item.entry_value)],
                    ].map(([label, value]) => (
                      <div key={label} className="min-w-0 rounded-lg bg-gray-50 px-2 py-2">
                        <dt className="text-xs leading-4 text-gray-600">{label}</dt>
                        <dd className="mt-1 break-words text-sm font-bold tabular-nums text-gray-950">{value}</dd>
                      </div>
                    ))}
                  </dl>
                  <button type="button" aria-expanded={detalleId === item.id}
                    onClick={() => setDetalleId((actual) => actual === item.id ? null : item.id)}
                    className="mt-3 min-h-11 w-full rounded-lg border border-red-200 px-3 py-2 text-sm font-semibold text-red-700">
                    {detalleId === item.id ? "Ocultar desglose" : "Ver desglose de costos"}
                  </button>
                  {detalleId === item.id && (
                    <div className="mt-2 space-y-2 rounded-lg border border-gray-200 bg-gray-50 p-3 text-xs">
                      <p>Costo unitario: <strong>{dinero(item.unit_cost)}</strong></p>
                      <p>Pedido: <strong>{dinero(item.order_value_reference)}</strong></p>
                      <p>Adicionales: <strong>{dinero(item.extra_value_reference)}</strong></p>
                      <p>Total: <strong>{dinero(item.entry_value)}</strong></p>
                      <p className="text-gray-600">Los adicionales son referenciales; no generan por sí solos una deuda a la editorial.</p>
                    </div>
                  )}
                </article>
              ))}
            </div>
            <div className="hidden overflow-x-auto sm:block">
              <table className="w-full min-w-max text-left text-xs">
                <thead className="border-b border-gray-200 bg-gray-50 text-gray-600">
                  <tr>
                    <th scope="col" className="p-2">Guía</th>
                    <th scope="col" className="p-2">Producto</th>
                    <th scope="col" className="p-2">Colegio</th>
                    <th scope="col" className="p-2 text-right">Al pedido</th>
                    <th scope="col" className="p-2 text-right">Adicionales</th>
                    <th scope="col" className="p-2 text-right">Total conforme</th>
                    <th scope="col" className="p-2 text-right">Valor referencial</th>
                    <th scope="col" className="p-2 text-right">Detalle</th>
                  </tr>
                </thead>
                <tbody>{entradas.map((item) => (
                  <Fragment key={item.id}>
                    <tr className="border-b border-gray-100 transition hover:bg-gray-50">
                      <td className="p-2">{item.guide}</td>
                      <td className="p-2 font-semibold">{item.product}</td>
                      <td className="p-2">{item.school}</td>
                      <td className="p-2 text-right tabular-nums">{item.on_order}</td>
                      <td className="p-2 text-right tabular-nums">{item.extra_included}</td>
                      <td className="p-2 text-right font-semibold tabular-nums">{item.available}</td>
                      <td className="p-2 text-right tabular-nums">{dinero(item.entry_value)}</td>
                      <td className="p-2 text-right">
                        <button type="button" aria-expanded={detalleId === item.id}
                          onClick={() => setDetalleId((actual) => actual === item.id ? null : item.id)}
                          className="font-bold text-red-700 underline-offset-2 hover:underline">
                          {detalleId === item.id ? "Ocultar" : "Ver desglose"}
                        </button>
                      </td>
                    </tr>
                    {detalleId === item.id && (
                      <tr className="bg-gray-50">
                        <td colSpan={8} className="p-3">
                          <div className="grid gap-3 rounded-lg border border-gray-200 bg-white p-3 sm:grid-cols-4">
                            <div><p className="text-gray-500">Costo unitario de referencia</p><p className="mt-1 font-bold">{dinero(item.unit_cost)}</p></div>
                            <div><p className="text-gray-500">Pedido · {item.on_order} unidades</p><p className="mt-1 font-bold">{dinero(item.order_value_reference)}</p></div>
                            <div><p className="text-gray-500">Adicionales · {item.extra_included} unidades</p><p className="mt-1 font-bold">{dinero(item.extra_value_reference)}</p></div>
                            <div><p className="text-gray-500">Total conforme · {item.available} unidades</p><p className="mt-1 font-bold">{dinero(item.entry_value)}</p></div>
                          </div>
                          <p className="mt-2 text-gray-500">El valor de los adicionales es referencial y no genera por sí solo una obligación de pago a la editorial.</p>
                        </td>
                      </tr>
                    )}
                  </Fragment>
                ))}</tbody>
              </table>
            </div>
            {!cargando && !error && entradas.length === 0 && (
              <p className="p-4 text-left text-sm text-gray-600">Aún no hay ingresos registrados.</p>
            )}
            <p className="mt-3 text-xs text-gray-500">Valores históricos de entrada calculados a partir de recepciones validadas. Para el stock actual consulta Existencias. Los valores mostrados no son importes por pagar.</p>
          </div>
        )}
      </section>
      )}
    </main>
  );
}
