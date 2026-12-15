# Book Express — Recepciones, existencias iniciales, packs y retornos (diseño aprobado para implementación por etapas)

**Fecha:** 14/12/2026 · **Rama:** feature/erp-p08-traslados-por-guia · **Estado:** propuesta técnica y comercial, NO es registro inicial operativo todavía. Se requiere QA antes de campaña 2027.

## 1. Regla del usuario / estructura de navegación

- Mantener una sola pantalla principal **ERP → Almacén → Recepción de mercadería**, con selección clara del origen: **Nueva recepción de pedido** o **Registro de existencias ya almacenadas**. No multiplicar módulos similares; cada origen abre pasos guiados diferentes, con historial unificado de entradas pero distinguiendo su fuente.
- **Retornos y devoluciones** de Feria, Consignación y Punto de venta NO son recepciones nuevas de compra ni existencias iniciales; conservan su documento de distribución y movimiento inverso, con constatación física, estado y autorización.
- No equiparar automáticamente una devolución desde punto de venta con una devolución comercial de padre/familia: el proceso de devolución física de la tienda al almacén se maneja como retorno; el reclamo y comprobante de cliente pertenecen al futuro módulo Ventas.
- Para colegios, usar la vinculación del pedido/adopción cuando exista. Para existencias previas permitir asignación logística opcional por colegio/campaña/feria/PV/consignación, **sin generar venta ni reservar o mover stock automáticamente**. Registro de colegio = destino previsto, no propiedad del libro.

## 2. Dos orígenes y sus controles

### A. Nueva recepción vinculada a pedido — ya implementada

Pedido aprobado/enviado → guía/documento del proveedor → cantidades documentadas y contadas por **código real de producto** → cantidad conforme, observada y excedente → borrador → aprobación distinta de quien lo preparó → StockEntry+ubicación y registro de incidencias en misma transacción.

`warehouse/receiving.py` exige pedido previo en estado enviado o recibido parcialmente; no usarlo con pedidos falsos para importar stock previo.

### B. Registro excepcional de existencias físicas preexistentes — pendiente de implementar

**NO falsificar pedidos o guías; NO modificar `GoodsReceiptLine.order_item` para forzar un documento.** Implementar fuente de stock independiente y compatible con la misma lectura consolidada de inventario y movimientos. Diseño de datos:

- `StockOpeningBatch`: identificador UUID/idempotency, fecha de corte, campaña opcional, referencia al registro anterior (Negosy/acta/Excel), almacén físico, responsable, validador distinto salvo superusuario, estado draft/submitted/approved/cancelled, evidencia/observaciones, hash o clave de conciliación y sello de aprobación. No permitir editar tras aprobar.
- `StockOpeningLine`: producto y código existente en catálogo (no inventar códigos), almacén, cantidad conforme, cantidad observada, titular (propiedad Book Express o tercero identificable), costo de ingreso sustentado si consta y marca «por valorizar» en caso contrario, colegio/campaña/destino previsto opcionales, referencia de lote físico; **sin duplicar cantidades**.
- `StockSource` o extensión segura del libro `StockEntry`: admitir procedencias receipt/opening sin romper referencias de stock actuales. Es fundamental revisar `stock_movements.py`, `transfers.py`, `distribution_preparation.py`, `distribution_dispatch.py`, `api_inventory.py`, `valuation.py`, reportes y tests existentes; hay accesos que asumen `entry.receipt_line`, no convertirlo en nullable sin actualizarlos todos.
- La importación Excel debe ser **preview → errores por fila/código → deduplicación → revisión de totales → aprobación → contabilización atómica**. Idempotencia por batch y producto/ubicación/propietario/lote; conciliar primero lo ya registrado desde recepciones validadas o movimientos; impedir repetir el mismo conteo de apertura y corregir mediante ajustes posteriores autorizados.
- Validación doble por cargo y prueba automática de doble clic, validación concurrente, rollback si alguna línea falla, lotes múltiples del mismo código en ubicaciones diferentes, stock observado no vendible, costo ausente sin convertirlo en cero, y producto sin código.

## 3. Packs Santillana, Khalamos y otros — regla física, NO SKU artificial

Ejemplos orientativos, no constituyen recetas confirmadas:
- Kit termosellado con Comunicación, Matemática, Ciencias y tarjeta de acceso: registrar y valorar **cada componente real con su propio código** (el acceso puede ser servicio/código/credencial, NO inventar unidades físicas vendibles si carece de código material), más un **registro de agrupación física** / pack por colegio/campaña/editorial.
- Khalamos Matemática Singapur: varios libros individuales; un bulto sellado puede contener cuatro componentes, aunque **no tenga código comercial único**.

Separar:
1. `PackDefinition` o receta versionada: etiqueta interna, editoriales aplicables, campaña, componentes obligatorios y cantidades por pack, sin precio/stock propios.
2. `PackPhysicalUnit` o lote de armado/recepción: paquete realmente contado; estado sellado/abierto/incompleto, ubicación, colegio/destino asociado opcional, componentes y cantidades efectivamente presentes por código, trazabilidad por guía/lote y operador.
3. La existencia por producto **solo se contabiliza una vez** como componentes; asociar componentes a packs no incrementa stock. Preparar un pack reserva sus componentes y marca vínculo físico, evitando otra reserva o selección simultánea del mismo libro.
4. Si faltan piezas, están dañadas o se abre un pack: registrar incidente/evento auditado, responsable, evidencia, inspección y piezas; el cambio de empaque por sí solo no crea ni destruye unidades.
5. A futuro Ventas puede ofrecer **conjunto comercial** como selección de componentes, con precio/beneficio autorizado, pero nunca descontar simultáneamente un pack ficticio y todos sus libros.

Antes de habilitar conteo automático, definir físicamente si la tarjeta de acceso llega impresa como objeto inventariable o es solamente credencial digital; y confirmar las composiciones exactas por editorial/producto/campaña.

## 4. Devoluciones que ya están parcialmente implementadas

- `warehouse/distribution_dispatch.py` implementa retorno físico desde Feria, Consignación y Punto de venta de operaciones recibidas, con autorización/registro de movimientos y trazabilidad de lotes, y constancias BE-RI/BE-RC.
- `FairReturnPanel.jsx` da el flujo para esa operación. Agrupar UX dentro de **Almacén → Devoluciones y retornos** sin duplicar APIs de compra.
- Pendiente validar: retorno desde punto de venta con varias devoluciones físicas, custodia por colegio/feria específica, diferencia físico-vendido, liquidación, venta ya facturada, cancelación, simultaneidad de usuarios; toda venta/liquidación se implementará en el módulo Ventas, sin asumir que «lo no devuelto» se vendió.

## 5. Compras y papel impreso

- Pedido actual de prueba Informatik Ediciones / AGORA (BE-OC-000005), cantidades 30+30+30, aprobado por usuario. Documento descargado BE-SL-000005 en PDF, sin precios para editorial. Confirmar en prueba si hay constancia real de envío **antes** de marcar «Enviada».
- Producto sin código catalogado se detectó como «—» en la columna Código del PDF de AGORA; no inventar código ni códigos de pack. Se incorporó aviso visible en Pedidos para completar catálogo antes de recepción real.
- Actualización de PDF: logo oficial con preferencia por transparente, más ancho/alto, encabezado más legible y columna «Unidades»; requiere inspección manual de PDF en A4 horizontal y CI.
- Total de unidades de la orden = suma de cantidades **por producto**. Para AGORA son tres renglones de 30 = 90 unidades, no 90 de cada renglón.

## 5.1. Hallazgo de auditoría: excedentes y stock (CRÍTICO, pendiente de corregir)

- `warehouse/receiving.py` documenta que el excedente conforme se conserva como diferencia física, sin añadirlo al pedido ni stock.
- Sin embargo, `warehouse/inventory.py:registrar_entrada_recepcion` actualmente calcula `StockEntry.quantity_available = quantity_accepted + quantity_extra`. Esto **sí agrega** excedentes al inventario, pese a lo dicho al usuario y a la documentación. El modelo `StockEntry` también impone `quantity_extra <= quantity_available`.
- Antes de probar o habilitar un caso de excedentes, decidir formalmente el tratamiento: **cuarentena/bloqueo de disponibilidad del excedente hasta conciliación aprobada**, o saldo físico identificado y no vendible, sin falsear pedido. El cambio requerirá modelo, migración si se separan estados, lectura de saldos y tests de entrada, reservas y despacho. NO corregir únicamente un texto sin revisar transacciones.
- Caso de QA prioritario: pedido 10, guía 12, 12 físicos conformes => pedido cubre 10; 2 excedentes bajo revisión, no deben poder asignarse a ventas/distribución si no están autorizados.

## 6. Plan de entrega por fases y criterio de validación

**Fase P1 [hecha en rama, QA pendiente]:** resumen de productos/unidades/costo interno y alerta de código ausente en Pedidos; mejora logo/tipografía de PDF. Ejecutar test backend `python manage.py test purchasing`, frontend `npm run lint && npm run build`; revisar PDF real.

**Fase P2 [siguiente]:** completar prueba de pedido aprobado → documento sin precios → envío simulado/documentado solo en base de desarrollo → recepción física simulada → validación con dos usuarios → stock y kardex. No crear órdenes reales ni mandar correos a proveedores durante QA.

**Fase P3 [prioridad para campaña]:** implementar y validar Registro de existencias iniciales como origen dentro de **Recepción de mercadería**, con fuente y movimientos propios, desde Excel/registro manual, sin solaparse con recepciones del ERP. No permitir producción sin conciliación contra Negosy y conteo físico.

**Fase P4:** packs físicos asociados a componentes y colegio/destino, sin SKU comercial ni doble stock; pruebas de sellado/apertura/faltantes y reservas.

**Fase P5:** compras independientes, retornos completos, liquidación de consignación y simplificación UX editorial→colegio→pedido.

**Bloqueadores de producción:** sin aprobación de P3, no usar ERP como fuente de verdad de inventario histórico; sin QA de componentes y manejo de costos/propiedad, no integrar packs físicos a ventas; caso CRM AGAPE con adopciones de distintos niveles/modalidades sigue pendiente de mecanismo de compromisos vigentes.
