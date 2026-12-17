// ==========================================
// ARCHIVO: manual_contenido.js — Contenido del Manual de usuario de MasterHotel (SystemCore Hotel)
// ==========================================
// Creado el 2026-12-17 (versión 2.5.0). Organizado como el panel principal. Lo usan:
//   - modules/manual.js (pantalla MANUAL dentro del sistema)
//   - el curso de capacitación en línea (se genera desde este archivo: no copiar a mano)
// Cada módulo: { id, vista?, icon, color, role ('all' | 'admin'), title, purpose, img?, steps, actions,
//               sections, note?, warnings }. vista = la tarjeta del panel que abre esa pantalla.
// role 'admin' = de inicio solo el administrador (se puede conceder en Usuarios → Roles y permisos).
// img = captura en assets/manual/<archivo> (si no existe, no se muestra).
// Los nombres de botones van tal como aparecen en pantalla (en mayúsculas cuando la pantalla los muestra así).

const MODULOS_MANUAL = [
    // ===================== INICIO =====================
    {
        id: 'acceso', icon: 'lock', color: '#64748b', role: 'all',
        ruta: 'Pantalla de inicio de sesión',
        title: 'Acceso al sistema',
        purpose: 'Cada persona entra con su propio usuario. Lo que ve después (tarjetas del panel, botones y pantallas) depende de su rol y de los permisos que el administrador le asignó en <b>Usuarios → Roles y permisos</b>.',
        img: 'acceso.jpg',
        steps: [
            'Abre <b>MasterHotel</b> desde el acceso directo del escritorio.',
            'Escribe tu <b>usuario</b> y tu <b>contraseña</b> (te los entrega el administrador) y presiona <b>INGRESAR</b>.',
            'Si es la primera vez en este equipo y no conecta, pulsa el botón con la <b>dirección del servidor</b> (arriba a la izquierda del inicio de sesión). Escribe la IP del servidor del hotel (por ejemplo <b>192.168.1.10</b>) o su dominio, pulsa <b>PROBAR</b> y luego <b>GUARDAR</b>. El equipo lo recuerda aunque se actualice.',
            'Con el botón <b>🌐</b> eliges el idioma de la pantalla (español, inglés, francés, portugués o chino). Se recuerda por equipo.',
            'Al terminar tu turno cierra la sesión desde la barra superior, sobre todo en equipos compartidos.'
        ],
        actions: [
            { icon: 'sign-in-alt', label: 'INGRESAR', desc: 'Valida usuario y contraseña y abre el panel con las tarjetas de tu rol.' },
            { icon: 'server', label: 'Servidor', desc: 'Cambia a qué servidor se conecta este equipo. IP sola = puerto 4000; dominio = https. "Usar la de fábrica" vuelve a la dirección del instalador.' },
            { icon: 'globe', label: '🌐 Idioma', desc: 'Traduce la interfaz. Los datos del hotel (nombres, productos) no se traducen.' }
        ],
        sections: [],
        warnings: [
            'No compartas tu usuario: cada cobro, anulación y cambio queda registrado en la <b>Auditoría</b> con el nombre de quien lo hizo.',
            'Si al ingresar aparece "no responde el servidor", no reinstales nada: revisa que el equipo esté en la red del hotel y que el servidor esté encendido.',
            'Cambiar el servidor borra la sesión de ese equipo: vuelve a ingresar después de guardar.'
        ]
    },
    {
        id: 'panel', vista: 'dashboard', icon: 'th-large', color: '#1a365d', role: 'all',
        ruta: 'Panel principal',
        title: 'Panel principal y barra superior',
        purpose: 'Es la pantalla de entrada. Muestra la ocupación del momento y una tarjeta por cada módulo al que tienes acceso. Desde cualquier pantalla vuelves aquí con la <b>flecha dorada</b> de arriba a la izquierda.',
        img: 'panel.jpg',
        steps: [
            'Arriba ves tres indicadores: <b>OCUPACIÓN ACTUAL</b>, <b>SALIDAS PARA HOY</b> y <b>ESTADO DE CAJA</b> (abierta o cerrada) de tu usuario. A la derecha, <b>ALERTAS DEL SISTEMA</b> (reservas pendientes y otros avisos).',
            'Toca una <b>tarjeta</b> para abrir su módulo. Si una tarjeta no aparece, tu rol no tiene permiso: pídeselo al administrador.',
            'En la barra superior está la versión del sistema (<b>MASTERHOTEL | CORE vX.Y.Z</b>), tu nombre y rol, el indicador <b>SERVIDOR</b> (verde = conectado), el aviso al personal <b>📢</b>, el idioma <b>🌐</b>, el sonido <b>🔊/🔇</b> y <b>SALIR</b>.',
            'El administrador general (SuperAdmin) con varias sedes ve en cada módulo el selector <b>SEDE OPERATIVA (ADMIN)</b>: todo lo que vea y registre después es de esa sede.',
            'Si el servidor aún no tiene licencia registrada, el administrador ve el aviso <b>VER LICENCIA</b>.',
            'Cuando el servidor tiene una versión más nueva que tu equipo, aparece el aviso <b>Actualizar</b>: el equipo se actualiza solo y se vuelve a abrir.'
        ],
        actions: [
            { icon: 'volume-up', label: '🔊 / 🔇', desc: 'Activa o silencia los avisos con sonido y voz (check-in, reservas nuevas, WhatsApp, cocina, habitaciones vencidas).' },
            { icon: 'bullhorn', label: '📢 Aviso al personal', desc: 'Solo administrador: publica un aviso (prohibido, advertencia o información) que el personal ve al entrar. Puede ser para todas las sedes.' },
            { icon: 'building', label: 'SEDE OPERATIVA (ADMIN)', desc: 'Solo SuperAdmin con varias sedes: cambia la sede activa.' },
            { icon: 'power-off', label: 'SALIR', desc: 'Cierra la sesión en este equipo.' }
        ],
        sections: [],
        warnings: [
            'Antes de registrar algo, confirma que estás en la <b>sede correcta</b> (selector SEDE OPERATIVA de la pantalla).',
            'Si cierras un aviso del administrador sin leerlo, puede volver a salir en el siguiente inicio de sesión: así está configurado a propósito.'
        ]
    },
    {
        id: 'rutinas', icon: 'clipboard-check', color: '#0f766e', role: 'all',
        ruta: 'Guía rápida',
        title: 'Rutinas del día: apertura, turno y cierre',
        purpose: 'El orden recomendado de trabajo en un hotel con MasterHotel. Seguirlo evita cuadres de caja con diferencias, folios abiertos y habitaciones con estado equivocado.',
        img: 'caja.jpg',
        steps: [
            '<b>Al empezar el turno</b>: entra con tu usuario → <b>Caja</b> → <b>APERTURAR TURNO</b> con el efectivo base que recibes.',
            'Revisa en <b>Recepción</b> las <b>LLEGADAS HOY</b> y las habitaciones <b>¡VENCIDO!</b> (huéspedes que ya debían salir).',
            '<b>Durante el turno</b>: todo cobro se registra en el sistema en el momento (check-in, abonos, tienda, restaurante, parqueadero). Un pago con transferencia o tarjeta lleva su <b>comprobante</b>.',
            'Housekeeping marca la habitación <b>DISPONIBLE</b> cuando termina la limpieza (desde Habitaciones o la app móvil). Recepción no vende una habitación en LIMPIEZA.',
            '<b>Al terminar el turno</b>: Caja → <b>CERRAR CAJA</b> → cuenta el efectivo por denominación → <b>PROCESAR ARQUEO</b>. Imprime la <b>entrega de turno</b>.',
            '<b>Cada mañana</b> (administrador): revisa <b>Cierre del día</b> del día anterior (se cierra solo a la hora configurada) y los hallazgos.',
            '<b>Cada mes</b>: Finanzas → <b>EJECUTAR CIERRE</b> (cierre maestro) el día 1, depreciación de activos y, si usa contabilidad, <b>Cerrar mes</b>.'
        ],
        actions: [],
        sections: [
            { t: 'Recepcionista', d: 'Caja → Recepción → reservas → cierre de caja.' },
            { t: 'Housekeeping', d: 'Habitaciones en LIMPIEZA → DISPONIBLE, mantenimiento, desayunos.' },
            { t: 'Restaurante / cocina', d: 'Mesas, comandas, monitor de cocina, cobro o cargo a la habitación.' },
            { t: 'Administrador', d: 'Finanzas, indicadores, cierre del día, permisos, configuración.' }
        ],
        warnings: [
            'No cobres "por fuera" para registrarlo después: el folio y la caja dejan de cuadrar y aparece en la Prueba de integridad.',
            'No dejes la caja abierta de un día para otro: la auditoría nocturna lo marca como hallazgo ALTO.'
        ]
    },

    // ===================== OPERACIÓN =====================
    {
        id: 'recepcion', vista: 'recepcion', icon: 'concierge-bell', color: '#2b6cb0', role: 'all',
        ruta: 'Panel → RECEPCIÓN',
        title: 'Recepción (rack, check-in, folio y check-out)',
        purpose: 'El corazón de la operación. Muestra todas las habitaciones con su estado y desde aquí se hace el check-in, se consulta y cobra el folio (estado de cuenta), se extiende la estadía y se hace el check-out con o sin factura.',
        img: 'recepcion.jpg',
        steps: [
            'Recepción tiene tres pestañas: <b>RACK DE HABITACIONES</b>, <b>RESERVAS</b> y <b>TIENDA / POS</b>. Arriba se ve la <b>ocupación</b> del momento.',
            '<b>Rack</b>: cada tarjeta es una habitación, ordenadas por planta. El borde indica el estado: <b>verde</b> = DISPONIBLE, <b>rojo</b> = OCUPADA (con el nombre del huésped), <b>azul</b> = LIMPIEZA, <b>amarillo</b> = MANTENIMIENTO. La etiqueta roja <b>¡VENCIDO!</b> parpadea cuando el huésped ya debía salir. Un dormitorio (venta por cama) muestra un cuadro por cama: verde libre, rojo ocupada, azul limpieza.',
            '<b>Check-in</b>: toca una habitación DISPONIBLE. Escribe el <b>documento</b> y pulsa Enter: si el huésped ya vino, se cargan sus datos; si es cédula/RUC nuevo, se consultan los datos públicos.',
            'Completa nombre, teléfono (el aviso bajo el campo indica si sirve para WhatsApp), procedencia, correo, fecha de nacimiento y las casillas de <b>promociones por WhatsApp / correo</b> (solo si el huésped acepta).',
            'Agrega <b>acompañantes</b> si los hay. En <b>DETALLES DE ESTANCIA</b> elige el <b>TIPO ALQUILER</b>: <b>POR DÍA (24H)</b>, <b>POR MOMENTO (HORAS)</b> o <b>POR PERIODO (MES/QUINCENA)</b>, la cantidad, adultos, niños, desayuno y placa / parqueadero si aplica.',
            'En <b>LIQUIDACIÓN Y PAGO</b> revisa el total (la tarifa sale de Tarifas dinámicas), aplica un <b>DESCUENTO MANUAL</b> si corresponde, elige el <b>MÉTODO PAGO</b>, el <b>MONTO ABONO</b> (puede ser parcial o cero) y adjunta el <b>voucher</b> si no es efectivo. Pulsa <b>CONFIRMAR E INGRESAR</b>.',
            'Al terminar, el sistema ofrece imprimir el <b>recibo</b> del cobro y, si la habitación tiene cerradura inteligente, genera el <b>código de acceso</b> del huésped (se puede enviar por WhatsApp).',
            '<b>Folio</b>: toca una habitación OCUPADA. Ves <b>DETALLE DE CARGOS</b> (hospedaje, consumos de tienda, restaurante, minibar, desayunos), <b>ABONOS Y PAGOS REALIZADOS</b> y el <b>RESUMEN FINAL</b> con el saldo.',
            'Desde el folio: <b>REGISTRAR PAGO PARCIAL (ABONO)</b>, <b>CONSUMO MINIBAR</b>, <b>EXTENDER ESTADÍA</b>, <b>IMPRIMIR ESTADO DE CUENTA</b> y <b>CUENTA POR COBRAR / EMPRESA</b>.',
            '<b>Check-out</b>: en el folio elige el método y el <b>MONTO A COBRAR</b> del saldo, marca <b>Emitir Factura SRI</b> si el huésped la pide y pulsa <b>PROCESAR CHECK-OUT Y LIBERAR</b>. La habitación pasa a LIMPIEZA.',
            '<b>TIENDA / POS</b>: agrega productos al carrito y en <b>PROCESAR COBRO</b> elige si es una venta de lobby (cobro inmediato) o si se <b>carga a una habitación</b> (va al folio).'
        ],
        actions: [
            { icon: 'bed', label: 'HABITACIONES', desc: 'Imprime el estado de todas las habitaciones (disponibles, en limpieza, ocupadas con huésped y saldo, mantenimiento).' },
            { icon: 'calendar-day', label: 'MOVIMIENTO DIARIO', desc: 'Imprime el resumen del día: llegadas, salidas, en casa, dinero por método, ocupación e indicadores y ventas por área. Se puede elegir otra fecha pasada.' },
            { icon: 'sync', label: 'ACTUALIZAR', desc: 'Vuelve a leer el rack (también se actualiza solo cuando otro equipo cambia algo).' },
            { icon: 'calendar-plus', label: 'NUEVA RESERVA', desc: 'Reserva rápida desde Recepción, con anticipo opcional que entra a la caja.' },
            { icon: 'sun', label: 'LLEGADAS HOY / PRÓXIMAS / NO LLEGARON / TODAS', desc: 'Lista de reservas. Desde una reserva se hace el check-in con sus datos y su tarifa garantizada; "No llegaron" permite marcar no-show.' },
            { icon: 'hand-holding-usd', label: 'REGISTRAR PAGO PARCIAL (ABONO)', desc: 'Cobra una parte del saldo. Nunca deja cobrar más que el saldo.' },
            { icon: 'calendar-plus', label: 'EXTENDER ESTADÍA', desc: 'Suma noches (o periodos) al mismo folio con la tarifa de esas noches. No cobra: el saldo sube y se cobra con un abono o al salir.' },
            { icon: 'print', label: 'IMPRIMIR ESTADO DE CUENTA', desc: 'Estado de cuenta del folio en ticket 80/58 mm o en hoja A4.' },
            { icon: 'building', label: 'CUENTA POR COBRAR / EMPRESA', desc: 'Pasa el saldo a cuentas por cobrar de una empresa con convenio o del propio huésped, o solo asocia la empresa al folio.' },
            { icon: 'receipt', label: '🧾 Recibo', desc: 'Junto a cada pago del folio: reimprime el recibo de ese pago.' }
        ],
        sections: [
            { t: 'Por día', d: 'Noches completas. La salida es a la hora de check-out de la sede; entrar antes del corte de madrugada cuenta la noche anterior.' },
            { t: 'Por momento', d: 'Uso por horas (las horas las define la habitación). No se extiende y no lleva desayuno.' },
            { t: 'Por periodo', d: 'Mensual o quincenal. El ingreso se reparte por noches en los indicadores.' },
            { t: 'Dormitorios', d: 'Se elige la cama. Cada huésped tiene su folio y, con cerraduras, su propio código.' }
        ],
        warnings: [
            'Una habitación en <b>LIMPIEZA</b> no se puede vender: primero se marca DISPONIBLE en Habitaciones (o en la app de limpieza).',
            'Para cobrar necesitas tu <b>caja abierta</b>. Sin caja, el check-in se puede hacer con abono $0 (queda Pendiente).',
            'No uses "Descuento manual" para corregir un error de tarifa sin avisar: el descuento queda en el informe de descuentos de Tarifas y en el Cierre del día.',
            'Si el huésped se va sin pagar y el hotel le dará crédito, usa <b>CUENTA POR COBRAR / EMPRESA</b>; no lo dejes como folio abierto.',
            'Anular un check-in se hace desde <b>Caja</b> (anular movimiento) y queda auditado; no es posible si el folio tiene cuentas por cobrar vivas o ya entró en un cierre maestro.'
        ]
    },
    {
        id: 'reservas', vista: 'reservas', icon: 'calendar-check', color: '#6b46c1', role: 'all',
        ruta: 'Panel → RESERVAS',
        title: 'Reservas',
        purpose: 'Todas las reservas del hotel, sin importar de dónde vinieron: recepción, teléfono, WhatsApp (bot), portal web o un channel manager (Booking, Expedia, Airbnb…). Cada una con su código, su tarifa garantizada y su anticipo.',
        img: 'reservas.jpg',
        steps: [
            'Filtra por estado: <b>Pendiente</b>, <b>Confirmada</b>, <b>Cancelada</b> o <b>No-Show</b>.',
            'Pulsa <b>Nueva Reserva</b>: fechas de llegada y salida, tipo de habitación (solo aparecen los que tienen cupo en esas fechas), datos de quien reserva y el <b>origen</b> (Teléfono, WhatsApp, Walk-in futuro, Web).',
            'El precio sale de las tarifas de cada noche y queda <b>garantizado</b>: si después cambian las tarifas, esa reserva conserva su precio.',
            'Si el huésped paga un <b>anticipo</b>, regístralo con el botón <b>ANTICIPO</b>: entra a tu caja abierta (con comprobante si no es efectivo) y luego se descuenta solo del folio en el check-in.',
            'El día de llegada, la reserva aparece en Recepción → <b>LLEGADAS HOY</b>; desde ahí se hace el check-in con sus datos precargados.',
            'Si no llegó, márcala como <b>No-Show</b> (o desde el Cierre del día). Si se cancela y hay anticipo, la <b>devolución</b> se registra con motivo y queda en caja.'
        ],
        actions: [
            { icon: 'plus', label: 'Nueva Reserva', desc: 'Crea una reserva interna con disponibilidad real por tipo y noche.' },
            { icon: 'hand-holding-usd', label: 'ANTICIPO', desc: 'Registra o devuelve dinero de una reserva. Se ve como "Anticipo $X" en Recepción y Reservas.' },
            { icon: 'whatsapp', label: 'Reservas del bot', desc: 'Las reservas que hace el huésped por WhatsApp llegan con origen 💬 y avisan a recepción.' }
        ],
        sections: [],
        warnings: [
            'Un anticipo "anotado" sin registrarlo en caja aparece como <b>⚠ sin caja</b>: ese dinero no existe para el sistema hasta registrarlo.',
            'No crees la misma reserva dos veces para "apartar" cupo: la disponibilidad cuenta cada reserva viva.',
            'Una reserva ya usada en un check-in o cancelada no se puede volver a usar.'
        ]
    },
    {
        id: 'agenda', vista: 'planner', icon: 'stream', color: '#0e7490', role: 'all',
        ruta: 'Panel → AGENDA',
        title: 'Agenda visual (planner)',
        purpose: 'Vista de calendario por habitación: barras con cada estadía y cada reserva. Sirve para ver de un vistazo la ocupación de los próximos días, las reservas sin habitación asignada y posibles cruces.',
        img: 'agenda.jpg',
        steps: [
            'Elige el rango: <b>HOY</b>, <b>7 DÍAS</b>, <b>14 DÍAS</b> o <b>MES</b>, y filtra por tipo de habitación.',
            'Cada fila es una habitación (o una cama en dormitorios). La fila <b>Sin asignar</b> de cada tipo muestra reservas sin habitación.',
            'Toca una barra para ver el detalle y saltar a <b>Recepción</b> o a <b>Reservas</b>.',
            'La línea vertical marca el momento actual. Un borde rojo indica un cruce de más de una hora en la misma habitación (posible sobreventa).'
        ],
        actions: [
            { icon: 'search', label: 'Detalle', desc: 'Huésped, fechas, saldo y accesos directos.' }
        ],
        sections: [
            { t: 'Barras rayadas café', d: 'Folio que quedó abierto sin salida registrada: revísalo en Recepción.' },
            { t: '$ en la barra', d: 'La estadía tiene saldo pendiente.' }
        ],
        warnings: [
            'La agenda es solo de consulta: los cambios se hacen en Recepción o Reservas.'
        ]
    },
    {
        id: 'habitaciones', vista: 'habitaciones', icon: 'bed', color: '#2f855a', role: 'all',
        ruta: 'Panel → HABITACIONES',
        title: 'Habitaciones, categorías y camas',
        purpose: 'Catálogo de habitaciones y de sus categorías (tipos), con tarifas, capacidad, desayuno y forma de venta. Aquí también se cambia el estado operativo (LIMPIEZA → DISPONIBLE, MANTENIMIENTO).',
        img: 'habitaciones.jpg',
        steps: [
            'Pulsa <b>TARIFARIO Y CATEGORÍAS</b> → <b>NUEVA CATEGORÍA</b>: nombre, capacidad de adultos y niños, <b>Se vende por</b> (HABITACIÓN o CAMA), precio base y <b>desayuno</b> (sin desayuno, INCLUIDO para N personas u OPCIONAL con precio por persona, más el plato del inventario que se descarga).',
            'Pulsa <b>NUEVA UNIDAD</b> para crear una habitación: número, piso, categoría, tarifas (día, periodo, momento y horas del momento), observaciones y si <b>tiene minibar</b>.',
            'Para cambiar el estado, abre la habitación y elige <b>Estado Operativo</b>: DISPONIBLE, LIMPIEZA o MANTENIMIENTO. <b>OCUPADA</b> solo la pone el check-in.',
            'En una categoría por cama, usa el botón <b>CAMAS</b> de la habitación para crear las camas (una por una o varias a la vez), ponerles precio propio y cambiar su estado.',
            '<b>VISTA DE PLANTA</b> muestra las habitaciones por piso; <b>DESACTIVADAS</b> lista las que se retiraron.'
        ],
        actions: [
            { icon: 'plus', label: 'NUEVA UNIDAD', desc: 'Crea una habitación.' },
            { icon: 'tags', label: 'NUEVA CATEGORÍA', desc: 'Crea un tipo de habitación con su capacidad, precio y desayuno.' },
            { icon: 'map', label: 'VISTA DE PLANTA', desc: 'Mapa por piso.' },
            { icon: 'list', label: 'TARIFARIO Y CATEGORÍAS', desc: 'Tabla de categorías con capacidad y tarifa base.' },
            { icon: 'archive', label: 'DESACTIVADAS', desc: 'Habitaciones retiradas (conservan su historial).' }
        ],
        sections: [],
        warnings: [
            'Una habitación OCUPADA con huésped no se puede cambiar a mano: se libera con el check-out. Si quedó OCUPADA sin folio (error), se puede pasar a DISPONIBLE y queda auditado.',
            'Pasar de LIMPIEZA a DISPONIBLE registra la limpieza y descarga el <b>kit de amenities</b> del inventario (si está configurado en Costo por habitación).',
            'Cambiar una categoría de "por habitación" a "por cama" solo se puede sin huéspedes en ese tipo.'
        ]
    },
    {
        id: 'desayunos', vista: 'desayunos', icon: 'coffee', color: '#b7791f', role: 'all',
        ruta: 'Panel → DESAYUNOS',
        title: 'Desayunos',
        purpose: 'Lista del día con los huéspedes que tienen desayuno (incluido u opcional) para que cocina o recepción los marque como servidos. Cada desayuno servido descarga el inventario y, si es opcional, se carga al folio.',
        img: 'desayunos.jpg',
        steps: [
            'Abre <b>DESAYUNOS</b>: aparece la lista de <b>HOY</b> con habitación, huésped, personas y si es incluido u opcional. Con <b>◀ ▶</b> cambias de día (hasta 3 días atrás, nunca futuro).',
            'Pulsa <b>☕ SERVIR</b> en una habitación (o <b>☕ SERVIR LOS N PENDIENTES</b>) y confirma con <b>SÍ, SERVIR</b>.',
            'Si no hay stock del plato, el sistema avisa <b>SIN STOCK</b>: se puede <b>REGISTRAR SIN DESCONTAR</b> escribiendo el motivo.',
            'Para corregir un error, <b>ANULAR</b> (requiere permiso total y motivo): devuelve el inventario y quita el cargo del folio si no estaba pagado.'
        ],
        actions: [
            { icon: 'coffee', label: '☕ SERVIR', desc: 'Marca servido el desayuno de esa habitación.' },
            { icon: 'ban', label: 'ANULAR', desc: 'Deshace un desayuno servido por error.' }
        ],
        sections: [
            { t: 'Incluido', d: 'Está en la tarifa: su costo va al centro de habitaciones (CPOR).' },
            { t: 'Opcional', d: 'Se cobra por persona y día: se carga al folio y entra en el food cost de A&B.' }
        ],
        warnings: [
            'Solo aparecen huéspedes que durmieron la noche anterior.',
            'El desayuno se pacta en el check-in; cambiarlo después se hace desde el folio con motivo.'
        ]
    },
    {
        id: 'caja', vista: 'caja', icon: 'cash-register', color: '#c05621', role: 'all',
        ruta: 'Panel → CAJA CHICA',
        title: 'Caja (turno, movimientos y arqueo)',
        purpose: 'Cada cajero trabaja con su propio turno de caja. Todo el dinero que entra o sale (check-in, abonos, tienda, restaurante, parqueadero, gastos) queda registrado en el turno, y al final se cuadra contando el efectivo.',
        img: 'caja.jpg',
        steps: [
            'Pulsa <b>APERTURAR TURNO</b> y escribe el <b>Monto Inicial</b> (efectivo base que recibes).',
            'Los cobros de los demás módulos aparecen solos en <b>MOVIMIENTOS DEL TURNO</b>. Para un ingreso o gasto manual pulsa <b>NUEVO MOVIMIENTO</b>: tipo (INGRESO o EGRESO), método, monto, referencia, comprobante, centro de costo y observación.',
            '<b>COBRAR TARJETA</b> genera un enlace de pago con tarjeta para enviar al cliente (si la sede tiene pasarela configurada).',
            'Junto a cada ingreso, <b>🧾</b> reimprime su recibo.',
            'Al terminar: <b>CERRAR CAJA</b>. El sistema muestra lo esperado; cuenta el efectivo por denominación (<b>$100 … ¢1</b>), escribe los totales de transferencias y tarjetas y, si hay diferencia, la <b>nota de auditoría</b>. Pulsa <b>PROCESAR ARQUEO</b>.',
            'Imprime la <b>entrega de turno</b>: en <b>HOJA NORMAL</b> (A4, con el inventario en 3 columnas) o en <b>TICKET</b>.',
            'La pestaña <b>HISTORIAL DE ARQUEOS</b> (DESDE / HASTA → <b>BUSCAR</b>) muestra los turnos anteriores con cajero, apertura, cierre, efectivo inicial, real físico y diferencia.'
        ],
        actions: [
            { icon: 'door-open', label: 'APERTURAR TURNO', desc: 'Abre tu caja con el efectivo base.' },
            { icon: 'plus', label: 'NUEVO MOVIMIENTO', desc: 'Ingreso o egreso manual con comprobante y centro de costo.' },
            { icon: 'credit-card', label: 'COBRAR TARJETA', desc: 'Enlace de pago para cobro con tarjeta a distancia.' },
            { icon: 'lock', label: 'CERRAR CAJA', desc: 'Arqueo por denominación y cierre del turno.' },
            { icon: 'trash', label: 'Anular movimiento', desc: 'Con permiso: anula un movimiento y revierte lo que generó (venta, abono, check-in, evento, anticipo). Queda auditado.' }
        ],
        sections: [
            { t: 'Efectivo', d: 'Se cuenta físicamente en el arqueo.' },
            { t: 'Transferencia / tarjeta / digital', d: 'Exigen comprobante y se cuadran por grupo.' }
        ],
        warnings: [
            'Todo pago que no sea en efectivo debe llevar <b>comprobante</b> (foto o PDF).',
            'Todo <b>egreso</b> debe respaldarse: adjunta el comprobante o escribe la referencia (número de factura o documento). Sin eso el sistema no lo registra.',
            'No cierres la caja con diferencia sin escribir la nota: queda en Finanzas → arqueos y en el Cierre del día.',
            'Un movimiento que ya entró en un cierre maestro no se puede anular (blindaje).',
            'La caja es personal: no cobres con la caja abierta de otro usuario.'
        ]
    },
    {
        id: 'cxc', vista: 'cxc', icon: 'file-invoice-dollar', color: '#9c4221', role: 'all',
        ruta: 'Panel → CUENTAS POR COBRAR',
        title: 'Cuentas por cobrar y empresas con convenio',
        purpose: 'Para hoteles que dan crédito: el saldo de un folio pasa a una cuenta por cobrar de una <b>empresa con convenio</b> o del <b>propio huésped</b>, con fecha de vencimiento, y se cobra después (total o en partes) desde la caja. También da el reporte de estadías por empresa.',
        img: 'cxc.jpg',
        steps: [
            '<b>EMPRESAS</b>: registra cada empresa con convenio (RUC, razón social, contacto, <b>días de crédito</b> y <b>cupo</b>).',
            'Para pasar un saldo: en el folio pulsa <b>CUENTA POR COBRAR / EMPRESA</b> (o en Finanzas → Deudores, <b>A CUENTAS POR COBRAR</b>). Elige huésped o empresa, el monto, el vencimiento y una nota. El folio sale de deudores.',
            'Con <b>Solo asociar la empresa</b> el folio queda marcado para el reporte sin mover dinero.',
            '<b>CUENTAS</b>: lista con monto, cobrado, saldo y estado (VIGENTE, PAGADA, VENCIDA, ANULADA). Pulsa <b>COBRAR</b> para registrar un pago (entra a tu caja; con comprobante si no es efectivo) e imprime el recibo.',
            '<b>ESTADÍAS POR EMPRESA</b>: elige empresa y <b>Este mes</b>, <b>Mes anterior</b> o un rango. Muestra cuántas estadías, qué huéspedes y cuántas veces vino cada uno, noches, consumo, crédito y saldo. Se imprime o se baja en CSV.'
        ],
        actions: [
            { icon: 'list', label: 'CUENTAS', desc: 'Cuentas por cobrar con su saldo; cobrar, ver/imprimir o anular.' },
            { icon: 'building', label: 'EMPRESAS', desc: 'Convenios: días de crédito y cupo.' },
            { icon: 'chart-bar', label: 'ESTADÍAS POR EMPRESA', desc: 'Reporte mensual o por rango para enviar a la empresa.' },
            { icon: 'ban', label: 'ANULAR', desc: 'Permiso total de caja, motivo de 10 caracteres o más y sin cobros registrados. El saldo vuelve al folio.' }
        ],
        sections: [],
        warnings: [
            'El sistema avisa si una empresa supera su <b>cupo de crédito</b>.',
            'Una cuenta con cobros no se anula: primero anula los cobros en Caja.',
            'No se puede anular un check-in con cuentas por cobrar vivas: anula primero la cuenta.'
        ]
    },
    {
        id: 'restaurante', vista: 'restaurante', icon: 'utensils', color: '#c53030', role: 'all',
        ruta: 'Panel → RESTAURANTE',
        title: 'Restaurante, comandas y monitor de cocina',
        purpose: 'Mapa de mesas con su comanda abierta, envío de pedidos a cocina o bar, cobro en el lobby o cargo a la habitación, cuenta dividida y propinas por mesero.',
        img: 'restaurante.jpg',
        steps: [
            'Toca una mesa del mapa: se abre su comanda. Pulsa <b>AGREGAR</b> y elige los platos y bebidas (un plato sin insumos suficientes aparece bloqueado).',
            'Cada pedido llega al <b>MONITOR DE COCINA</b> (o al bar, según la estación del producto). El botón <b>COCINA N</b> muestra cuántos pedidos hay.',
            'Para cobrar pulsa <b>COBRAR</b>: en el lobby (efectivo, transferencia, tarjeta, con propina opcional) o <b>cargo a la habitación</b> (va al folio).',
            '<b>DIVIDIR CUENTA</b> separa los ítems que paga cada persona; la mesa sigue ocupada hasta cobrar el resto.',
            '<b>PROPINAS DÍA</b> muestra lo de cada mesero para el reparto. <b>AGREGAR MESA</b> crea mesas.'
        ],
        actions: [
            { icon: 'plus', label: 'AGREGAR', desc: 'Añade productos al pedido de la mesa.' },
            { icon: 'money-bill', label: 'COBRAR', desc: 'Cobro en el lobby o cargo al folio de una habitación.' },
            { icon: 'cut', label: 'DIVIDIR CUENTA', desc: 'Cuenta separada por ítems.' },
            { icon: 'hand-holding-heart', label: 'PROPINAS DÍA', desc: 'Reporte de propinas por mesero.' },
            { icon: 'undo', label: 'ANULAR / RESETEAR MESA', desc: 'Libera una mesa con pedido equivocado.' }
        ],
        sections: [],
        warnings: [
            'La <b>propina no entra a la caja</b>: la custodia el cajero y se reparte con el reporte PROPINAS DÍA.',
            'Una comanda no se puede cobrar dos veces; si anulas el cobro en Caja, la comanda se reabre y el inventario vuelve.',
            'Para cargar a una habitación el folio debe estar abierto y ser de la misma sede.'
        ]
    },
    {
        id: 'parqueadero', vista: 'parqueadero', icon: 'parking', color: '#4a5568', role: 'all',
        ruta: 'Panel → PARQUEADERO',
        title: 'Parqueadero',
        purpose: 'Mapa de espacios con su estado, registro de entrada (placa, huésped o cliente externo) y salida con cobro e impresión de ticket.',
        img: 'parqueadero.jpg',
        steps: [
            '<b>CREAR ESPACIO</b>: código (A-01), zona, tipo de vehículo y estado.',
            'Toca un espacio libre → <b>REGISTRAR INGRESO</b>: placa, huésped (o cliente de lobby) y observaciones → <b>CONFIRMAR INGRESO</b>. Se imprime el ticket.',
            'Para la salida toca el espacio ocupado → elige el servicio, el total, método y comprobante → <b>PROCESAR SALIDA</b>.',
            'El parqueadero de cortesía de un huésped se asigna desde el check-in.'
        ],
        actions: [
            { icon: 'plus', label: 'CREAR ESPACIO', desc: 'Nuevo espacio físico.' },
            { icon: 'sync', label: 'ACTUALIZAR MAPA', desc: 'Vuelve a leer el estado de los espacios.' }
        ],
        sections: [],
        warnings: ['El cobro entra a tu caja: debe estar abierta.']
    },
    {
        id: 'minibar', vista: 'minibar', icon: 'wine-bottle', color: '#805ad5', role: 'admin',
        ruta: 'Panel → MINIBAR',
        title: 'Dotación de minibar',
        purpose: 'Define qué productos y cuántos debe tener el minibar de cada habitación (planograma). El consumo se carga al folio desde Recepción → CONSUMO MINIBAR.',
        img: 'minibar.jpg',
        steps: [
            'En <b>Configurar</b> elige la dotación estándar o una habitación en particular.',
            'Pasa productos del <b>Inventario general</b> a la <b>Dotación</b> con su cantidad y pulsa <b>GUARDAR DOTACIÓN</b>.',
            'Para que una habitación vuelva al estándar: <b>Quitar personalización</b>.',
            'En el check-out o durante la estadía: folio → <b>CONSUMO MINIBAR</b> → marca lo consumido → <b>CARGAR AL FOLIO</b>.'
        ],
        actions: [],
        sections: [],
        warnings: ['La dotación es solo una guía: no mueve stock. El stock baja cuando se carga el consumo.', 'Solo aplica a habitaciones marcadas con "tiene minibar".']
    },
    {
        id: 'eventos', vista: 'eventos', icon: 'glass-cheers', color: '#d53f8c', role: 'all',
        ruta: 'Panel → EVENTOS',
        title: 'Eventos y salones',
        purpose: 'Cotizaciones, confirmación, cobro y realización de eventos (bodas, corporativos, conferencias…) con salones por bloque horario, menú desde el inventario, costo y margen en vivo y proforma en PDF.',
        img: 'eventos.jpg',
        steps: [
            '<b>Salones</b>: crea cada salón con su capacidad por montaje (teatro, banquete, escuela, cóctel, en U) y sus tarifas (por hora, medio día, día).',
            '<b>Nueva cotización</b>: nombre, tipo, asistentes y contacto. Agrega los <b>bloques</b> de salón (desde, hasta, montaje, tarifa) y los <b>ítems</b> de menú, bebidas y servicios.',
            'Revisa los <b>Totales</b>, el costo y el margen, escribe requerimientos y condiciones y la fecha de validez. <b>Guardar</b>. Se puede imprimir la proforma.',
            '<b>Confirmar</b> bloquea el salón: dos eventos confirmados no pueden chocar (con cotizaciones solo avisa).',
            'Registra los <b>cobros</b> (anticipos y saldo) desde el detalle del evento: entran a tu caja.',
            'Al terminar, <b>Realizar</b> descarga del inventario lo que se consumió (con recetas por gramos).'
        ],
        actions: [
            { icon: 'calendar', label: 'Calendario', desc: 'Semana por salón.' },
            { icon: 'list', label: 'Eventos', desc: 'Lista filtrable por estado.' },
            { icon: 'file-alt', label: 'Nueva cotización', desc: 'Editor con totales en vivo.' },
            { icon: 'door-open', label: 'Salones', desc: 'Catálogo de salones.' }
        ],
        sections: [],
        warnings: ['Crear salones, cotizar, confirmar y cancelar requieren permiso total de Eventos.', 'Anular en Caja el cobro de un evento revierte ese pago del evento.']
    },
    {
        id: 'mantenimiento', vista: 'mantenimiento', icon: 'tools', color: '#718096', role: 'all',
        ruta: 'Panel → MANTENIMIENTO',
        title: 'Órdenes de mantenimiento',
        purpose: 'Reporte y seguimiento de daños e incidencias (habitaciones, cocina, equipos…), con prioridad, responsable, mano de obra y materiales del inventario.',
        img: 'mantenimiento.jpg',
        steps: [
            'Pulsa <b>Reportar Incidencia</b>: área, habitación (si aplica), prioridad (Baja, Media, Alta, Urgente) y descripción.',
            'Filtra por área y estado (Pendiente, En Proceso, Resuelto).',
            'Abre una orden para <b>gestionarla</b>: estado, solución, costo de mano de obra y <b>materiales</b> usados (salen del inventario con su costo).'
        ],
        actions: [],
        sections: [],
        warnings: ['Una habitación con un daño que impide venderla debe pasar a MANTENIMIENTO en Habitaciones.']
    },
    {
        id: 'cerraduras', vista: 'cerraduras', icon: 'key', color: '#2c5282', role: 'admin',
        ruta: 'Panel → CERRADURAS',
        title: 'Cerraduras inteligentes',
        purpose: 'Control de cerraduras Z-Wave (Kwikset HC620): el check-in genera el código del huésped, el check-out lo borra, y se registra cada apertura. Solo en servidor local.',
        img: 'cerraduras.jpg',
        steps: [
            '<b>Monitor</b>: estado de cada cerradura (batería, conexión, último evento).',
            '<b>Vincular Cerradura</b>: elige controlador y habitación y usa <b>Registrar para Long Range</b> (recomendado) o la vinculación por botón con el PIN.',
            '<b>Códigos</b>: código maestro y códigos del personal (mantenimiento / limpieza).',
            '<b>Registro de aperturas</b>: quién abrió cada puerta, cuándo y cuánto tiempo estuvo dentro. Se imprime.'
        ],
        actions: [],
        sections: [],
        warnings: ['Si el servidor o el controlador estuvieron apagados, el registro marca el periodo SIN REGISTRO (la cerradura no guarda historial).', 'El código del huésped no vence por fecha: vive hasta el check-out.']
    },
    {
        id: 'encuestas', vista: 'encuestas', icon: 'star', color: '#d69e2e', role: 'all',
        ruta: 'Panel → ENCUESTAS',
        title: 'Encuestas post-estadía',
        purpose: 'Respuestas de los huéspedes a la encuesta de satisfacción enviada después de su salida, con calificación y comentarios.',
        img: 'encuestas.jpg',
        steps: ['Filtra por fechas o calificación y pulsa <b>Filtrar</b>.', 'Toca una respuesta para leer el comentario completo.'],
        actions: [], sections: [], warnings: []
    },

    // ===================== INVENTARIO Y COSTOS =====================
    {
        id: 'inventario', vista: 'inventario', icon: 'boxes', color: '#2c7a7b', role: 'all',
        ruta: 'Panel → INVENTARIO',
        title: 'Inventario',
        purpose: 'Productos de venta, servicios, insumos de cocina y preparaciones, con stock en unidad base (unidades, gramos o mililitros), costo promedio, IVA y código de barras. El stock nunca queda negativo.',
        img: 'inventario.jpg',
        steps: [
            'Crea las <b>CATEGORÍAS</b> con su tipo (Alimento, Bebida o Comercial): el tipo decide qué va al monitor de cocina o al bar.',
            '<b>NUEVO PRODUCTO</b>: nombre, categoría, precio de venta, <b>Tipo de Item</b> (VENTA, SERVICIO, INSUMO o PREPARACIÓN), stock mínimo e ideal, <b>Se controla en</b> (unidades, gramos, mililitros), <b>Se compra por</b> (por ejemplo saco de 50 kg), estación, <b>IVA en la factura</b> y código de barras.',
            'El <b>stock</b> no se escribe en la ficha: se mueve con ingresos de compra, ajustes y mermas (botón de movimiento o Cocina y Costos), y baja solo con cada venta.',
            'Usa los filtros para ver solo productos, servicios, insumos, preparaciones o platos con receta. Los botones <b>RECETA</b> y <b>KARDEX</b> de cada tarjeta abren su receta y su historial valorizado.'
        ],
        actions: [
            { icon: 'plus', label: 'NUEVO PRODUCTO', desc: 'Crea un producto o insumo.' },
            { icon: 'tags', label: 'CATEGORÍAS', desc: 'Gestiona categorías y su tipo.' },
            { icon: 'archive', label: 'DESACTIVADOS', desc: 'Productos retirados.' },
            { icon: 'blender', label: 'COCINA Y COSTOS', desc: 'Recetas, compras, producción y food cost.' }
        ],
        sections: [],
        warnings: [
            'El costo de compra se ingresa <b>sin IVA</b>.',
            'Cambiar la unidad base de un producto solo se puede con stock 0 y sin uso en recetas.',
            'Un plato con receta muestra como stock las <b>porciones posibles</b> según sus insumos.'
        ]
    },
    {
        id: 'costos', vista: 'costos', icon: 'blender', color: '#975a16', role: 'all',
        ruta: 'Panel → COCINA Y COSTOS',
        title: 'Cocina y costos (recetas, compras, food cost)',
        purpose: 'Costeo real de la cocina: recetas por gramos con merma y rendimiento, ingreso de compras con costo, producción de preparaciones, mermas, food cost por producto, inventario valorizado y kardex.',
        img: 'costos.jpg',
        steps: [
            '<b>Recetas</b>: elige un plato y agrega sus insumos con cantidad neta y % de merma. Ves en vivo el costo por porción, el food cost y el precio sugerido.',
            '<b>Ingreso de compra</b>: proveedor, factura y una línea por producto con cantidad, unidad y costo sin IVA → <b>Registrar ingreso</b>. Recalcula el costo promedio.',
            '<b>Producción</b>: para preparaciones (salsas, masas…): lotes y cantidad real → <b>Registrar producción</b>.',
            '<b>Mermas</b>: producto, cantidad, categoría (vencido, dañado, derrame…) y motivo → <b>Registrar</b>.',
            '<b>Food cost</b>: margen por producto en un periodo, contra la meta de la sede.',
            '<b>Inventario valorizado</b> y <b>Kardex</b>: valor del stock y movimientos con costo y saldo.'
        ],
        actions: [], sections: [],
        warnings: ['Las ventas anteriores a la versión 2.1 aparecen como costo ESTIMADO.', 'Anular una producción requiere permiso total.']
    },
    {
        id: 'costohab', vista: 'costohab', icon: 'calculator', color: '#285e61', role: 'admin',
        ruta: 'Panel → COSTO POR HABITACIÓN',
        title: 'Costo por habitación ocupada (CPOR)',
        purpose: 'Cuánto cuesta cada noche vendida: kit de amenities por tipo, materiales de mantenimiento, desayunos incluidos y gastos del área de habitaciones, comparado con el ingreso.',
        img: 'costohab.jpg',
        steps: [
            '<b>Kit por tipo</b>: define qué insumos (jabón, shampoo, papel…) o conceptos fijos (lavandería) consume cada tipo por salida o por noche.',
            '<b>CPOR vs ingreso</b>: elige el rango y pulsa <b>Calcular</b>: costo por ocupación, margen y de dónde sale el costo, por tipo y por habitación.',
            '<b>Limpiezas</b>: cada limpieza registrada, con faltantes de kit.',
            '<b>Gastos y reparto</b>: cómo cuenta un momento y si se reparten los gastos no distribuidos.'
        ],
        actions: [], sections: [],
        warnings: ['Los egresos sin centro de costo no entran al CPOR: clasifícalos en Configuración → Clasificar movimientos.']
    },
    {
        id: 'activos', vista: 'activos', icon: 'couch', color: '#744210', role: 'admin',
        ruta: 'Panel → ACTIVOS',
        title: 'Activos fijos',
        purpose: 'Registro de muebles, equipos y vehículos con foto, ubicación, responsable, depreciación mensual en línea recta, traslados, bajas y ventas, etiquetas con QR y reporte oficial.',
        img: 'activos.jpg',
        steps: [
            '<b>NUEVO ACTIVO</b>: nombre, marca, modelo, serie, valor, cantidad, tipo, estado, condición, fecha de compra, ubicación, vida útil, responsable y foto.',
            '<b>LEVANTAMIENTO MÓVIL</b>: muestra un QR para hacer el inventario físico con el celular (foto + datos, funciona sin conexión).',
            '<b>DEPRECIACIÓN</b>: elige año y mes → <b>Ver plan</b> → <b>Ejecutar</b> (una vez al mes).',
            'Para retirar un activo: <b>Dar de baja / Vender</b> con motivo; una venta registra el ingreso en Finanzas.',
            '<b>IMPRIMIR ETIQUETAS</b> y <b>REPORTE OFICIAL</b> (agrupado por tipo, con fotos).'
        ],
        actions: [], sections: [],
        warnings: ['Editar, dar de baja y depreciar son acciones del administrador y quedan auditadas.']
    },

    // ===================== COMERCIAL =====================
    {
        id: 'crm', vista: 'crm', icon: 'address-book', color: '#3182ce', role: 'all',
        ruta: 'Panel → CRM',
        title: 'CRM de huéspedes',
        purpose: 'Ficha de cada huésped con su historial de estadías, gasto, clasificación (VIP, frecuente…), segmento, notas, permisos de promociones y cumpleaños próximos.',
        img: 'crm.jpg',
        steps: [
            'Busca por nombre, documento o teléfono. Cada tarjeta muestra clasificación, segmento e íconos de permiso de WhatsApp y correo.',
            'Abre la ficha: <b>Historial de Estadías</b>, <b>Notas</b> (agregar una nota interna) y <b>Promociones</b> (permiso y campañas recibidas).',
            '<b>Editar</b> corrige teléfono, correo, procedencia o fecha de nacimiento. <b>Correo</b> envía un mensaje de bienvenida, oferta o cumpleaños.',
            'La pestaña <b>Cumpleaños próximos</b> lista los de los próximos 30 días.'
        ],
        actions: [], sections: [],
        warnings: ['Marca el permiso de promociones solo si el huésped aceptó. Los correos nunca mencionan estadías ni acompañantes.']
    },
    {
        id: 'campanas', vista: 'campanas', icon: 'paper-plane', color: '#38a169', role: 'admin',
        ruta: 'Panel → CAMPAÑAS',
        title: 'Campañas por WhatsApp y correo',
        purpose: 'Envío de ofertas, cumpleaños y reactivación a los huéspedes que aceptaron recibirlas, con segmentos inteligentes, envío pausado para cuidar el número y resultados (respuestas, bajas y clientes que volvieron).',
        img: 'campanas.jpg',
        steps: [
            '<b>Nueva campaña</b> → <b>1. Mensaje</b>: canal, tipo, nombre interno, descuento, texto con <b>{nombre}</b>, <b>{hotel}</b>, <b>{descuento}</b> e imagen opcional. A la derecha ves cómo lo recibirá el cliente.',
            '<b>2. A quién</b>: segmento (campeón, leal, en riesgo, dormido…), visitas, gasto, días sin venir, cumpleaños, procedencia. <b>Calcular destinatarios</b> muestra cuántos y por qué se descartan otros.',
            '<b>3. Cuándo</b>: ahora o programada → <b>Crear campaña</b>. El avance se ve en <b>Campañas</b> y se puede pausar, reanudar o cancelar.',
            '<b>Automatizaciones</b>: cumpleaños, reactivación y post-estadía, todos los días desde las 8:00.',
            '<b>Ajustes y bajas</b>: tope diario, esperas, horario de envío y lista de personas que pidieron no recibir más.'
        ],
        actions: [], sections: [],
        warnings: ['Solo reciben quienes aceptaron. Todo WhatsApp termina con "responde SALIR" y quien responde SALIR no recibe más.', 'La campaña se pausa sola si hay muchos fallos o bajas: revisa el mensaje antes de reanudar.']
    },
    {
        id: 'tarifas', vista: 'tarifas', icon: 'chart-line', color: '#dd6b20', role: 'admin',
        ruta: 'Panel → TARIFAS DINÁMICAS',
        title: 'Tarifas dinámicas',
        purpose: 'El sistema sugiere subir o bajar el precio de cada noche según temporada, día de la semana y ocupación; el administrador aprueba. El precio aprobado vale para recepción, reservas, portal web y bot.',
        img: 'tarifas.jpg',
        steps: [
            '<b>Calendario</b>: cada casilla es el precio vigente de un tipo en una noche; ▲/▼ indica una sugerencia pendiente.',
            'Aprueba con <b>Aprobar todas las sugerencias</b> o marca casillas y <b>Aprobar sugerencia de lo marcado</b>. Doble clic = <b>Precio manual</b> (con motivo). <b>Volver a base</b> quita el ajuste.',
            '<b>Reglas</b>: temporada / fechas especiales, día de la semana u ocupación esperada, con su % de ajuste.',
            '<b>Límites y ajustes</b>: piso y techo por tipo, baja y subida máximas, redondeo.',
            '<b>Historial</b> y <b>Descuentos en recepción</b> (check-ins cobrados por debajo de la tarifa).'
        ],
        actions: [], sections: [],
        warnings: ['Nunca cambia noches pasadas ni reservas ya hechas (tienen tarifa garantizada).']
    },

    // ===================== FINANZAS Y CONTROL =====================
    {
        id: 'facturacion', vista: 'facturacion', icon: 'file-invoice', color: '#2b6cb0', role: 'admin',
        ruta: 'Panel → FACTURACIÓN',
        title: 'Facturación electrónica SRI',
        purpose: 'Emisión de facturas, notas de crédito, notas de débito y retenciones electrónicas autorizadas por el SRI, con IVA por producto, cargo por servicio, RIDE en PDF (traducido) y ticket térmico.',
        img: 'facturacion.jpg',
        steps: [
            '<b>FIRMA DIGITAL & AMBIENTE</b>: carga la firma electrónica (.p12), su clave, el ambiente (pruebas o producción) y el establecimiento/punto de emisión.',
            'La factura de hospedaje se emite en el check-out (casilla <b>Emitir Factura SRI</b>).',
            '<b>FACTURA MANUAL</b>: datos del cliente, forma de pago y detalle (producto del inventario o descripción libre, cantidad, precio con IVA y tarifa de IVA). Opcional: <b>cargo por servicio %</b>. Pulsa <b>GENERAR Y FIRMAR FACTURA SRI</b>.',
            '<b>COMPROBANTES EMITIDOS</b>: busca, descarga el RIDE (en el idioma elegido), reenvía por correo o imprime el ticket 🧾. <b>SINCRONIZAR EMISIONES</b> consulta las pendientes.',
            '<b>NOTAS DE CRÉDITO</b> / <b>NOTAS DE DÉBITO</b>: busca la factura, motivo e ítems → emitir. <b>RETENCIONES / COMPRAS</b>: retenciones a proveedores.'
        ],
        actions: [], sections: [],
        warnings: ['Revisa el documento del cliente antes de firmar: una factura autorizada solo se corrige con nota de crédito.', 'La factura manual no descarga inventario: solo arma el comprobante.']
    },
    {
        id: 'finanzas', vista: 'reportes', icon: 'chart-pie', color: '#2f855a', role: 'admin',
        ruta: 'Panel → FINANZAS',
        title: 'Finanzas (dashboard, cierres, deudores, SRI y ATS)',
        purpose: 'Vista administrativa del dinero: producción, recaudación, egresos, cartera y neto del periodo; movimientos de todas las cajas; cierre maestro mensual; rubros; deudores; ATS y consolidado fiscal.',
        img: 'finanzas.jpg',
        steps: [
            '<b>DASHBOARD</b>: elige el periodo. Ves producción total, recaudación real, egresos, cartera pendiente y disponible neto, la auditoría de movimientos, la recaudación por método y los arqueos.',
            '<b>NUEVO MOVIMIENTO</b>: ingreso o gasto administrativo con rubro y centro de costo.',
            '<b>EJECUTAR CIERRE</b>: cierre maestro del periodo (el día 1 de cada mes). Congela las cifras; lo cerrado ya no se puede anular.',
            '<b>DEUDORES</b>: folios con saldo. Desde aquí se registra un abono o se pasa a <b>cuentas por cobrar</b>.',
            '<b>RUBROS</b>: categorías de ingresos y gastos. <b>SRI</b>: historial de comprobantes. <b>ATS</b>: año y mes → vista previa → <b>GENERAR ARCHIVO ATS</b> → descargar ZIP para el SRI. <b>CONSOLIDADO</b>: resumen fiscal.'
        ],
        actions: [], sections: [],
        warnings: ['Haz el cierre maestro solo cuando el periodo esté revisado: después los movimientos quedan blindados.']
    },
    {
        id: 'kpi', vista: 'kpi', icon: 'tachometer-alt', color: '#553c9a', role: 'admin',
        ruta: 'Panel → KPI METRICS',
        title: 'KPI (métricas de rendimiento)',
        purpose: 'Ocupación, tarifa media diaria (ADR), RevPAR e ingresos de hospedaje de un periodo, con gráficos por día, tipo de habitación, procedencia y día de la semana. Exporta PDF y CSV.',
        img: 'kpi.jpg',
        steps: ['Elige el rango y pulsa <b>CALCULAR</b>.', 'Toca un gráfico para ver el detalle.', 'Exporta con <b>PDF</b> o <b>CSV</b>.'],
        actions: [], sections: [], warnings: []
    },
    {
        id: 'indicadores', vista: 'indicadores', icon: 'chart-area', color: '#2c5282', role: 'admin',
        ruta: 'Panel → INDICADORES',
        title: 'Indicadores (resultado, tendencia, metas)',
        purpose: 'Tablero gerencial: ocupación, ADR, RevPAR, TRevPAR, GOP y resultado por centro de costo, comparado con el periodo anterior, el año anterior y las metas; tendencia de 12 meses, canales y pronóstico.',
        img: 'indicadores.jpg',
        steps: [
            'Elige <b>Este mes</b>, <b>Mes anterior</b>, <b>Últimos 30 días</b>, <b>Este año</b> o un rango y pulsa <b>Ver</b>.',
            '<b>Resumen</b>: indicadores con flechas de comparación y día por día. <b>Resultado por centro</b>: ingresos y gastos por área (USALI).',
            '<b>Tendencia 12 meses</b>, <b>Canales y pronóstico</b> (de dónde vienen las estadías y comisión, y los próximos 30 días).',
            '<b>Metas</b>: presupuesto mensual de ocupación, ADR e ingresos.'
        ],
        actions: [], sections: [],
        warnings: ['La pantalla indica si el resultado sale de la contabilidad o es un estimado en base caja.']
    },
    {
        id: 'cierredia', vista: 'cierredia', icon: 'moon', color: '#1a202c', role: 'admin',
        ruta: 'Panel → CIERRE DEL DÍA',
        title: 'Cierre del día (auditoría nocturna)',
        purpose: 'Foto sellada de cada día terminado (ocupación, ingresos, caja) con los hallazgos que hay que revisar: salidas vencidas, cajas abiertas, posibles no-show, descuentos, cortesías y más.',
        img: 'cierredia.jpg',
        steps: [
            'Elige el día (normalmente ayer): ves la foto y los <b>hallazgos</b> por gravedad (ALTA, MEDIA, INFO).',
            'Corrige lo que se pueda (cerrar la caja olvidada, check-out vencido) y pulsa <b>Cerrar el día</b>. Los hallazgos ALTA exigen una observación.',
            'Marca las reservas que no llegaron como <b>no-show</b>.',
            '<b>Cierre automático</b>: si nadie lo cerró, el sistema cierra ayer solo a la hora configurada.',
            'Un día cerrado se puede <b>Reabrir</b> con motivo; queda una versión nueva y la anterior se conserva.'
        ],
        actions: [], sections: [],
        warnings: ['La verificación compara las cifras de hoy con las selladas: si alguien cambió algo después, lo muestra.']
    },
    {
        id: 'contabilidad', vista: 'contabilidad', icon: 'book', color: '#4a5568', role: 'admin',
        ruta: 'Panel → CONTABILIDAD',
        title: 'Contabilidad de partida doble',
        purpose: 'Asientos automáticos desde la operación (caja, compras, inventario, depreciación) sin cambiar el trabajo diario: libro diario, mayor, balances, resultados por centro de costo y cierre de periodos.',
        img: 'contabilidad.jpg',
        steps: [
            '<b>Estado</b>: asistente de inicio (fecha de inicio y apertura) y conciliaciones.',
            '<b>Libro diario</b>: asientos por fecha y origen; <b>Asiento manual</b> con cuadre en vivo.',
            '<b>Libro mayor</b> por cuenta; <b>Balances</b>: resultados por centro, comprobación, balance general y CSV.',
            '<b>Plan de cuentas</b> y <b>Cuentas automáticas</b> (qué cuenta usa cada tipo de movimiento y cada rubro).',
            '<b>Periodos</b>: <b>Cerrar mes</b> terminado; reabrir exige motivo.'
        ],
        actions: [], sections: [],
        warnings: ['Nada se borra: un documento eliminado anula o revierte su asiento. En un periodo cerrado no se escribe.']
    },
    {
        id: 'personal', vista: 'personal', icon: 'user-tie', color: '#2d3748', role: 'admin',
        ruta: 'Panel → PERSONAL',
        title: 'Personal y nómina',
        purpose: 'Empleados con salario, afiliación al IESS y beneficios mensualizados; adelantos, bonos, descuentos y horas extra; cálculo y pago de la nómina y liquidación final según la ley ecuatoriana.',
        img: 'personal.jpg',
        steps: [
            '<b>Nuevo Empleado</b>: datos, salario, fecha de ingreso, afiliación IESS y décimos / fondo de reserva mensualizados.',
            '<b>Registrar Movimiento</b>: adelanto, bono, descuento u horas. Marca "¿Ya se entregó el dinero?" para que salga de la caja.',
            '<b>Liquidación de Nómina</b>: periodo → <b>Calcular</b> → pagar. <b>Historial de Pagos</b>.',
            '<b>Egresos sin vincular</b>: adelantos que se registraron en caja sin pasar por Personal; vincúlalos al empleado.'
        ],
        actions: [], sections: [],
        warnings: ['Registra los adelantos desde Personal (no como gasto suelto en caja) para que se descuenten en la nómina del periodo correcto.']
    },
    {
        id: 'auditoria', vista: 'auditoria', icon: 'shield-alt', color: '#9b2c2c', role: 'admin',
        ruta: 'Panel → AUDITORÍA',
        title: 'Auditoría y prueba de integridad',
        purpose: 'Bitácora de todo lo importante (ingresos al sistema, cobros, anulaciones, cambios de configuración) con usuario, sede, fecha e IP, y la prueba de integridad que revisa la base completa.',
        img: 'auditoria.jpg',
        steps: [
            'Filtra por fechas, módulo y pulsa <b>BUSCAR</b>.',
            '<b>PRUEBA DE INTEGRIDAD</b> → <b>REVISAR AHORA</b>: más de 30 revisiones (stock, folios, cajas, reservas, facturas, permisos) con gravedad y "cómo corregir".'
        ],
        actions: [], sections: [],
        warnings: ['La prueba de integridad solo lee: no corrige nada por sí sola.']
    },

    // ===================== ADMINISTRACIÓN =====================
    {
        id: 'usuarios', vista: 'usuarios', icon: 'users-cog', color: '#2a4365', role: 'admin',
        ruta: 'Panel → USUARIOS',
        title: 'Usuarios, roles y permisos',
        purpose: 'Cuentas del personal y qué puede hacer cada rol en cada módulo (0 sin acceso, 1 ver, 2 crear/editar, 3 total), con excepciones por persona.',
        img: 'usuarios.jpg',
        steps: [
            '<b>NUEVO COLABORADOR</b>: datos, usuario, contraseña, rol y sede.',
            '<b>ROLES Y PERMISOS</b>: matriz rol × módulo. Cambia los niveles y pulsa <b>GUARDAR PERMISOS</b>. <b>NUEVO ROL</b> crea uno (puede copiar otro).',
            'Botón 🔑 de una persona: excepciones solo para ella.',
            'Desactiva a quien deja de trabajar (no se borra: su historial se conserva).'
        ],
        actions: [], sections: [],
        warnings: ['Nivel 3 permite anular y cerrar: dalo solo a personas de confianza.']
    },
    {
        id: 'sedes', vista: 'sedes', icon: 'hotel', color: '#1a365d', role: 'admin',
        ruta: 'Panel → SEDES',
        title: 'Sedes y bot de WhatsApp',
        purpose: 'Datos de cada establecimiento (RUC, razón social, régimen, logo, dirección, IVA) que salen en facturas y documentos, y la conexión del bot de WhatsApp del hotel.',
        img: 'sedes.jpg',
        steps: ['<b>AGREGAR SEDE</b> o editar una: logo, RUC, nombre comercial, razón social, régimen SRI, contabilidad, IVA, contacto y dirección.', '<b>Bot de WhatsApp</b>: escanea el QR con el WhatsApp del hotel; <b>Reiniciar Bot</b> si se desconecta.'],
        actions: [], sections: [], warnings: ['Los datos fiscales deben coincidir con el RUC: salen en cada factura.']
    },
    {
        id: 'configsede', vista: 'configsede', icon: 'sliders-h', color: '#4c51bf', role: 'admin',
        ruta: 'Panel → CONFIGURACIÓN',
        title: 'Configuración de la sede',
        purpose: 'Métodos de pago con su comisión, canales de venta, channel manager, centros de costo, clasificación de movimientos y políticas (horas de check-in / check-out, corte de madrugada, depósito, propina, cancelación).',
        img: 'configsede.jpg',
        steps: [
            '<b>Métodos de pago</b>: activa los que usa el hotel, su grupo y comisión → <b>Guardar métodos</b>.',
            '<b>Canales y motores</b>: OTAs con su comisión y la clave del webhook del channel manager.',
            '<b>Centros de costo</b> y <b>Clasificar movimientos</b> (asignar centro a lo que quedó sin centro).',
            '<b>Políticas</b>: hora de check-out, corte de madrugada, depósito, propina sugerida y política de cancelación → <b>Guardar políticas</b>.'
        ],
        actions: [], sections: [], warnings: ['La hora de check-out y el corte de madrugada cambian la salida programada de los check-ins nuevos.']
    },
    {
        id: 'impresoras', vista: 'impresoras', icon: 'print', color: '#2b6cb0', role: 'all',
        ruta: 'Panel → IMPRESORAS',
        title: 'Impresoras de este equipo',
        purpose: 'Cada equipo elige qué impresora usa para recibos, cocina, etiquetas y documentos (térmica 80/58 mm, matricial, etiquetadora o el cuadro normal de impresión).',
        img: 'impresoras.jpg',
        steps: ['Para cada uso elige el tipo y la impresora, caracteres por línea, copias, tildes y corte.', 'Pulsa <b>IMPRIMIR PRUEBA</b> para comprobar.', 'Cada recibo pregunta el formato (80 mm, 58 mm o A4) y lo recuerda.'],
        actions: [], sections: [], warnings: ['Si salen símbolos raros en lugar de tildes, activa "sin tildes".']
    },
    {
        id: 'licencia', vista: 'licencia', icon: 'certificate', color: '#975a16', role: 'admin',
        ruta: 'Panel → LICENCIA',
        title: 'Licencia y actualizaciones',
        purpose: 'Activación de la licencia del servidor y actualización del sistema con un clic cuando hay una versión nueva.',
        img: 'licencia.jpg',
        steps: ['Escribe la <b>clave de licencia</b> (MH-XXXX-…) y pulsa <b>REGISTRAR CLAVE</b>.', 'En <b>Actualizaciones</b>, si hay versión nueva pulsa <b>Actualizar ahora</b> y espera: el servidor se reinicia y la pantalla se recarga sola.'],
        actions: [], sections: [], warnings: ['No apagues el servidor mientras se actualiza.']
    },

    // ===================== MOVILIDAD =====================
    {
        id: 'movil', icon: 'mobile-alt', color: '#38a169', role: 'all',
        ruta: 'App MasterHotel para Android',
        title: 'App móvil',
        purpose: 'La app para celular muestra a cada persona lo de su puesto: limpieza, parqueadero, restaurante y cocina, y al propietario un panel completo con recepción, agenda, finanzas y caja.',
        img: 'movil.jpg',
        steps: [
            'Instala el APK que entrega el administrador, abre la app, escribe la dirección del servidor y entra con tu usuario.',
            '<b>Limpieza</b>: lista de habitaciones en LIMPIEZA; al terminar marca <b>lista</b> (pasa a DISPONIBLE).',
            '<b>Parqueadero</b> y <b>restaurante / cocina</b>: las mismas funciones que en el escritorio, adaptadas al celular.',
            '<b>Propietario</b>: PANEL, RECEPCIÓN (rack, folios y check-in con cobro), AGENDA, FINANZAS (solo lectura), CAJA y MÁS (desayunos, mesas, tienda, parqueo, limpieza, aviso, cambiar de sede).'
        ],
        actions: [], sections: [], warnings: ['Anular o corregir movimientos se hace desde el escritorio.']
    }
];

const GRUPOS_MANUAL = [
    { label: 'Inicio', ids: ['acceso', 'panel', 'rutinas'] },
    { label: 'Operación diaria', ids: ['recepcion', 'reservas', 'agenda', 'habitaciones', 'desayunos', 'caja', 'cxc', 'restaurante', 'parqueadero', 'minibar', 'eventos', 'mantenimiento', 'cerraduras', 'encuestas'] },
    { label: 'Inventario y costos', ids: ['inventario', 'costos', 'costohab', 'activos'] },
    { label: 'Comercial', ids: ['crm', 'campanas', 'tarifas'] },
    { label: 'Finanzas y control', ids: ['facturacion', 'finanzas', 'kpi', 'indicadores', 'cierredia', 'contabilidad', 'personal', 'auditoria'] },
    { label: 'Administración', ids: ['usuarios', 'sedes', 'configsede', 'impresoras', 'licencia'] },
    { label: 'Movilidad', ids: ['movil'] }
];

const GLOSARIO_MANUAL = [
    { t: 'Folio', d: 'Estado de cuenta de una estadía: cargos (hospedaje, consumos) menos pagos = saldo.' },
    { t: 'Rack', d: 'Tablero de habitaciones con su estado en Recepción.' },
    { t: 'Momento', d: 'Alquiler por horas.' },
    { t: 'Corte de madrugada', d: 'Hora antes de la cual un ingreso cuenta como la noche anterior.' },
    { t: 'No-show', d: 'Reserva que no llegó.' },
    { t: 'ADR', d: 'Tarifa media diaria: ingreso de hospedaje ÷ noches vendidas.' },
    { t: 'RevPAR', d: 'Ingreso de hospedaje ÷ habitaciones disponibles.' },
    { t: 'CPOR', d: 'Costo por habitación ocupada.' },
    { t: 'GOP', d: 'Resultado operativo bruto (ingresos − gastos operativos).' },
    { t: 'Food cost', d: 'Costo de lo vendido en cocina ÷ venta neta.' },
    { t: 'Cierre maestro', d: 'Cierre financiero del periodo: congela las cifras.' },
    { t: 'Cuenta por cobrar', d: 'Saldo de un folio a crédito de una empresa o del huésped.' },
    { t: 'Centro de costo', d: 'Área a la que pertenece un ingreso o gasto (habitaciones, A&B, eventos…).' }
];

// ============================================================
// Edición en la nube (SaaS): mismo manual con lo que cambia. manual.js la aplica si existe window.SaaS.
// ============================================================
function edicionSaaS() {
    const M = JSON.parse(JSON.stringify(MODULOS_MANUAL));
    const G = JSON.parse(JSON.stringify(GRUPOS_MANUAL));
    const m = id => M.find(x => x.id === id);
    const acceso = m('acceso');
    acceso.steps = [
        'Abre <b>MasterHotel</b> desde el acceso directo del escritorio (o la app del celular).',
        'Escribe el <b>código de tu hotel</b> (te lo entrega CasRodsoft al activar el servicio), tu <b>usuario</b> y tu <b>contraseña</b>, y presiona <b>INGRESAR</b>.',
        'El equipo ya viene apuntando al servidor en la nube. Solo si soporte te lo pide, usa el botón con la <b>dirección del servidor</b> (arriba a la izquierda) para cambiarla.',
        'Con el botón <b>🌐</b> eliges el idioma de la pantalla (español, inglés, francés, portugués o chino). Se recuerda por equipo.',
        'Al terminar tu turno cierra la sesión con <b>SALIR</b>, sobre todo en equipos compartidos.'
    ];
    acceso.warnings[1] = 'Si al ingresar aparece "no responde el servidor", revisa la conexión a internet del equipo. Los datos están en la nube: no se pierden si el equipo se apaga.';
    const lic = m('licencia');
    lic.title = 'Licencia y pagos del servicio';
    lic.purpose = 'Estado de la suscripción del hotel en la nube y renovación: pago con tarjeta en línea o reporte de una transferencia o depósito.';
    lic.steps = [
        'En <b>1. Elija cuántos meses renovar</b> marca el periodo.',
        '<b>2a. PAGAR CON TARJETA</b> abre el pago en línea (PayPhone). Al confirmarse, la suscripción se extiende sola.',
        '<b>2b. Transferencia o depósito</b>: escribe el número de comprobante, adjunta la imagen o PDF y pulsa <b>REPORTAR PAGO</b>. CasRodsoft lo verifica y extiende el servicio.',
        '<b>Pagos reportados</b> muestra el estado de cada pago.'
    ];
    lic.warnings = ['Las actualizaciones del servidor en la nube las instala CasRodsoft; el equipo de escritorio avisa cuando hay versión nueva.'];
    const cer = m('cerraduras');
    cer.purpose = 'Control de cerraduras Z-Wave (Kwikset HC620) desde la nube: en el hotel se instala el <b>agente de cerraduras</b> en una PC con el controlador USB; el check-in genera el código del huésped, el check-out lo borra y se registra cada apertura.';
    cer.warnings = ['La PC con el agente de cerraduras debe quedar encendida y con internet: sin ella los códigos se cargan cuando vuelva.', 'El código del huésped no vence por fecha: vive hasta el check-out.'];
    const cfg = m('configsede');
    cfg.steps[1] = '<b>Canales y motores</b>: OTAs con su comisión. La clave del channel manager está en <b>Integraciones</b>.';
    m('panel').steps[4] = 'Cuando hay una versión nueva del programa de escritorio aparece el aviso <b>Actualizar</b>: el equipo se actualiza solo y se vuelve a abrir. El servidor en la nube lo actualiza CasRodsoft.';
    m('movil').steps[0] = 'Instala la app que entrega el administrador, escribe el código del hotel y entra con tu usuario.';
    M.splice(M.findIndex(x => x.id === 'licencia'), 0, {
        id: 'integraciones', vista: 'integraciones', icon: 'plug', color: '#4c51bf', role: 'admin',
        ruta: 'Panel → INTEGRACIONES', title: 'Integraciones del hotel',
        purpose: 'Conexiones propias del hotel en la nube: pasarela de pago para cobrar a huéspedes, correo del hotel, channel manager y portal de reservas de la web.',
        img: 'integraciones.jpg',
        steps: [
            '<b>Pasarela de pago</b>: elige PayPhone (Ecuador) o Stripe y escribe sus credenciales. Así funciona COBRAR TARJETA en Caja.',
            '<b>Correo para huéspedes</b>: cuenta Gmail del hotel y su contraseña de aplicación; los correos (reservas, facturas, campañas) salen con el nombre del hotel.',
            'Pulsa <b>GUARDAR INTEGRACIONES</b>.',
            '<b>Channel manager</b>: copia la URL del webhook, el encabezado y la clave para el técnico del channel manager (Booking, Expedia, Airbnb). <b>GENERAR CLAVE NUEVA</b> invalida la anterior.',
            '<b>Portal de reservas</b>: direcciones de disponibilidad y de crear reserva para el botón "Reservar" de la web del hotel.'
        ],
        actions: [], sections: [],
        warnings: ['Generar una clave nueva desconecta el channel manager hasta que el técnico ponga la nueva.', 'Las credenciales se guardan cifradas.']
    });
    G.find(g => g.label === 'Administración').ids.splice(4, 0, 'integraciones');
    return { MODULOS_MANUAL: M, GRUPOS_MANUAL: G, GLOSARIO_MANUAL };
}

if (typeof module !== 'undefined') module.exports = { MODULOS_MANUAL, GRUPOS_MANUAL, GLOSARIO_MANUAL, edicionSaaS };
if (typeof window !== 'undefined') Object.assign(window, { MODULOS_MANUAL, GRUPOS_MANUAL, GLOSARIO_MANUAL });
