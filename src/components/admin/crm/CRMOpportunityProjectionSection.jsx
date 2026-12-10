import { useEffect, useMemo, useRef, useState } from "react";
import {
  FaBook,
  FaLayerGroup,
  FaPlus,
  FaSave,
  FaTimes,
  FaTrashAlt,
  FaUsers,
} from "react-icons/fa";

import {
  getCRMOpportunityProjection,
  getCRMOpportunityProjectionBase,
  getCRMOpportunityProjectionProducts,
  getCRMReferenceProviders,
  saveCRMOpportunityProjection,
} from "../../../api/crmApi";
import { gradeMatchesLevel } from "../../../utils/educationLevels";

const COMMERCIAL_LINES = [
  { value: "school_text", label: "Texto escolar" },
  { value: "reading_plan", label: "Plan lector" },
];

function commercialLineLabel(value) {
  return COMMERCIAL_LINES.find((item) => item.value === value)?.label
    || "Sin clasificar";
}

function formatCurrency(value) {
  const number = Number(value);

  if (!Number.isFinite(number)) {
    return "S/ 0.00";
  }

  return new Intl.NumberFormat("es-PE", {
    style: "currency",
    currency: "PEN",
    minimumFractionDigits: 2,
  }).format(number);
}

function resolveErrorMessage(error, fallback) {
  const data = error?.response?.data;

  if (typeof data?.detail === "string") {
    return data.detail;
  }

  if (Array.isArray(data?.detail) && data.detail.length > 0) {
    return String(data.detail[0]);
  }

  if (data && typeof data === "object") {
    const firstValue = Object.values(data)[0];

    if (typeof firstValue === "string") {
      return firstValue;
    }

    if (Array.isArray(firstValue) && firstValue.length > 0) {
      return String(firstValue[0]);
    }
  }

  return fallback;
}

function calculateProjectedStudents(draft) {
  const directTotal = Number(draft.studentCount);

  if (Number.isFinite(directTotal) && directTotal > 0) {
    return directTotal;
  }

  const sections = Number(draft.sectionCount);
  const studentsPerSection = Number(draft.studentsPerSection);

  if (
    Number.isFinite(sections)
    && sections > 0
    && Number.isFinite(studentsPerSection)
    && studentsPerSection > 0
  ) {
    return sections * studentsPerSection;
  }

  return 0;
}

function resolveStudentsPerSection({
  sectionCount,
  totalStudents,
  populationStudentsPerSection,
}) {
  const sections = Number(sectionCount);
  const total = Number(totalStudents);
  const populationValue = Number(populationStudentsPerSection);

  if (Number.isFinite(populationValue) && populationValue > 0) {
    return populationValue;
  }

  if (
    Number.isFinite(sections)
    && sections > 0
    && Number.isFinite(total)
    && total > 0
  ) {
    return Math.max(1, Math.round(total / sections));
  }

  return "";
}

function buildDrafts(base, projection) {
  const currentGrades = new Map();
  const itemsByGradeLine = new Map();

  for (const gradeLine of projection?.grades || []) {
    currentGrades.set(
      `${gradeLine.service?.id}:${gradeLine.grade?.id}`,
      gradeLine,
    );
  }

  for (const item of projection?.items || []) {
    const key = String(item.grade_line_id);

    if (!itemsByGradeLine.has(key)) {
      itemsByGradeLine.set(key, []);
    }

    itemsByGradeLine.get(key).push({
      id: item.product?.id,
      name: item.product_name_snapshot || item.product?.name,
      editorial:
        item.provider_name_snapshot
        || item.product?.provider?.name
        || "Editorial",
      editorialId: item.product?.provider?.id || null,
      unitPrice: item.unit_price,
      priceYear: item.price_year_snapshot,
      priceCampaign: item.price_campaign_snapshot,
      priceIsReference:
        Number(item.price_year_snapshot)
        !== Number(projection?.campaign_year_snapshot),
    });
  }

  const drafts = [];

  for (const service of base?.services || []) {
    const details = service.latest_population?.details || [];

    for (const detail of details) {
      if (
        !gradeMatchesLevel(
          detail.grade?.name,
          service.level?.name,
        )
      ) {
        continue;
      }

      const key = `${service.id}:${detail.grade.id}`;
      const current = currentGrades.get(key);

      drafts.push({
        key,
        serviceId: service.id,
        campusName: service.campus?.name || "",
        campusAddress: service.campus?.address || "",
        levelId: service.level?.id,
        levelName: service.level?.name || "Nivel",
        gradeId: detail.grade.id,
        gradeName: detail.grade.name,
        selected: Boolean(current),
        sectionCount:
          current?.section_count ?? detail.section_count ?? "",
        studentCount:
          current?.student_count ?? detail.student_count ?? "",
        studentsPerSection: resolveStudentsPerSection({
          sectionCount:
            current?.section_count ?? detail.section_count ?? "",
          totalStudents:
            current?.student_count ?? detail.student_count ?? "",
          populationStudentsPerSection:
            current ? null : detail.students_per_section,
        }),
        products: current
          ? itemsByGradeLine.get(String(current.id)) || []
          : [],
      });
    }
  }

  for (const current of projection?.grades || []) {
    const key = `${current.service?.id}:${current.grade?.id}`;

    if (drafts.some((draft) => draft.key === key)) {
      continue;
    }

    drafts.push({
      key,
      serviceId: current.service?.id,
      campusName: current.service?.campus?.name || "",
      campusAddress: current.service?.campus?.address || "",
      levelId: current.service?.level?.id,
      levelName: current.service?.level?.name || current.level_name_snapshot,
      gradeId: current.grade?.id,
      gradeName: current.grade?.name || current.grade_name_snapshot,
      selected: true,
      sectionCount: current.section_count ?? "",
      studentCount: current.student_count ?? "",
      studentsPerSection: resolveStudentsPerSection({
        sectionCount: current.section_count ?? "",
        totalStudents: current.student_count ?? "",
        populationStudentsPerSection: null,
      }),
      products: itemsByGradeLine.get(String(current.id)) || [],
    });
  }

  return drafts;
}

function getProjectionGroups(projection) {
  const groups = new Map();

  for (const gradeLine of projection?.grades || []) {
    const levelName =
      gradeLine.service?.level?.name
      || gradeLine.level_name_snapshot
      || "Nivel";
    const campusName = gradeLine.service?.campus?.name || "";
    const groupLabel = campusName
      ? `${campusName} · ${levelName}`
      : levelName;

    if (!groups.has(groupLabel)) {
      groups.set(groupLabel, []);
    }

    const items = (projection?.items || []).filter(
      (item) => item.grade_line_id === gradeLine.id,
    );

    const subtotal = items.reduce(
      (sum, item) => sum + Number(item.subtotal || 0),
      0,
    );

    groups.get(groupLabel).push({
      ...gradeLine,
      items,
      subtotal,
    });
  }

  return Array.from(groups.entries());
}

export default function CRMOpportunityProjectionSection({
  opportunityId,
  isClosed = false,
}) {
  const [projectionBase, setProjectionBase] = useState(null);
  const [projection, setProjection] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [successMessage, setSuccessMessage] = useState("");

  const [panelOpen, setPanelOpen] = useState(false);
  const [copyExisting, setCopyExisting] = useState(false);
  const [pendingCommercialLine, setPendingCommercialLine] = useState("");
  const [drafts, setDrafts] = useState([]);
  const [activeServiceId, setActiveServiceId] = useState("");
  const [commercialLine, setCommercialLine] = useState("school_text");
  const [providerOptions, setProviderOptions] = useState([]);
  const [preferredEditorial, setPreferredEditorial] = useState("");
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);
  const [panelError, setPanelError] = useState("");

  const [productTargetKey, setProductTargetKey] = useState("");
  const [productSearch, setProductSearch] = useState("");
  const [productChoices, setProductChoices] = useState([]);
  const [productEditorial, setProductEditorial] = useState("");
  const [productEditorialChoices, setProductEditorialChoices] = useState([]);
  const [productLoading, setProductLoading] = useState(false);
  const [productError, setProductError] = useState("");
  const searchTimerRef = useRef(null);
  const productRequestRef = useRef(0);

  useEffect(() => () => {
    clearTimeout(searchTimerRef.current);
    productRequestRef.current += 1;
  }, []);

  useEffect(() => {
    let ignore = false;

    async function loadProjectionWorkspace() {
      try {
        const [
          baseResult,
          projectionResult,
          providersResult,
        ] = await Promise.allSettled([
          getCRMOpportunityProjectionBase(opportunityId),
          getCRMOpportunityProjection(opportunityId),
          getCRMReferenceProviders(),
        ]);

        if (ignore) {
          return;
        }

        if (baseResult.status === "rejected") {
          throw baseResult.reason;
        }

        if (projectionResult.status === "rejected") {
          throw projectionResult.reason;
        }

        setProjectionBase(baseResult.value);
        setProjection(projectionResult.value);
        setProviderOptions(
          providersResult.status === "fulfilled"
            ? providersResult.value
            : [],
        );
        setLoadError("");
      } catch (error) {
        if (!ignore) {
          setLoadError(
            resolveErrorMessage(
              error,
              "No se pudo cargar la proyección comercial.",
            ),
          );
        }
      } finally {
        if (!ignore) {
          setLoading(false);
        }
      }
    }

    loadProjectionWorkspace();

    return () => {
      ignore = true;
    };
  }, [opportunityId]);

  useEffect(() => {
    if (!panelOpen) {
      return undefined;
    }

    function handleKeyDown(event) {
      if (event.key === "Escape" && !saving) {
        setPanelOpen(false);
      }
    }

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", handleKeyDown);

    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [panelOpen, saving]);

  const levelOptions = useMemo(() => {
    const seen = new Set();
    const options = [];

    for (const draft of drafts) {
      const key = String(draft.serviceId);

      if (seen.has(key)) {
        continue;
      }

      seen.add(key);
      const serviceDrafts = drafts.filter((item) => String(item.serviceId) === key);
      const selectedGrades = serviceDrafts.filter((item) => item.selected);
      options.push({
        serviceId: key,
        label: draft.campusName
          ? `${draft.campusName} · ${draft.levelName}`
          : draft.levelName,
        gradeCount: selectedGrades.length,
        productCount: selectedGrades.reduce((total, item) => total + item.products.length, 0),
      });
    }

    return options;
  }, [drafts]);

  const activeDrafts = useMemo(
    () =>
      drafts.filter(
        (draft) => String(draft.serviceId) === activeServiceId,
      ),
    [activeServiceId, drafts],
  );

  const projectionGroups = useMemo(
    () => getProjectionGroups(projection),
    [projection],
  );
  const selectedGradeCount = drafts.filter((draft) => draft.selected).length;
  const selectedProductCount = drafts
    .filter((draft) => draft.selected)
    .reduce((sum, draft) => sum + draft.products.length, 0);

  const hasReferencePrices = useMemo(
    () =>
      (projection?.items || []).some(
        (item) =>
          Number(item.price_year_snapshot)
          !== Number(projection?.campaign_year_snapshot),
      ),
    [projection],
  );

  const availablePopulationCount = useMemo(
    () => buildDrafts(projectionBase, null).length,
    [projectionBase],
  );

  function openEditor() {
    if (isClosed) {
      return;
    }
    setCopyExisting(false);
    setPendingCommercialLine("");
    prepareEditor(false);
  }

  function prepareEditor(copyPrevious) {
    const nextDrafts = buildDrafts(
      projectionBase,
      copyPrevious ? projection : null,
    );
    const firstServiceId = nextDrafts[0]?.serviceId;
    const existingEditorialIds = new Set(
      nextDrafts
        .flatMap((draft) => draft.products)
        .map((product) => product.editorialId)
        .filter(Boolean),
    );

    setDrafts(nextDrafts);
    setActiveServiceId(firstServiceId ? String(firstServiceId) : "");
    setPreferredEditorial(
      existingEditorialIds.size === 1
        ? String([...existingEditorialIds][0])
        : "",
    );
    setCommercialLine(
      copyPrevious && ["school_text", "reading_plan"].includes(projection?.commercial_line)
        ? projection.commercial_line
        : "school_text",
    );
    setNotes(copyPrevious ? projection?.notes || "" : "");
    setPanelError("");
    setProductTargetKey("");
    setProductChoices([]);
    setProductEditorial("");
    setProductEditorialChoices([]);
    setProductSearch("");
    setProductError("");
    setPendingCommercialLine("");
    setSuccessMessage("");
    setPanelOpen(true);
  }

  function handleCopyExistingChange(checked) {
    setCopyExisting(checked);
    prepareEditor(checked);
  }

  function closeEditor() {
    if (saving) {
      return;
    }

    setPanelOpen(false);
  }

  function resetProductPicker() {
    clearTimeout(searchTimerRef.current);
    productRequestRef.current += 1;
    setProductTargetKey("");
    setProductChoices([]);
    setProductEditorial("");
    setProductEditorialChoices([]);
    setProductSearch("");
    setProductError("");
  }

  function selectService(serviceId) {
    setActiveServiceId(String(serviceId));
    resetProductPicker();
  }

  function updateDraft(key, changes) {
    setDrafts((current) =>
      current.map((draft) =>
        draft.key === key
          ? {
              ...draft,
              ...changes,
            }
          : draft,
      ),
    );
  }

  function toggleAllVisibleGrades() {
    const allSelected =
      activeDrafts.length > 0
      && activeDrafts.every((draft) => draft.selected);

    setDrafts((current) =>
      current.map((draft) =>
        String(draft.serviceId) === activeServiceId
          ? {
              ...draft,
              selected: !allSelected,
            }
          : draft,
      ),
    );
  }

  function handleCommercialLineChange(value) {
    if (value === commercialLine) {
      return;
    }

    const hasSelectedProducts = drafts.some(
      (draft) => draft.products.length > 0,
    );

    if (hasSelectedProducts) {
      setPendingCommercialLine(value);
      return;
    }

    applyCommercialLine(value);
  }

  function applyCommercialLine(value) {
    setCommercialLine(value);
    setPendingCommercialLine("");
    setDrafts((current) =>
      current.map((draft) => ({
        ...draft,
        products: [],
      })),
    );
    resetProductPicker();
    setPanelError("");
  }

  async function loadProductsForDraft(
    draft,
    searchValue = "",
    editorialId = "",
  ) {
    const requestId = ++productRequestRef.current;
    setProductLoading(true);
    setProductError("");

    try {
      const data = await getCRMOpportunityProjectionProducts(
        opportunityId,
        {
          service: draft.serviceId,
          grade: draft.gradeId,
          product_search: searchValue || undefined,
          editorial: editorialId || undefined,
          commercial_line: commercialLine,
        },
      );

      if (requestId === productRequestRef.current) {
        setProductChoices(data?.results || []);
        setProductEditorialChoices(data?.editorials || []);
      }
    } catch (error) {
      if (requestId === productRequestRef.current) {
        setProductChoices([]);
        setProductError(
          resolveErrorMessage(
            error,
            "No se pudieron cargar los productos disponibles.",
          ),
        );
      }
    } finally {
      if (requestId === productRequestRef.current) {
        setProductLoading(false);
      }
    }
  }

  async function openProductPicker(draft) {
    clearTimeout(searchTimerRef.current);
    setProductTargetKey(draft.key);
    setProductSearch("");
    setProductEditorial(preferredEditorial);
    setProductChoices([]);
    setProductEditorialChoices([]);
    setProductError("");
    await loadProductsForDraft(
      draft,
      "",
      preferredEditorial,
    );
  }

  async function handlePreferredEditorialChange(value) {
    clearTimeout(searchTimerRef.current);
    setPreferredEditorial(value);

    if (!productTargetKey) {
      return;
    }

    const draft = drafts.find(
      (item) => item.key === productTargetKey,
    );

    if (!draft) {
      return;
    }

    setProductEditorial(value);
    await loadProductsForDraft(
      draft,
      productSearch.trim(),
      value,
    );
  }

  async function handleProductSearch() {
    clearTimeout(searchTimerRef.current);
    const draft = drafts.find(
      (item) => item.key === productTargetKey,
    );

    if (!draft) {
      return;
    }

    await loadProductsForDraft(
      draft,
      productSearch.trim(),
      productEditorial,
    );
  }

  function handleProductSearchChange(value) {
    setProductSearch(value);
    clearTimeout(searchTimerRef.current);
    productRequestRef.current += 1;
    const draft = drafts.find((item) => item.key === productTargetKey);
    if (!draft) return;
    setProductLoading(true);
    searchTimerRef.current = setTimeout(() => {
      loadProductsForDraft(draft, value.trim(), productEditorial);
    }, 350);
  }

  async function handleEditorialChange(value) {
    clearTimeout(searchTimerRef.current);
    const draft = drafts.find(
      (item) => item.key === productTargetKey,
    );

    setProductEditorial(value);

    if (!draft) {
      return;
    }

    await loadProductsForDraft(
      draft,
      productSearch.trim(),
      value,
    );
  }

  function addProduct(choice) {
    const draft = drafts.find(
      (item) => item.key === productTargetKey,
    );

    if (!draft || !choice.price_available) {
      return;
    }

    if (draft.products.some((product) => product.id === choice.id)) {
      return;
    }

    // Recordar la primera editorial elegida para los siguientes grados.
    // El usuario puede cambiarla después para propuestas mixtas.
    if (!preferredEditorial && choice.editorial?.id) {
      setPreferredEditorial(String(choice.editorial.id));
      setProductEditorial(String(choice.editorial.id));
    }

    updateDraft(draft.key, {
      selected: true,
      products: [
        ...draft.products,
        {
          id: choice.id,
          name: choice.name,
          editorial: choice.editorial?.name || "Editorial",
          editorialId: choice.editorial?.id || null,
          unitPrice: choice.unit_price,
          priceYear: choice.price_year,
          priceCampaign: choice.price_campaign,
          commercialLine: choice.commercial_line,
          priceIsReference: Boolean(choice.price_is_reference),
        },
      ],
    });
  }

  function removeProduct(draftKey, productId) {
    const draft = drafts.find((item) => item.key === draftKey);

    if (!draft) {
      return;
    }

    updateDraft(draftKey, {
      products: draft.products.filter(
        (product) => product.id !== productId,
      ),
    });
  }

  async function saveProjection(event) {
    event.preventDefault();

    const selectedDrafts = drafts.filter((draft) => draft.selected);

    if (selectedDrafts.length === 0) {
      setPanelError(
        "Selecciona al menos un grado para registrar la proyección.",
      );
      return;
    }

    const invalidPopulation = selectedDrafts.find(
      (draft) => {
        const studentCount = calculateProjectedStudents(draft);
        const sectionCount = Number(draft.sectionCount);

        return (
          studentCount < 1
          || (
            draft.sectionCount !== ""
            && (!Number.isInteger(sectionCount) || sectionCount < 1)
          )
        );
      },
    );

    if (invalidPopulation) {
      setPanelError(
        `Revisa la cantidad de alumnos proyectados de ${invalidPopulation.gradeName}.`,
      );
      return;
    }

    const payload = {
      commercial_line: commercialLine,
      grades: selectedDrafts.map((draft) => ({
        service: draft.serviceId,
        grade: draft.gradeId,
        section_count: draft.sectionCount
          ? Number(draft.sectionCount)
          : null,
        student_count: calculateProjectedStudents(draft),
      })),
      items: selectedDrafts.flatMap((draft) =>
        draft.products.map((product) => ({
          service: draft.serviceId,
          grade: draft.gradeId,
          product: product.id,
        })),
      ),
      notes: notes.trim(),
    };

    setSaving(true);
    setPanelError("");

    try {
      const saved = await saveCRMOpportunityProjection(
        opportunityId,
        payload,
      );

      setProjection(saved);
      setPanelOpen(false);
      setSuccessMessage(
        `Proyección v${saved.version} guardada correctamente.`,
      );
    } catch (error) {
      setPanelError(
        resolveErrorMessage(
          error,
          "No se pudo guardar la proyección comercial.",
        ),
      );
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return (
      <section className="rounded-3xl border border-gray-200 bg-white p-5 shadow-sm">
        <p className="text-sm font-bold text-gray-500">
          Cargando proyección comercial...
        </p>
      </section>
    );
  }

  if (loadError) {
    return (
      <section className="rounded-3xl border border-red-200 bg-red-50 p-5 text-red-800">
        <p className="font-black">No se pudo abrir Proyección.</p>
        <p className="mt-2 text-sm leading-6">{loadError}</p>
      </section>
    );
  }

  return (
    <>
      <section className="rounded-3xl border border-gray-200 bg-white p-5 shadow-sm">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
          <div>
            <p className="text-xs font-black uppercase tracking-wide text-red-700">
              Planificación comercial
            </p>
            <h2 className="mt-1 text-xl font-black text-gray-950">
              Proyección de ventas
            </h2>
            <p className="mt-2 max-w-2xl text-sm leading-6 text-gray-500">
              Trabaja por nivel y grado con la población del colegio y
              productos reales del catálogo de la campaña.
            </p>
          </div>

          {!isClosed && availablePopulationCount > 0 ? (
            <button
              type="button"
              onClick={openEditor}
              className="inline-flex shrink-0 items-center justify-center gap-2 self-start rounded-xl bg-red-700 px-4 py-2.5 text-sm font-black text-white transition hover:bg-red-800 sm:self-center"
            >
              <FaPlus />
              Nueva proyección
            </button>
          ) : null}
        </div>

        {isClosed ? (
          <div className="mt-4 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm leading-6 text-amber-900" role="status">
            <p className="font-black">Oportunidad cerrada: proyección en consulta.</p>
            <p className="mt-1">Esta propuesta se conserva como parte del acuerdo registrado. No se pueden crear ni editar proyecciones mientras la oportunidad esté cerrada. Para solicitar cambios después de una adopción, coordina la revisión del acuerdo con la supervisión comercial.</p>
          </div>
        ) : null}

        {successMessage ? (
          <div className="mt-4 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-bold text-emerald-800">
            {successMessage}
          </div>
        ) : null}

        {availablePopulationCount === 0 ? (
          <div className="mt-5 rounded-2xl border border-amber-200 bg-amber-50 p-5">
            <p className="font-black text-amber-900">
              Falta población por grado
            </p>
            <p className="mt-2 text-sm leading-6 text-amber-800">
              Primero registra la población vigente del colegio por
              nivel y grado. La proyección reutilizará esa información
              y evitará volver a escribirla.
            </p>
          </div>
        ) : null}

        {!projection && availablePopulationCount > 0 ? (
          <div className="mt-5 rounded-2xl border border-dashed border-gray-300 bg-gray-50 px-5 py-10 text-center">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-white text-red-700 ring-1 ring-gray-200">
              <FaLayerGroup />
            </div>
            <p className="mt-4 font-black text-gray-950">
              Aún no hay una proyección comercial
            </p>
            <p className="mx-auto mt-2 max-w-xl text-sm leading-6 text-gray-500">
              Selecciona los grados que participarán en la campaña y
              agrega los productos que se proyecta trabajar.
            </p>
          </div>
        ) : null}

        {projection ? (
          <>
            <div className="mt-4 flex items-center gap-2">
              <span className="rounded-full bg-gray-950 px-3 py-1 text-xs font-black text-white">
                {commercialLineLabel(projection.commercial_line)}
              </span>
              <span className="text-xs font-semibold text-gray-500">
                Línea comercial de la versión vigente
              </span>
            </div>

            <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
              <div className="rounded-2xl bg-gray-50 p-4 ring-1 ring-gray-200">
                <p className="text-xs font-bold uppercase tracking-wide text-gray-500">
                  Valor PVP proyectado
                </p>
                <p className="mt-1 text-xl font-black text-gray-950">
                  {formatCurrency(projection.total_amount)}
                </p>
              </div>
              <div className="rounded-2xl bg-gray-50 p-4 ring-1 ring-gray-200">
                <p className="text-xs font-bold uppercase tracking-wide text-gray-500">
                  Alumnos proyectados
                </p>
                <p className="mt-1 text-xl font-black text-gray-950">
                  {projection.total_students || 0}
                </p>
              </div>
              <div className="rounded-2xl bg-gray-50 p-4 ring-1 ring-gray-200">
                <p className="text-xs font-bold uppercase tracking-wide text-gray-500">
                  Editoriales
                </p>
                <p className="mt-1 text-xl font-black text-gray-950">
                  {projection.editorial_totals?.length || 0}
                </p>
              </div>
              <div className="rounded-2xl bg-gray-50 p-4 ring-1 ring-gray-200">
                <p className="text-xs font-bold uppercase tracking-wide text-gray-500">
                  Versión vigente
                </p>
                <p className="mt-1 text-xl font-black text-gray-950">
                  v{projection.version}
                </p>
              </div>
            </div>

            {hasReferencePrices ? (
              <div className="mt-4 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3">
                <p className="text-sm font-black text-amber-900">
                  Proyección con precios referenciales
                </p>
                <p className="mt-1 text-xs leading-5 text-amber-800">
                  Algunos productos usan el último precio anterior disponible.
                  La campaña sigue siendo {projection.campaign_year_snapshot};
                  estos importes sirven para planificación y deberán revisarse
                  cuando se carguen los precios definitivos de la campaña.
                </p>
              </div>
            ) : null}

            {projection.editorial_totals?.length > 0 ? (
              <div className="mt-4 flex flex-wrap gap-2">
                {projection.editorial_totals.map((item) => (
                  <div
                    key={item.editorial}
                    className="rounded-xl border border-gray-200 bg-white px-3 py-2 text-sm"
                  >
                    <span className="font-bold text-gray-500">
                      {item.editorial}
                    </span>
                    <span className="ml-2 font-black text-gray-950">
                      {formatCurrency(item.amount)}
                    </span>
                  </div>
                ))}
              </div>
            ) : null}

            <div className="mt-5 space-y-4">
              {projectionGroups.map(([levelName, gradeLines]) => (
                <div
                  key={levelName}
                  className="overflow-hidden rounded-2xl border border-gray-200"
                >
                  <div className="flex items-center gap-2 bg-gray-950 px-4 py-3 text-white">
                    <FaLayerGroup className="text-red-300" />
                    <h3 className="font-black">{levelName}</h3>
                  </div>

                  <div className="divide-y divide-gray-200">
                    {gradeLines.map((gradeLine) => (
                      <div
                        key={gradeLine.id}
                        className="grid gap-3 px-4 py-4 md:grid-cols-4 md:items-center"
                      >
                        <div>
                          <p className="font-black text-gray-950">
                            {gradeLine.grade?.name
                              || gradeLine.grade_name_snapshot}
                          </p>
                          <p className="mt-1 text-xs text-gray-500">
                            {gradeLine.section_count
                              ? `${gradeLine.section_count} sección(es)`
                              : "Secciones no indicadas"}
                          </p>
                        </div>

                        <div className="text-sm">
                          <p className="font-bold text-gray-500">Alumnos</p>
                          <p className="mt-1 font-black text-gray-950">
                            {gradeLine.student_count}
                          </p>
                        </div>

                        <div className="text-sm">
                          <p className="font-bold text-gray-500">Productos</p>
                          <p className="mt-1 font-black text-gray-950">
                            {gradeLine.items.length}
                          </p>
                        </div>

                        <div className="text-sm md:text-right">
                          <p className="font-bold text-gray-500">
                            Proyección
                          </p>
                          <p className="mt-1 font-black text-gray-950">
                            {formatCurrency(gradeLine.subtotal)}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>

            {projection.notes ? (
              <div className="mt-4 rounded-2xl bg-gray-50 p-4 text-sm leading-6 text-gray-600 ring-1 ring-gray-200">
                <strong className="text-gray-950">Observaciones: </strong>
                {projection.notes}
              </div>
            ) : null}
          </>
        ) : null}
      </section>

      {panelOpen ? (
        <div className="fixed inset-0 z-50 flex justify-end bg-gray-950/55 backdrop-blur-sm">
          <button
            type="button"
            aria-label="Cerrar proyección"
            className="absolute inset-0 cursor-default"
            onClick={closeEditor}
          />

          <div className="relative z-10 flex h-full w-full max-w-4xl flex-col bg-white shadow-2xl">
            <div className="flex items-start justify-between gap-4 border-b border-gray-200 px-5 py-4 sm:px-6">
              <div>
                <p className="text-xs font-black uppercase tracking-wide text-red-700">
                  CRM comercial
                </p>
                <h2 className="mt-1 text-2xl font-black text-gray-950">
                  Nueva proyección
                </h2>
                <p className="mt-1 text-sm text-gray-500">
                  {projectionBase?.campaign?.name || "Campaña comercial"}
                </p>
              </div>

              <button
                type="button"
                onClick={closeEditor}
                className="flex h-10 w-10 items-center justify-center rounded-xl border border-gray-200 text-gray-500 transition hover:bg-gray-50 hover:text-gray-950"
                aria-label="Cerrar"
              >
                <FaTimes />
              </button>
            </div>

            <form
              onSubmit={saveProjection}
              className="flex min-h-0 flex-1 flex-col"
            >
              <div className="min-h-0 flex-1 overflow-y-auto px-5 py-5 sm:px-6">
                {projection ? (
                  <label className="mb-4 flex cursor-pointer items-start gap-3 rounded-2xl border border-gray-200 bg-gray-50 p-4">
                    <input
                      type="checkbox"
                      checked={copyExisting}
                      onChange={(event) => handleCopyExistingChange(event.target.checked)}
                      className="mt-1 size-4 accent-red-700"
                    />
                    <span>
                      <span className="block text-sm font-black text-gray-900">
                        Usar los libros de la proyección anterior como punto de partida
                      </span>
                      <span className="mt-1 block text-xs leading-5 text-gray-600">
                        Desmarcado: empiezas sin libros anteriores. Marcado: copias los grados y libros para ajustarlos. En ambos casos se crea una nueva versión y se conserva el historial.
                      </span>
                    </span>
                  </label>
                ) : null}
                {panelError ? (
                  <div className="mb-4 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-bold text-red-800">
                    {panelError}
                  </div>
                ) : null}

                <div className="mb-4 rounded-2xl border border-gray-200 bg-white p-4">
                  <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
                    <div>
                      <p className="text-xs font-black uppercase tracking-wide text-red-700">
                        Línea comercial
                      </p>
                      <p className="mt-1 text-sm font-black text-gray-950">
                        Define qué tipo de propuesta estás proyectando.
                      </p>
                      <p className="mt-1 text-xs leading-5 text-gray-500">
                        El catálogo se filtrará para evitar mezclar Texto escolar
                        con Plan lector. Si cambias la línea, se generará una
                        nueva versión al guardar.
                      </p>
                    </div>

                    <select
                      value={commercialLine}
                      onChange={(event) =>
                        handleCommercialLineChange(event.target.value)
                      }
                      className="w-full rounded-xl border border-gray-300 bg-white px-3 py-2.5 text-sm font-black text-gray-950 outline-none transition focus:border-red-500 focus:ring-2 focus:ring-red-100 sm:w-48"
                    >
                      {COMMERCIAL_LINES.map((line) => (
                        <option key={line.value} value={line.value}>
                          {line.label}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {pendingCommercialLine ? (
                  <div className="mb-4 rounded-2xl border border-amber-300 bg-amber-50 p-4" role="alert">
                    <p className="text-sm font-black text-amber-950">
                      ¿Cambiar la línea comercial?
                    </p>
                    <p className="mt-1 text-xs leading-5 text-amber-900">
                      Se quitarán los libros que seleccionaste en este formulario. La versión guardada anteriormente no se modificará.
                    </p>
                    <div className="mt-3 flex flex-wrap gap-2">
                      <button type="button" onClick={() => setPendingCommercialLine("")}
                        className="rounded-xl border border-amber-300 bg-white px-4 py-2 text-xs font-bold text-amber-900">
                        Conservar selección
                      </button>
                      <button type="button" onClick={() => applyCommercialLine(pendingCommercialLine)}
                        className="rounded-xl bg-gray-950 px-4 py-2 text-xs font-bold text-white">
                        Cambiar línea y quitar libros
                      </button>
                    </div>
                  </div>
                ) : null}

                <div className="rounded-2xl border border-gray-200 bg-gray-50 px-4 py-3">
                  <div className="flex items-center gap-3">
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white text-red-700 ring-1 ring-gray-200">
                      <FaUsers />
                    </div>
                    <div className="min-w-0">
                      <p className="font-black text-gray-950">
                        Base de población del colegio
                      </p>
                      <p className="mt-0.5 text-xs leading-5 text-gray-500">
                        Ajusta alumnos y secciones solo para esta proyección.
                        La población histórica del colegio no se modifica.
                      </p>
                    </div>
                  </div>
                </div>

                <div role="status" className="mt-4 rounded-2xl border border-blue-200 bg-blue-50 px-4 py-3">
                  <p className="text-sm font-black text-blue-950">
                    Proyección conjunta · {selectedGradeCount} grados · {selectedProductCount} productos
                  </p>
                  <p className="mt-1 text-xs leading-5 text-blue-900">
                    Puedes trabajar Inicial, Primaria o ambos. Cambiar de nivel
                    solo cambia lo que estás viendo: los grados y libros seleccionados
                    en otros niveles permanecen y se guardan juntos.
                  </p>
                </div>
                <div className="mt-4 grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_18rem]">
                  <div>
                    <p className="text-xs font-black uppercase tracking-wide text-gray-500">
                      Nivel educativo
                    </p>
                    <div className="mt-2 flex flex-wrap items-center gap-2">
                      {levelOptions.map((option) => (
                        <button
                          key={option.serviceId}
                          type="button"
                          onClick={() => selectService(option.serviceId)}
                          className={`min-w-32 shrink-0 rounded-xl px-5 py-3 text-center text-sm font-black transition ${
                            activeServiceId === option.serviceId
                              ? "bg-gray-950 text-white shadow-sm"
                              : "bg-gray-100 text-gray-600 hover:bg-gray-200"
                          }`}
                        >
                          <span className="block">{option.label}</span>
                          <span className={`mt-1 block text-xs font-semibold ${
                            activeServiceId === option.serviceId ? "text-gray-300" : "text-gray-500"
                          }`}>
                            {option.gradeCount} grados · {option.productCount} libros
                          </span>
                        </button>
                      ))}
                    </div>
                  </div>

                  <label className="text-sm font-bold text-gray-700">
                    Editorial preferida
                    <select
                      value={preferredEditorial}
                      onChange={(event) =>
                        handlePreferredEditorialChange(event.target.value)
                      }
                      className="mt-1.5 w-full rounded-xl border border-gray-200 bg-white px-3 py-2.5 font-semibold text-gray-950 outline-none transition focus:border-red-400 focus:ring-2 focus:ring-red-100"
                    >
                      <option value="">Todas las editoriales</option>
                      {providerOptions.map((provider) => (
                        <option key={provider.id} value={provider.id}>
                          {provider.name}
                        </option>
                      ))}
                    </select>
                    <span className="mt-1 block text-xs font-normal leading-5 text-gray-500">
                      Se aplicará automáticamente al buscar productos de cada grado.
                    </span>
                  </label>
                </div>

                <div className="mt-4 overflow-hidden rounded-2xl border border-gray-200 bg-white">
                  <div className="flex flex-col justify-between gap-3 border-b border-gray-200 bg-gray-50 px-4 py-3 sm:flex-row sm:items-center">
                    <div>
                      <p className="font-black text-gray-950">
                        Grados de{" "}
                        {activeDrafts[0]
                          ? activeDrafts[0].campusName
                            ? `${activeDrafts[0].campusName} · ${activeDrafts[0].levelName}`
                            : activeDrafts[0].levelName
                          : "este nivel"}
                      </p>
                      <p className="mt-0.5 text-xs leading-5 text-gray-500">
                        Selecciona varios grados y trabaja producto por producto sin cambiar de pantalla.
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={toggleAllVisibleGrades}
                      className="shrink-0 rounded-xl border border-gray-200 bg-white px-3 py-2 text-xs font-black text-gray-700 transition hover:bg-gray-100"
                    >
                      {activeDrafts.length > 0
                        && activeDrafts.every((draft) => draft.selected)
                        ? "Quitar todos"
                        : "Seleccionar todos"}
                    </button>
                  </div>

                  <div className="divide-y divide-gray-200">
                    {activeDrafts.map((draft) => (
                      <article
                        key={draft.key}
                        className={`p-4 transition ${
                          draft.selected ? "bg-white" : "bg-gray-50/70"
                        }`}
                      >
                        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
                          <label className="flex items-center gap-3">
                            <input
                              type="checkbox"
                              checked={draft.selected}
                              onChange={(event) =>
                                updateDraft(draft.key, {
                                  selected: event.target.checked,
                                })
                              }
                              className="h-4 w-4 accent-red-700"
                            />
                            <span>
                              <span className="block text-base font-black text-gray-950">
                                {draft.gradeName}
                              </span>
                              <span className="mt-0.5 block text-xs text-gray-500">
                                Proyección actual: {calculateProjectedStudents(draft)} alumnos
                              </span>
                            </span>
                          </label>

                          {draft.selected ? (
                            <button
                              type="button"
                              onClick={() => openProductPicker(draft)}
                              className="inline-flex items-center justify-center gap-2 rounded-xl bg-gray-950 px-3 py-2 text-xs font-black text-white transition hover:bg-gray-800"
                            >
                              <FaPlus />
                              Buscar producto
                            </button>
                          ) : null}
                        </div>

                        {draft.selected ? (
                          <>
                            <div className="mt-4 grid gap-3 sm:grid-cols-3">
                              <label className="text-sm font-bold text-gray-700">
                                Secciones
                                <input
                                  type="number"
                                  min="1"
                                  value={draft.sectionCount}
                                  onChange={(event) =>
                                    updateDraft(draft.key, {
                                      sectionCount: event.target.value,
                                    })
                                  }
                                  className="mt-1.5 w-full rounded-xl border border-gray-200 bg-white px-3 py-2.5 font-semibold text-gray-950 outline-none transition focus:border-red-400 focus:ring-2 focus:ring-red-100"
                                />
                              </label>

                              <label className="text-sm font-bold text-gray-700">
                                Alumnos proyectados
                                <input
                                  type="number"
                                  min="1"
                                  value={draft.studentCount}
                                  onChange={(event) =>
                                    updateDraft(draft.key, {
                                      studentCount: event.target.value,
                                    })
                                  }
                                  className="mt-1.5 w-full rounded-xl border border-gray-200 bg-white px-3 py-2.5 font-semibold text-gray-950 outline-none transition focus:border-red-400 focus:ring-2 focus:ring-red-100"
                                />
                              </label>

                              <div className="rounded-xl border border-gray-200 bg-gray-50 px-3 py-2.5">
                                <p className="text-sm font-bold text-gray-700">
                                  Productos
                                </p>
                                <p className="mt-1.5 text-lg font-black text-gray-950">
                                  {draft.products.length}
                                </p>
                              </div>
                            </div>

                            <p className="mt-2 text-xs leading-5 text-gray-500">
                              Puedes ajustar los alumnos solo para esta proyección. La población institucional del colegio no se modifica y la cantidad de cada producto seguirá este total.
                            </p>

                            {draft.products.length > 0 ? (
                              <div className="mt-4 space-y-2">
                                {draft.products.map((product) => (
                                  <div
                                    key={product.id}
                                    className="grid gap-3 rounded-xl border border-gray-200 bg-gray-50 p-3 sm:grid-cols-12 sm:items-center"
                                  >
                                    <div className="min-w-0 sm:col-span-8">
                                      <p className="truncate text-sm font-black text-gray-950">
                                        {product.name}
                                      </p>
                                      <p className="mt-1 text-xs text-gray-500">
                                        {product.editorial}
                                        {" · "}
                                        {formatCurrency(product.unitPrice)}
                                        {product.priceYear
                                          ? ` · ${product.priceIsReference ? "Referencial " : ""}${product.priceYear}`
                                          : ""}
                                      </p>
                                    </div>

                                    <div className="text-xs font-bold text-gray-500 sm:col-span-3">
                                      Cantidad
                                      <div className="mt-1 rounded-lg border border-gray-200 bg-white px-2.5 py-2 font-black text-gray-950">
                                        {calculateProjectedStudents(draft)}
                                      </div>
                                    </div>

                                    <button
                                      type="button"
                                      onClick={() =>
                                        removeProduct(
                                          draft.key,
                                          product.id,
                                        )
                                      }
                                      className="flex h-10 w-10 items-center justify-center rounded-lg text-gray-400 transition hover:bg-red-50 hover:text-red-700 sm:col-span-1"
                                      aria-label="Quitar producto"
                                    >
                                      <FaTrashAlt />
                                    </button>
                                  </div>
                                ))}
                              </div>
                            ) : (
                              <div className="mt-4 rounded-xl border border-dashed border-gray-300 bg-gray-50 px-4 py-3 text-sm text-gray-500">
                                Selecciona el producto que se trabajará en este grado.
                              </div>
                            )}

                            {productTargetKey === draft.key ? (
                              <div className="mt-4 rounded-2xl border border-gray-200 bg-gray-50 p-4">
                                <div className="flex items-start justify-between gap-3">
                                  <div>
                                    <p className="text-xs font-black uppercase tracking-wide text-red-700">
                                      Catálogo disponible
                                    </p>
                                    <h3 className="mt-1 font-black text-gray-950">
                                      Productos para {draft.gradeName}
                                    </h3>
                                    <p className="mt-1 text-xs font-bold text-gray-500">
                                      {commercialLineLabel(commercialLine)}
                                      {preferredEditorial
                                        ? " · editorial preferida aplicada"
                                        : ""}
                                    </p>
                                  </div>

                                  <button
                                    type="button"
                                    onClick={resetProductPicker}
                                    className="rounded-lg border border-gray-200 bg-white px-3 py-2 text-xs font-black text-gray-600"
                                  >
                                    Cerrar
                                  </button>
                                </div>

                                <p className="mt-3 text-xs text-gray-600">Busca por nombre, área o serie. Los resultados se actualizan mientras escribes.</p>
                                <div className="mt-2 grid gap-2 sm:grid-cols-2">
                                  <select
                                    value={productEditorial}
                                    onChange={(event) =>
                                      handleEditorialChange(event.target.value)
                                    }
                                    className="rounded-xl border border-gray-200 bg-white px-3 py-2.5 text-sm font-semibold text-gray-950 outline-none focus:border-red-400 focus:ring-2 focus:ring-red-100"
                                  >
                                    <option value="">Todas las editoriales</option>
                                    {productEditorialChoices.map((editorial) => (
                                      <option
                                        key={editorial.id}
                                        value={editorial.id}
                                      >
                                        {editorial.name}
                                      </option>
                                    ))}
                                  </select>

                                  <input
                                    type="search"
                                    value={productSearch}
                                    onChange={(event) =>
                                      handleProductSearchChange(event.target.value)
                                    }
                                    onKeyDown={(event) => {
                                      if (event.key === "Enter") {
                                        event.preventDefault();
                                        handleProductSearch();
                                      }
                                    }}
                                    aria-label={`Buscar libros para ${draft.gradeName}`}
                                    placeholder="Escribe el nombre, área o serie..."
                                    className="min-w-0 rounded-xl border border-gray-200 bg-white px-3 py-2.5 text-sm font-semibold text-gray-950 outline-none focus:border-red-400 focus:ring-2 focus:ring-red-100"
                                  />

                                </div>

                                {!productLoading && !productError ? (
                                  <p className="mt-3 text-xs font-semibold text-gray-600" role="status">
                                    {productChoices.length} producto(s) disponible(s) para {draft.gradeName}.
                                  </p>
                                ) : null}

                                {productChoices.some(
                                  (choice) => choice.price_is_reference,
                                ) ? (
                                  <div className="mt-3 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs leading-5 text-amber-800">
                                    Estos productos usan el último precio anterior disponible como referencia para planificar la campaña {projectionBase?.campaign?.year}.
                                  </div>
                                ) : null}

                                {productError ? (
                                  <p className="mt-3 text-sm font-bold text-red-700">
                                    {productError}
                                  </p>
                                ) : null}

                                {productLoading ? (
                                  <p className="mt-4 text-sm font-bold text-gray-500" role="status">
                                    Buscando productos...
                                  </p>
                                ) : (
                                  <div className="mt-4 max-h-64 space-y-2 overflow-y-auto">
                                    {productChoices.map((choice) => {
                                      const alreadyAdded =
                                        draft.products.some(
                                          (product) => product.id === choice.id,
                                        );

                                      return (
                                        <div
                                          key={choice.id}
                                          className="flex flex-col justify-between gap-3 rounded-xl border border-gray-200 bg-white p-3 sm:flex-row sm:items-center"
                                        >
                                          <div className="min-w-0">
                                            <div className="flex items-start gap-2">
                                              <FaBook className="mt-1 shrink-0 text-red-700" />
                                              <div className="min-w-0">
                                                <p className="font-black text-gray-950">
                                                  {choice.name}
                                                </p>
                                                <p className="mt-1 text-xs text-gray-500">
                                                  {choice.editorial?.name || "Editorial"}
                                                  {choice.area?.name
                                                    ? ` · ${choice.area.name}`
                                                    : ""}
                                                  {" · "}
                                                  {choice.price_available
                                                    ? formatCurrency(choice.unit_price)
                                                    : "Sin precio disponible"}
                                                  {choice.price_year
                                                    ? ` · ${choice.price_is_reference ? "Referencial " : ""}${choice.price_year}`
                                                    : ""}
                                                </p>
                                                {!choice.price_available ? (
                                                  <p className="mt-1 text-xs font-bold text-amber-700">
                                                    {choice.price_message
                                                      || "Completa el precio del catálogo para usar este producto."}
                                                  </p>
                                                ) : null}
                                              </div>
                                            </div>
                                          </div>

                                          <button
                                            type="button"
                                            disabled={
                                              alreadyAdded || !choice.price_available
                                            }
                                            onClick={() => addProduct(choice)}
                                            className={`shrink-0 rounded-xl px-3 py-2 text-xs font-black transition ${
                                              alreadyAdded || !choice.price_available
                                                ? "cursor-not-allowed bg-gray-100 text-gray-400"
                                                : "bg-red-700 text-white hover:bg-red-800"
                                            }`}
                                          >
                                            {alreadyAdded
                                              ? "Agregado"
                                              : choice.price_available
                                                ? "Agregar"
                                                : "Falta precio"}
                                          </button>
                                        </div>
                                      );
                                    })}

                                    {!productLoading
                                      && productChoices.length === 0
                                      && !productError ? (
                                        <div className="rounded-xl border border-dashed border-gray-300 bg-white px-4 py-6 text-center text-sm text-gray-500">
                                          No hay productos clasificados en esta línea comercial que coincidan con el grado, editorial y búsqueda.
                                        </div>
                                      ) : null}
                                  </div>
                                )}
                              </div>
                            ) : null}
                          </>
                        ) : (
                          <p className="mt-3 text-sm text-gray-500">
                            Este grado no forma parte de la proyección.
                          </p>
                        )}
                      </article>
                    ))}
                  </div>
                </div>

                <label className="mt-5 block text-sm font-bold text-gray-700">
                  Observaciones
                  <textarea
                    rows="3"
                    value={notes}
                    onChange={(event) => setNotes(event.target.value)}
                    placeholder="Acuerdos o criterios usados para esta proyección..."
                    className="mt-1.5 w-full rounded-xl border border-gray-200 bg-white px-3 py-2.5 font-normal text-gray-950 outline-none transition focus:border-red-400 focus:ring-2 focus:ring-red-100"
                  />
                </label>
              </div>

              <div className="flex flex-col-reverse gap-2 border-t border-gray-200 bg-white px-5 py-4 sm:flex-row sm:justify-end sm:px-6">
                <button
                  type="button"
                  onClick={closeEditor}
                  disabled={saving}
                  className="rounded-xl border border-gray-200 bg-white px-4 py-2.5 text-sm font-black text-gray-700 transition hover:bg-gray-50 disabled:opacity-60"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-red-700 px-4 py-2.5 text-sm font-black text-white transition hover:bg-red-800 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  <FaSave />
                  {saving ? "Guardando..." : "Guardar proyección completa"}
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}
    </>
  );
}
