import { useEffect, useState } from "react";
import {
  FaAddressBook,
  FaBars,
  FaBell,
  FaCalendarAlt,
  FaBookOpen,
  FaBoxOpen,
  FaBriefcase,
  FaBullseye,
  FaChartLine,
  FaChevronDown,
  FaClipboardList,
  FaComments,
  FaFileExcel,
  FaLayerGroup,
  FaMapMarkerAlt,
  FaSchool,
  FaStar,
  FaSun,
  FaTags,
  FaTasks,
  FaThLarge,
  FaTimes,
  FaUserCheck,
  FaUsers,
} from "react-icons/fa";
import { Link, NavLink, Outlet, useLocation, useNavigate } from "react-router";
import { useAuth } from "../hooks/useAuth";
import NotificationBell from "../components/admin/NotificationBell";
import TodoSidebarLists from "../components/admin/workspace/todo/TodoSidebarLists";
import {
  ADMIN_ONLY_ROLES,
  DASHBOARD_ROLES,
  getDefaultAdminPath,
  getPrimaryRole,
  userHasPermission,
  userHasRole,
} from "../utils/adminAccess";

import logoBookExpress from "../assets/brand/logo-book-express-negro-recortado.png";

const NAV_SECTIONS = [
  {
    type: "group",
    label: "Gestión web",
    icon: <FaLayerGroup />,
    children: [
      {
        label: "Dashboard",
        to: "/admin/dashboard",
        icon: <FaThLarge />,
        roles: DASHBOARD_ROLES,
      },
      {
        label: "Productos",
        to: "/admin/productos",
        icon: <FaBoxOpen />,
        permissions: ["catalog.view_catalog"],
      },
      {
        label: "Precios",
        to: "/admin/precios",
        icon: <FaTags />,
        permissions: ["catalog.view_prices"],
      },
      {
        label: "Editoriales",
        to: "/admin/proveedores",
        icon: <FaBookOpen />,
        permissions: ["catalog.manage_catalog"],
      },
      {
        label: "Clasificaciones",
        to: "/admin/clasificaciones",
        icon: <FaLayerGroup />,
        permissions: ["catalog.manage_catalog"],
      },
      {
        label: "Solicitudes",
        to: "/admin/solicitudes",
        icon: <FaComments />,
        permissions: ["inquiries.view_inquiries"],
      },
      {
        label: "Importaciones Excel",
        to: "/admin/importaciones",
        icon: <FaFileExcel />,
        permissions: ["catalog.manage_imports"],
      },
    ],
  },
  {
    type: "group",
    label: "Seguridad y accesos",
    icon: <FaUsers />,
    children: [
      {
        label: "Roles y permisos",
        to: "/admin/roles-permisos",
        icon: <FaUsers />,
        roles: ADMIN_ONLY_ROLES,
      },
      {
        label: "Usuarios",
        to: "/admin/usuarios",
        icon: <FaUsers />,
        roles: ADMIN_ONLY_ROLES,
      },
    ],
  },
  {
    type: "group",
    label: "ToDo",
    icon: <FaTasks />,
    permissions: ["workspaces.use_workspace"],
    children: [
      {
        label: "Mi día",
        to: "/admin/workspace",
        icon: <FaSun />,
        permissions: ["workspaces.use_workspace"],
      },
      {
        label: "Importantes",
        to: "/admin/workspace/important",
        icon: <FaStar />,
        permissions: ["workspaces.use_workspace"],
      },
      {
        label: "Planificadas",
        to: "/admin/workspace/planned",
        icon: <FaCalendarAlt />,
        permissions: ["workspaces.use_workspace"],
      },
      {
        label: "Asignadas a mí",
        to: "/admin/workspace/assigned",
        icon: <FaUserCheck />,
        permissions: ["workspaces.use_workspace"],
      },
      {
        label: "Todas las tareas",
        to: "/admin/workspace/all",
        icon: <FaTasks />,
        permissions: ["workspaces.use_workspace"],
      },
      {
        type: "todo-task-lists",
        permissions: ["workspaces.use_workspace"],
      },
      {
        label: "Recordatorios",
        to: "/admin/workspace/reminders",
        icon: <FaBell />,
        permissions: ["workspaces.use_workspace"],
      },
      {
        label: "Calendario",
        to: "/admin/workspace/calendar",
        icon: <FaBookOpen />,
        permissions: ["workspaces.use_workspace"],
      },
      {
        label: "Equipos de trabajo",
        to: "/admin/workspace/groups",
        icon: <FaUsers />,
        permissions: ["workspaces.use_workspace"],
      },
    ],
  },
  {
    type: "group",
    label: "ERP",
    icon: <FaBoxOpen />,
    permissions: ["purchasing.view_purchasing", "warehouse.view_receiving", "warehouse.view_warehouse_locations"],
    children: [
      {
        type: "subgroup",
        label: "Compras",
        icon: <FaClipboardList />,
        basePath: "/admin/erp/compras/",
        permissions: ["purchasing.view_purchasing"],
        children: [
          {
            label: "Pedidos a Editoriales",
            to: "/admin/erp/compras/pedidos",
            icon: <FaClipboardList />,
            permissions: ["purchasing.view_purchasing"],
          },
        ],
      },
      {
        type: "subgroup",
        label: "Almacén",
        icon: <FaBoxOpen />,
        basePath: "/admin/erp/almacen/",
        permissions: ["warehouse.view_receiving", "warehouse.view_warehouse_locations", "warehouse.view_internal_stock_requests"],
        children: [
          {
            label: "Recepción de mercadería",
            to: "/admin/erp/almacen/recepciones",
            icon: <FaClipboardList />,
            permissions: ["warehouse.view_receiving"],
          },
          {
            label: "Inventario",
            to: "/admin/erp/almacen/inventario",
            icon: <FaBoxOpen />,
            permissions: ["warehouse.view_receiving"],
          },
          {
            label: "Existencias por almacén",
            to: "/admin/erp/almacen/stock-por-almacen",
            icon: <FaBoxOpen />,
            permissions: ["warehouse.view_receiving"],
          },
          {
            label: "Ubicaciones y ferias",
            to: "/admin/erp/almacen/ubicaciones",
            icon: <FaMapMarkerAlt />,
            permissions: ["warehouse.view_warehouse_locations"],
          },
          {
            label: "Solicitudes de mercadería",
            to: "/admin/erp/almacen/solicitudes",
            icon: <FaClipboardList />,
            permissions: ["warehouse.view_internal_stock_requests"],
          },
          {
            label: "Movimientos",
            to: "/admin/erp/almacen/traslados",
            icon: <FaMapMarkerAlt />,
            permissions: ["warehouse.view_receiving"],
          },
        ],
      },
    ],
  },
  {
    type: "group",
    label: "CRM",
    icon: <FaBriefcase />,
    permissions: ["crm.view_crm"],
    children: [
      {
        label: "Resumen",
        to: "/admin/crm",
        icon: <FaChartLine />,
        permissions: ["crm.view_crm"],
      },
      {
        label: "Reportes",
        to: "/admin/crm/reportes",
        icon: <FaClipboardList />,
        permissions: ["crm.supervise_crm"],
      },
      {
        label: "Contactos",
        to: "/admin/crm/contactos",
        icon: <FaAddressBook />,
        permissions: ["crm.view_crm"],
      },
      {
        label: "Colegios",
        to: "/admin/crm/colegios",
        icon: <FaSchool />,
        permissions: ["crm.view_crm"],
      },
      {
        label: "Equipos comerciales",
        to: "/admin/crm/equipos",
        icon: <FaUsers />,
        permissions: ["crm.assign_schools"],
      },
      {
        label: "Campañas",
        to: "/admin/crm/campanas",
        icon: <FaCalendarAlt />,
        permissions: ["crm.manage_campaigns"],
      },
      {
        label: "Oportunidades",
        to: "/admin/crm/oportunidades",
        icon: <FaBullseye />,
        permissions: ["crm.view_crm"],
      },
    ],
  },
];

function userCanSeeEntry(user, entry) {
  if (user?.is_superuser) return true;

  if (entry.permissions?.length) {
    return userHasPermission(user, entry.permissions);
  }

  if (entry.roles?.length) {
    return userHasRole(user, entry.roles);
  }

  return false;
}

function sectionIsActive(section, pathname) {
  if (section.type !== "group") return false;

  // Nested ToDo and CRM screens, including task drawers and detail routes,
  // belong to their parent sidebar group.
  if (section.label === "ToDo") {
    return pathname === "/admin/workspace"
      || pathname.startsWith("/admin/workspace/");
  }
  if (section.label === "ERP") {
    return pathname.startsWith("/admin/erp/");
  }
  if (section.label === "CRM") {
    return pathname === "/admin/crm"
      || pathname.startsWith("/admin/crm/");
  }

  return section.children.some((item) => {
    if (item.type === "todo-task-lists") {
      return pathname.startsWith("/admin/workspace/lists");
    }

    if (!item.to) {
      return false;
    }

    if (
      item.to === "/admin/workspace"
      || item.to === "/admin/dashboard"
      || item.to === "/admin/crm"
    ) {
      return pathname === item.to;
    }

    return pathname.startsWith(item.to);
  });
}

function childNavClass({ isActive }) {
  return isActive
    ? "flex items-center gap-3 rounded-xl bg-white px-4 py-2.5 text-sm font-black text-gray-950 shadow-sm"
    : "flex items-center gap-3 rounded-xl px-4 py-2.5 text-sm font-bold text-gray-400 transition hover:bg-white/10 hover:text-white";
}

function SidebarContent({
  location,
  openSection,
  user,
  onCloseMenu,
  onToggleSection,
}) {
  const visibleSections = NAV_SECTIONS.filter((section) =>
    section.children.some((item) => userCanSeeEntry(user, item)),
  );

  return (
    <div className="flex h-full flex-col">
      <div className="border-b border-white/10 px-5 py-5">
        <div className="flex items-start justify-between gap-4">
          <Link
            className="block"
            to={getDefaultAdminPath(user)}
            onClick={onCloseMenu}
          >
            <img
              alt="Book Express"
              className="h-14 w-auto object-contain"
              src={logoBookExpress}
            />
            <p className="mt-3 text-xs font-semibold text-gray-400">
              Panel administrativo
            </p>
          </Link>

          <button
            aria-label="Cerrar menú"
            className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/10 text-white transition hover:bg-white/20 lg:hidden"
            type="button"
            onClick={onCloseMenu}
          >
            <FaTimes />
          </button>
        </div>
      </div>

      <nav className="flex-1 space-y-3 overflow-y-auto px-4 py-5">
        {visibleSections.map((section) => {
          const isOpen = openSection === section.label;
          // Highlight the group the user chose to expand; otherwise
          // highlight the group containing the current page.
          const isActive = isOpen
            || (openSection === null && sectionIsActive(section, location.pathname));
          const visibleChildren = section.children.filter((item) =>
            userCanSeeEntry(user, item),
          );

          if (visibleChildren.length === 0) return null;

          return (
            <div key={section.label} className="space-y-2">
              <button
                className={`flex w-full items-center justify-between rounded-2xl px-4 py-3 text-left text-sm font-black transition ${
                  isActive
                    ? "bg-red-700 text-white shadow-sm"
                    : "text-gray-300 hover:bg-white/10 hover:text-white"
                }`}
                type="button"
                onClick={() => onToggleSection(section.label)}
              >
                <span className="flex items-center gap-3">
                  <span className="text-sm">{section.icon}</span>
                  <span>{section.label}</span>
                </span>

                <FaChevronDown
                  className={`text-xs transition ${
                    isOpen ? "rotate-180" : "rotate-0"
                  }`}
                />
              </button>

              <div
                className={`grid transition-all duration-300 ${
                  isOpen
                    ? "grid-rows-[1fr] opacity-100"
                    : "grid-rows-[0fr] opacity-0"
                }`}
              >
                <div className="overflow-hidden">
                  <div className="ml-4 space-y-1 border-l border-white/10 pl-3">
                    {visibleChildren.map((item) => {
                      if (item.type === "todo-task-lists") {
                        return (
                          <TodoSidebarLists
                            key="todo-task-lists"
                            onNavigate={onCloseMenu}
                          />
                        );
                      }

                      if (item.type === "subgroup") {
                        const desplegado = location.pathname.startsWith(item.basePath);
                        return (
                          <details key={`${item.label}-${desplegado}`} defaultOpen={desplegado}
                            className="rounded-xl border border-white/10 bg-white/5">
                            <summary className="flex cursor-pointer items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-bold text-gray-200 hover:bg-white/10">
                              <span className="text-sm">{item.icon}</span>
                              <span>{item.label}</span>
                            </summary>
                            <div className="space-y-1 border-l border-white/10 py-1 pl-3">
                              {item.children.filter((subitem) => userCanSeeEntry(user, subitem))
                                .map((subitem) => (
                                  <NavLink key={subitem.to} to={subitem.to}
                                    className={childNavClass} onClick={onCloseMenu}>
                                    <span className="text-xs">{subitem.icon}</span>
                                    <span>{subitem.label}</span>
                                  </NavLink>
                                ))}
                            </div>
                          </details>
                        );
                      }

                      return (
                        <NavLink
                          key={item.to}
                          className={childNavClass}
                          end={
                            item.to === "/admin/workspace"
                            || item.to === "/admin/dashboard"
                            || item.to === "/admin/crm"
                          }
                          to={item.to}
                          onClick={onCloseMenu}
                        >
                          <span className="text-xs">{item.icon}</span>
                          <span>{item.label}</span>
                        </NavLink>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>
          );
        })}
      </nav>

      <div className="border-t border-white/10 bg-gray-950 p-4">
        <p className="text-xs font-semibold uppercase tracking-wide text-gray-500">
          Rol activo
        </p>
        <p className="mt-1 text-sm font-black text-white">
          {getPrimaryRole(user)}
        </p>
      </div>
    </div>
  );
}

export default function AdminLayout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [openSection, setOpenSection] = useState(null);

  useEffect(() => {
    if (!mobileMenuOpen) return undefined;

    function handleKeyDown(event) {
      if (event.key === "Escape") {
        setMobileMenuOpen(false);
      }
    }

    window.addEventListener("keydown", handleKeyDown);
    document.body.style.overflow = "hidden";

    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      document.body.style.overflow = "";
    };
  }, [mobileMenuOpen]);

  async function handleLogout() {
    await logout();
    navigate("/admin/login");
  }

  function toggleSection(label) {
    setOpenSection((currentSection) =>
      currentSection === label ? null : label,
    );
  }

  function closeMobileMenu() {
    setMobileMenuOpen(false);
  }

  return (
    <div className="min-h-screen bg-gray-100">
      <aside className="fixed left-0 top-0 z-40 hidden h-full w-72 bg-gray-950 text-white lg:block">
        <SidebarContent
          location={location}
          openSection={openSection}
          user={user}
          onCloseMenu={() => {}}
          onToggleSection={toggleSection}
        />
      </aside>

      {mobileMenuOpen ? (
        <div className="fixed inset-0 z-50 lg:hidden">
          <button
            aria-label="Cerrar menú"
            className="absolute inset-0 bg-black/50"
            type="button"
            onClick={closeMobileMenu}
          />

          <aside className="relative h-full w-80 max-w-[88vw] bg-gray-950 text-white shadow-2xl">
            <SidebarContent
              location={location}
              openSection={openSection}
              user={user}
              onCloseMenu={closeMobileMenu}
              onToggleSection={toggleSection}
            />
          </aside>
        </div>
      ) : null}

      <div className="min-w-0 lg:pl-72">
        <header className="sticky top-0 z-30 border-b border-gray-200 bg-white px-3 py-2.5 shadow-sm sm:px-4 lg:px-6 lg:py-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex min-w-0 items-center gap-2 sm:gap-3">
              <button
                aria-label="Abrir menú"
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-gray-200 bg-white text-gray-900 shadow-sm transition hover:border-red-200 hover:bg-red-50 hover:text-red-700 lg:hidden"
                type="button"
                onClick={() => setMobileMenuOpen(true)}
              >
                <FaBars />
              </button>

              <div className="min-w-0">
                <p className="hidden text-xs font-semibold uppercase tracking-wide text-gray-500 sm:block">
                  Usuario conectado
                </p>

                <p className="truncate text-sm font-black text-gray-950 sm:text-base">
                  {user?.username || "Usuario"}
                </p>

                {Array.isArray(user?.roles) && user.roles.length > 0 ? (
                  <p className="truncate text-xs text-gray-500">
                    Rol: {user.roles.join(", ")}
                  </p>
                ) : null}
              </div>
            </div>

            <div className="flex shrink-0 items-center gap-2">
              <NotificationBell />

              <button
                className="rounded-xl bg-red-700 px-3 py-2 text-xs font-bold text-white transition hover:bg-red-800 sm:px-4 sm:text-sm"
                type="button"
                onClick={handleLogout}
              >
                <span className="sm:hidden">Salir</span>
                <span className="hidden sm:inline">Cerrar sesión</span>
              </button>
            </div>
          </div>
        </header>

        <main className="min-w-0 max-w-full px-3 py-4 sm:px-4 sm:py-5 lg:p-6">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
