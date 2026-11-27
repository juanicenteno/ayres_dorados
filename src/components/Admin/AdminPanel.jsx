import { useCallback, useEffect, useRef, useState } from "react";
import s from "./Admin.module.css";

const API = "/api/admin";
const DIAS = ["DO", "LU", "MA", "MI", "JU", "VI", "SA"];

async function api(ruta, opciones = {}) {
  const r = await fetch(API + ruta, {
    credentials: "same-origin",
    headers: { "Content-Type": "application/json" },
    ...opciones,
  });
  if (r.status === 401) throw new Error("SESION");
  if (!r.ok) {
    const datos = await r.json().catch(() => ({}));
    throw new Error(datos.detail || `Error ${r.status}`);
  }
  return r.json();
}

const fecha = (iso) => {
  if (!iso) return "";
  const [a, m, d] = iso.slice(0, 10).split("-");
  return `${d}/${m}${a !== String(new Date().getFullYear()) ? "/" + a : ""}`;
};
const fechaHora = (t) => (t ? `${fecha(t)} ${t.slice(11, 16)}` : "");
const isoLocal = (d) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const diaSemana = (iso) => DIAS[new Date(iso + "T12:00:00").getDay()];
const plata = (n, moneda) =>
  `${moneda === "USD" ? "US$" : "$"} ${Math.round(n).toLocaleString("es-AR")}`;

/* ------------------------------------------------------------------ login */

function Login({ alEntrar }) {
  const [usuario, setUsuario] = useState("");
  const [clave, setClave] = useState("");
  const [error, setError] = useState("");
  const [enviando, setEnviando] = useState(false);

  const entrar = async (e) => {
    e.preventDefault();
    setEnviando(true);
    setError("");
    try {
      alEntrar(await api("/login", { method: "POST", body: JSON.stringify({ usuario, clave }) }));
    } catch (err) {
      setError(err.message === "SESION" ? "Usuario o clave incorrectos" : err.message);
    } finally {
      setEnviando(false);
    }
  };

  return (
    <div className={s.loginFondo}>
      <form className={s.login} onSubmit={entrar}>
        <img src="/favicon.png" alt="" className={s.loginLogo} />
        <h1>Panel de reservas</h1>
        <p>Ayres Dorados</p>
        <label>
          Usuario
          <input value={usuario} onChange={(e) => setUsuario(e.target.value)} autoComplete="username" required />
        </label>
        <label>
          Clave
          <input type="password" value={clave} onChange={(e) => setClave(e.target.value)}
                 autoComplete="current-password" required />
        </label>
        {error && <div className={s.error}>{error}</div>}
        <button className={s.botonGrande} disabled={enviando}>{enviando ? "Entrando..." : "Entrar"}</button>
      </form>
    </div>
  );
}

/* ------------------------------------------------------------------ hoy */

function EstadoBot({ corrida, modo }) {
  if (!corrida) return <div className={`${s.estado} ${s.rojo}`}>El bot todavia no corrio.</div>;
  const minutos = Math.round((Date.now() - new Date(corrida.fecha.replace(" ", "T"))) / 60000);
  const viejo = minutos > 120 || !corrida.ok;
  return (
    <div className={`${s.estado} ${viejo ? s.rojo : s.verde}`}>
      {corrida.ok ? "✅" : "⚠️"} Ultima revision del bot: <b>{fechaHora(corrida.fecha)}</b>
      {" "}(hace {minutos < 60 ? `${minutos} min` : `${Math.round(minutos / 60)} h`})
      {modo === "SIMULACION" && " · MODO SIMULACION (no escribe en el Drive)"}
      {viejo && <div><b>El bot no esta funcionando bien. Avisar al administrador.</b></div>}
      {!corrida.ok && <div className={s.chico}>{corrida.error}</div>}
    </div>
  );
}

function ListaHuespedes({ titulo, lista, vacio }) {
  return (
    <div className={s.caja}>
      <h3>{titulo}</h3>
      {lista.length === 0 ? <p className={s.gris}>{vacio}</p> : (
        <ul className={s.lista}>
          {lista.map((r) => (
            <li key={r.nro}>
              <b>{r.pasajero}</b>
              <span>{r.cant_hab} hab. {r.donde?.length ? `· ${r.donde.join(", ")}` : "· sin habitacion asignada en TA"}</span>
              <span className={s.gris}>#{r.nro} · {fecha(r.llegada)} al {fecha(r.salida)} · {r.origen}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function Hoy({ irA, version }) {
  const [d, setD] = useState(null);
  useEffect(() => { api("/hoy").then(setD).catch(() => {}); }, [version]);
  if (!d) return <p className={s.cargando}>Cargando...</p>;
  const cap = d.capacidad?.habitaciones?.length || 20;
  const ocup = d.ocupacion?.ta ?? d.en_casa;
  const lleno = ocup >= cap;
  return (
    <>
      <EstadoBot corrida={d.corrida} modo={d.modo} />
      <div className={s.tarjetas}>
        <div className={`${s.tarjeta} ${lleno ? s.tAmarilla : s.tVerde}`}>
          <span className={s.numero}>{ocup}/{cap}</span>
          <span>habitaciones ocupadas esta noche</span>
          <span className={s.chico}>+ {d.capacidad?.departamentos?.length ?? 0} departamentos (solo en el Drive)</span>
        </div>
        <div className={s.tarjeta}><span className={s.numero}>{d.llegan.length}</span><span>llegan hoy</span></div>
        <div className={s.tarjeta}><span className={s.numero}>{d.salen.length}</span><span>salen hoy</span></div>
        <button className={`${s.tarjeta} ${d.alertas.rojas ? s.tRoja : d.alertas.sin_revisar ? s.tAmarilla : s.tVerde}`}
                onClick={() => irA("alertas")}>
          <span className={s.numero}>{d.alertas.sin_revisar}</span>
          <span>alertas sin revisar</span>
          {d.alertas.rojas > 0 && <span className={s.chico}><b>{d.alertas.rojas} urgentes</b></span>}
        </button>
      </div>
      <div className={s.dosColumnas}>
        <ListaHuespedes titulo="🛬 Llegan hoy" lista={d.llegan} vacio="Nadie llega hoy." />
        <ListaHuespedes titulo="🛫 Salen hoy" lista={d.salen} vacio="Nadie sale hoy." />
      </div>
    </>
  );
}

/* ------------------------------------------------------------------ alertas */

function Alertas({ alCambiar, version }) {
  const [lista, setLista] = useState(null);
  const [cerradas, setCerradas] = useState(false);
  const cargar = useCallback(() => api(`/alertas?cerradas=${cerradas}`).then(setLista), [cerradas]);
  useEffect(() => { setLista(null); cargar(); }, [cargar]);
  useEffect(() => { if (version) cargar().catch(() => {}); }, [version]); // refresca sin parpadear

  const marcar = async (id, accion) => {
    await api(`/alertas/${id}/${accion}`, { method: "POST" });
    await cargar();
    alCambiar?.();
  };

  return (
    <>
      <div className={s.filtros}>
        <button className={!cerradas ? s.activo : ""} onClick={() => setCerradas(false)}>Pendientes</button>
        <button className={cerradas ? s.activo : ""} onClick={() => setCerradas(true)}>Ya cerradas</button>
      </div>
      {!lista ? <p className={s.cargando}>Cargando...</p> : lista.length === 0 ? (
        <div className={`${s.estado} ${s.verde}`}>✅ No hay alertas {cerradas ? "cerradas" : "pendientes"}.</div>
      ) : lista.map((a) => (
        <div key={a.id} className={`${s.alerta} ${s[a.nivel]} ${a.revisado_por && !cerradas ? s.revisada : ""}`}>
          <div className={s.alertaTipo}>{a.nivel === "rojo" ? "🚨 " : a.nivel === "gris" ? "📋 " : "⚠️ "}{a.tipo}</div>
          <div className={s.alertaTexto}>{a.texto}</div>
          {a.que_hacer && <div className={s.queHacer}>👉 {a.que_hacer}</div>}
          <div className={s.alertaPie}>
            <span>Detectada: {fechaHora(a.aparecio)}</span>
            {a.revisado_por && <span>👁 Revisada por <b>{a.revisado_por}</b> el {fechaHora(a.revisado_en)}</span>}
            {a.resuelto_por && <span>✅ Resuelta por <b>{a.resuelto_por}</b> el {fechaHora(a.resuelto_en)}</span>}
            {cerradas && <span>Dejo de aparecer: {fechaHora(a.cerrada)}</span>}
          </div>
          {!cerradas && (
            <div className={s.botones}>
              {!a.revisado_por && <button onClick={() => marcar(a.id, "revisar")}>👁 Ya lo vi</button>}
              {!a.resuelto_por && <button className={s.verdeBoton} onClick={() => marcar(a.id, "resolver")}>✅ Ya lo resolvi</button>}
            </div>
          )}
        </div>
      ))}
      {!cerradas && <p className={s.gris}>Una alerta desaparece sola cuando el bot ve que se corrigio (en TA o en el Drive).</p>}
    </>
  );
}

/* ------------------------------------------------------------------ calendario */

const MESES_NOMBRE = ["Enero", "Febrero", "Marzo", "Abril", "Mayo", "Junio", "Julio", "Agosto",
  "Septiembre", "Octubre", "Noviembre", "Diciembre"];
const DIAS_LARGO = ["domingo", "lunes", "martes", "miercoles", "jueves", "viernes", "sabado"];

// texto: para pantalla grande · corto: para celular (la celda es angosta)
function estadoNoche(n, total, nDeptos) {
  if (n == null) return { clase: s.sinDatos, texto: "sin datos", corto: "—" };
  if (n > total + nDeptos) return { clase: s.rojo, texto: "SOBREVENTA", corto: "SOBRE" };
  if (n > total) return { clase: s.amarillo, texto: `Usa ${n - total} depto${n - total > 1 ? "s" : ""}`, corto: `+${n - total} dpto` };
  if (n === total) return { clase: s.completo, texto: "COMPLETO", corto: "LLENO" };
  const quedan = total - n;
  return { clase: quedan <= 2 ? s.naranjaClaro : s.verde, texto: `Quedan ${quedan}`,
           corto: <><b className={s.cortoNum}>{quedan}</b><small>libres</small></> };
}

function Calendario({ version }) {
  const hoyIso = isoLocal(new Date());
  const [mes, setMes] = useState(() => { const h = new Date(); return new Date(h.getFullYear(), h.getMonth(), 1); });
  const [d, setD] = useState(null);
  const [abierto, setAbierto] = useState(null);
  const diasMes = new Date(mes.getFullYear(), mes.getMonth() + 1, 0).getDate();
  useEffect(() => {
    api(`/calendario?desde=${isoLocal(mes)}&dias=${diasMes}`).then(setD).catch(() => {});
  }, [version, mes]);
  const cambiarMes = (delta) => {
    setAbierto(null); setD(null); setMes(new Date(mes.getFullYear(), mes.getMonth() + delta, 1));
  };
  if (!d) return <p className={s.cargando}>Cargando...</p>;
  const habs = d.capacidad.habitaciones || [];
  const deptos = d.capacidad.departamentos || [];
  const total = habs.length;
  const vacios = (mes.getDay() + 6) % 7; // dias en blanco antes del 1 (la semana empieza el lunes)

  return (
    <>
      <div className={s.mesNav}>
        <button onClick={() => cambiarMes(-1)} aria-label="Mes anterior">◀</button>
        <h2>{MESES_NOMBRE[mes.getMonth()]} {mes.getFullYear()}</h2>
        <button onClick={() => cambiarMes(1)} aria-label="Mes siguiente">▶</button>
      </div>
      <p className={s.gris}>
        En cada dia: <b>cuantas habitaciones quedan libres</b> esa noche segun Todo Alojamiento (el hotel
        tiene {total}). Toca un dia para ver quien esta en cada habitacion.
      </p>
      <div className={s.mes}>
        {["Lunes", "Martes", "Miercoles", "Jueves", "Viernes", "Sabado", "Domingo"].map((n) => (
          <div key={n} className={s.mesCabecera}>
            <span className={s.largo}>{n}</span><span className={s.corto}>{n.slice(0, 2)}</span>
          </div>
        ))}
        {Array.from({ length: vacios }, (_, i) => <div key={`v${i}`} />)}
        {d.dias.map((dia) => {
          const pasado = dia.fecha < hoyIso;
          const est = pasado ? { clase: s.pasado, texto: "", corto: "" } : estadoNoche(dia.ta, total, deptos.length);
          return (
            <button key={dia.fecha} disabled={pasado}
                    className={`${s.diaCelda} ${est.clase} ${dia.fecha === hoyIso ? s.esHoy : ""} ${abierto === dia.fecha ? s.diaAbierto : ""}`}
                    onClick={() => setAbierto(abierto === dia.fecha ? null : dia.fecha)}>
              <span className={s.diaNum}>{Number(dia.fecha.slice(8))}{dia.fecha === hoyIso && <i>HOY</i>}</span>
              <span className={s.diaEstado}>
                <span className={s.largo}>{est.texto}</span>
                <span className={`${s.corto} ${s.cortoEstado}`}>{est.corto}</span>
              </span>
              {!pasado && dia.ta != null && (
                <>
                  <span className={s.diaSub}>{dia.ta} de {total} vendidas</span>
                  <span className={s.barra}><i style={{ width: `${Math.min(100, (100 * dia.ta) / total)}%` }} /></span>
                </>
              )}
            </button>
          );
        })}
      </div>
      <div className={s.leyenda}>
        <span className={s.verde}>Hay lugar</span>
        <span className={s.naranjaClaro}>Quedan 1 o 2</span>
        <span className={s.completo}>Completo ({total} de {total})</span>
        <span className={s.amarillo}>Completo y usa departamentos</span>
        <span className={s.rojo}>Sobreventa: no alcanzan ni los deptos</span>
      </div>

      {abierto && (() => {
        const dia = d.dias.find((x) => x.fecha === abierto);
        const det = dia.detalle;
        const vendidas = dia.ta ?? 0;
        const asignadas = Object.keys(det.habitaciones).length;
        const libresReales = Math.max(total - vendidas, 0);
        const fechaLarga = `${DIAS_LARGO[new Date(abierto + "T12:00:00").getDay()]} ${Number(abierto.slice(8))} de `
          + MESES_NOMBRE[Number(abierto.slice(5, 7)) - 1].toLowerCase();
        const veces = (n) => det.sin_asignar.filter((x) => x === n).length;
        return (
          <div className={s.caja}>
            <div className={s.detalleTitulo}>
              <h3>Noche del {fechaLarga}</h3>
              <button onClick={() => setAbierto(null)}>Cerrar ✕</button>
            </div>
            <div className={s.resumenDia}>
              <div><b>{vendidas}</b><span>vendidas de {total}</span></div>
              <div><b>{libresReales}</b><span>libres</span></div>
              <div><b>{asignadas}</b><span>con habitacion asignada en TA</span></div>
              <div><b>{det.sin_asignar.length}</b><span>sin habitacion asignada</span></div>
              {vendidas > total && <div className={s.amarillo}><b>{vendidas - total}</b><span>van a departamento</span></div>}
            </div>
            <h4>Habitaciones (segun Todo Alojamiento)</h4>
            <div className={s.grillaHabs}>
              {habs.map((h) => (
                <div key={h} className={det.habitaciones[h] ? s.ocupada : s.libre}>
                  <b>{h}</b>
                  <span>{det.habitaciones[h] || (libresReales > 0 ? "sin nadie asignado" : "sin asignar (hotel completo)")}</span>
                </div>
              ))}
            </div>
            {det.sin_asignar.length > 0 && (
              <div className={`${s.estado} ${s.amarillo}`} style={{ marginTop: 12 }}>
                <b>Vendidas en TA sin habitacion asignada ({det.sin_asignar.length}):</b>{" "}
                {[...new Set(det.sin_asignar)].map((n) => `${n}${veces(n) > 1 ? ` x${veces(n)}` : ""}`).join(", ")}
              </div>
            )}
            <h4>Departamentos <span className={s.chico}>(no estan en TA: segun el Drive)</span></h4>
            <div className={s.grillaHabs}>
              {deptos.map((h) => (
                <div key={h} className={det.deptos[h] ? s.ocupada : s.libre}>
                  <b>{h}</b><span>{det.deptos[h] ? det.deptos[h].split(" / ")[0] : "libre"}</span>
                </div>
              ))}
            </div>
          </div>
        );
      })()}
    </>
  );
}

/* ------------------------------------------------------------------ reservas */

function Reservas({ version }) {
  const [q, setQ] = useState("");
  const [lista, setLista] = useState(null);
  useEffect(() => {
    const t = setTimeout(() => api(`/reservas?q=${encodeURIComponent(q)}&desde=${isoLocal(new Date(Date.now() - 864e5 * 7))}`).then(setLista).catch(() => {}), 300);
    return () => clearTimeout(t);
  }, [q, version]);
  return (
    <>
      <input className={s.buscador} placeholder="Buscar por nombre, empresa o numero de reserva..."
             value={q} onChange={(e) => setQ(e.target.value)} />
      {!lista ? <p className={s.cargando}>Cargando...</p> : (
        <div className={s.tablaScroll}>
          <table className={s.tabla}>
            <thead><tr><th>#</th><th>Huesped</th><th>Llega</th><th>Sale</th><th>Hab.</th><th>Origen</th><th>Estado</th></tr></thead>
            <tbody>
              {lista.map((r) => (
                <tr key={r.nro} className={r.cancelada ? s.tachada : ""}>
                  <td>{r.nro}</td>
                  <td><b>{r.pasajero}</b>{r.empresa && <div className={s.chico}>{r.empresa}</div>}</td>
                  <td>{diaSemana(r.llegada)} {fecha(r.llegada)}</td>
                  <td>{diaSemana(r.salida)} {fecha(r.salida)}</td>
                  <td>{r.cant_hab}{r.habitaciones?.length ? ` (${r.habitaciones.join(", ")})` : ""}</td>
                  <td>{r.origen}</td>
                  <td>{r.cancelada ? "❌ Cancelada" : "✅ Confirmada"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}

/* ------------------------------------------------------------------ reportes */

function rangoRapido(cual) {
  const hoy = new Date();
  const y = hoy.getFullYear(), m = hoy.getMonth();
  if (cual === "hoy") return [isoLocal(hoy), isoLocal(hoy)];
  if (cual === "semana") {
    const lunes = new Date(hoy); lunes.setDate(hoy.getDate() - ((hoy.getDay() + 6) % 7));
    const domingo = new Date(lunes); domingo.setDate(lunes.getDate() + 6);
    return [isoLocal(lunes), isoLocal(domingo)];
  }
  if (cual === "mes") return [isoLocal(new Date(y, m, 1)), isoLocal(new Date(y, m + 1, 0))];
  if (cual === "mesPasado") return [isoLocal(new Date(y, m - 1, 1)), isoLocal(new Date(y, m, 0))];
  return [isoLocal(new Date(y, m + 1, 1)), isoLocal(new Date(y, m + 2, 0))];
}

function Reportes({ version }) {
  const [[desde, hasta], setRango] = useState(rangoRapido("mes"));
  const [d, setD] = useState(null);
  const [error, setError] = useState("");
  useEffect(() => {
    setD(null); setError("");
    api(`/reporte?desde=${desde}&hasta=${hasta}`).then(setD).catch((e) => setError(e.message));
  }, [desde, hasta]);
  useEffect(() => {
    if (version) api(`/reporte?desde=${desde}&hasta=${hasta}`).then(setD).catch(() => {});
  }, [version]);
  return (
    <>
      <div className={`${s.filtros} ${s.noImprimir}`}>
        <button onClick={() => setRango(rangoRapido("hoy"))}>Hoy</button>
        <button onClick={() => setRango(rangoRapido("semana"))}>Esta semana</button>
        <button onClick={() => setRango(rangoRapido("mes"))}>Este mes</button>
        <button onClick={() => setRango(rangoRapido("mesPasado"))}>Mes pasado</button>
        <button onClick={() => setRango(rangoRapido("proximo"))}>Mes que viene</button>
        <label>Desde <input type="date" value={desde} onChange={(e) => setRango([e.target.value, hasta])} /></label>
        <label>Hasta <input type="date" value={hasta} onChange={(e) => setRango([desde, e.target.value])} /></label>
        <button className={s.verdeBoton} onClick={() => window.print()}>🖨 Imprimir / PDF</button>
      </div>
      <h2 className={s.tituloReporte}>Reporte del {fecha(desde)} al {fecha(hasta)}</h2>
      {error ? <div className={`${s.estado} ${s.rojo}`}>{error}</div> : !d ? <p className={s.cargando}>Cargando...</p> : (
        <>
          <div className={s.tarjetas}>
            <div className={s.tarjeta}><span className={s.numero}>{d.ocupacion_promedio}%</span><span>ocupacion promedio</span></div>
            <div className={s.tarjeta}><span className={s.numero}>{d.noches_vendidas}</span><span>habitaciones-noche vendidas</span></div>
            <div className={s.tarjeta}><span className={s.numero}>{d.llegadas}</span><span>llegadas</span></div>
            <div className={s.tarjeta}><span className={s.numero}>{d.reservas_hechas}</span><span>reservas hechas en el periodo</span></div>
            <div className={s.tarjeta}><span className={s.numero}>{d.canceladas}</span><span>canceladas</span></div>
          </div>
          <div className={s.dosColumnas}>
            <div className={s.caja}>
              <h3>💰 Facturacion estimada</h3>
              {Object.keys(d.ingresos).length === 0 ? <p className={s.gris}>Sin datos de importes.</p> :
                Object.entries(d.ingresos).map(([mon, total]) => (
                  <p key={mon}><b>{plata(total, mon)}</b> · tarifa promedio por noche {plata(d.tarifa_promedio[mon] || 0, mon)}</p>
                ))}
              <p className={s.chico}>Total de cada reserva repartido por noche, segun TA.</p>
              {d.noche_mas_llena && <p>Noche mas llena: <b>{fecha(d.noche_mas_llena.fecha)}</b> ({d.noche_mas_llena.vendidas} hab.)</p>}
            </div>
            <div className={s.caja}>
              <h3>📲 Por origen (habitaciones-noche)</h3>
              <ul className={s.barras}>
                {d.por_origen.map(([nombre, n]) => (
                  <li key={nombre}><span>{nombre}</span><b>{n}</b>
                    <i style={{ width: `${(100 * n) / (d.por_origen[0]?.[1] || 1)}%` }} /></li>
                ))}
              </ul>
            </div>
          </div>
          <div className={s.caja}>
            <h3>🏢 Principales clientes (habitaciones-noche)</h3>
            <ul className={s.barras}>
              {d.por_empresa.map(([nombre, n]) => (
                <li key={nombre}><span>{nombre}</span><b>{n}</b>
                  <i style={{ width: `${(100 * n) / (d.por_empresa[0]?.[1] || 1)}%` }} /></li>
              ))}
            </ul>
          </div>
        </>
      )}
    </>
  );
}

/* ------------------------------------------------------------------ ingresos (quien llega y cuanto cobrar) */

const ESTADO_PAGO = {
  debe_todo: { icono: "🔴", clase: "rojo" },
  sena: { icono: "🟡", clase: "amarillo" },
  sin_dato: { icono: "⚪", clase: "gris_" },
  pagada: { icono: "✅", clase: "verde" },
};
const monto = (n, moneda) => (n === null || n === undefined ? "-" :
  `${moneda === "USD" ? "US$" : "$"} ${Number(n).toLocaleString("es-AR", { maximumFractionDigits: 2 })}`);
const esc = (t) => String(t ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const fechaLarga = (iso) => new Date(iso + "T12:00:00").toLocaleDateString("es-AR",
  { weekday: "long", day: "numeric", month: "long", year: "numeric" });

function descargarFicha(i) {
  // ficha imprimible: el navegador la guarda como PDF ("Guardar como PDF" en la ventana de imprimir)
  const filas = [
    ["Reserva", `#${i.nro}`], ["Huesped", i.pasajero], ["Empresa", i.empresa || "-"],
    ["Origen", i.origen || "-"], ["Ingreso", fechaLarga(i.llegada)], ["Salida", fechaLarga(i.salida)],
    ["Noches", i.noches],
    ["Habitaciones", `${i.cant_hab}${i.habitaciones.length ? ` (${i.habitaciones.join(", ")})` : " (sin asignar en TA)"}`],
    ["Pasajeros", `${i.adultos} adulto(s)${i.menores ? ` y ${i.menores} menor(es)` : ""}`],
  ];
  const pagos = [
    ["Total de la reserva", monto(i.total, i.moneda)],
    ["Pagado", monto(i.pagado, i.moneda)],
    ...(i.senas.length > 1 ? [["Pagos registrados", i.senas.map((x) => monto(x, i.moneda)).join(" + ")]] : []),
    ["Saldo a cobrar", monto(i.saldo, i.moneda), "saldo"],
    ["Estado", i.estado_texto],
    ...(i.forma_pago ? [["Forma de pago", i.forma_pago]] : []),
    ...(i.no_reembolsable ? [["Condicion", "No reembolsable"]] : []),
  ];
  const tabla = (f) => f.map(([k, v, clase]) =>
    `<tr${clase ? ` class="${clase}"` : ""}><th>${esc(k)}</th><td>${esc(v)}</td></tr>`).join("");
  const html = `<!doctype html><html lang="es"><head><meta charset="utf-8">
<title>Reserva ${esc(i.nro)} - ${esc(i.pasajero)}</title>
<style>
  body{font-family:Arial,Helvetica,sans-serif;color:#111;max-width:720px;margin:24px auto;padding:0 16px}
  h1{font-size:20px;margin:0 0 4px;color:#1e4e79} .sub{color:#555;margin:0 0 18px;font-size:13px}
  h2{font-size:15px;margin:22px 0 6px;color:#1e4e79;border-bottom:2px solid #1e4e79;padding-bottom:4px}
  table{width:100%;border-collapse:collapse;font-size:14px} th{text-align:left;width:38%;color:#444;font-weight:600}
  th,td{padding:7px 4px;border-bottom:1px solid #e5e7eb} .saldo td{font-weight:700;font-size:16px}
  .nota{background:#fef3c7;padding:10px;border-radius:6px;font-size:13px;margin-top:12px}
  .pie{color:#777;font-size:11px;margin-top:24px}
</style></head><body>
<h1>Hotel Ayres Dorados</h1>
<p class="sub">Ficha de ingreso · generada el ${esc(new Date().toLocaleString("es-AR"))}</p>
<h2>Reserva</h2><table>${tabla(filas)}</table>
<h2>Pagos</h2><table>${tabla(pagos)}</table>
${i.nota ? `<div class="nota">⚠️ ${esc(i.nota)}</div>` : ""}
<p class="pie">Datos de Todo Alojamiento. Si un pago no se registro en TA, aca figura como pendiente.</p>
</body></html>`;
  // se imprime desde un marco invisible de la misma pagina (sin ventanas emergentes que el navegador bloquee)
  const marco = document.createElement("iframe");
  marco.className = "fichaReserva";
  marco.style.cssText = "position:fixed;right:0;bottom:0;width:0;height:0;border:0";
  document.body.appendChild(marco);
  const doc = marco.contentDocument;
  doc.open(); doc.write(html); doc.close();
  setTimeout(() => {
    marco.contentWindow.focus();
    marco.contentWindow.print();
    setTimeout(() => marco.remove(), 60000);
  }, 300);
}

function Ingresos({ version }) {
  const [dia, setDia] = useState(isoLocal(new Date()));
  const [d, setD] = useState(null);
  const [error, setError] = useState("");
  useEffect(() => {
    setD(null); setError("");
    api(`/ingresos?fecha=${dia}`).then(setD).catch((e) => setError(e.message));
  }, [dia]);
  useEffect(() => {
    if (version) api(`/ingresos?fecha=${dia}`).then(setD).catch(() => {});
  }, [version]);
  const mover = (n) => { const f = new Date(dia + "T12:00:00"); f.setDate(f.getDate() + n); setDia(isoLocal(f)); };
  const monedas = d ? Object.keys(d.total).sort() : [];
  return (
    <>
      <div className={`${s.filtros} ${s.noImprimir}`}>
        <button onClick={() => mover(-1)}>◀ Dia anterior</button>
        <button onClick={() => setDia(isoLocal(new Date()))}>Hoy</button>
        <button onClick={() => mover(1)}>Dia siguiente ▶</button>
        <label>Dia <input type="date" value={dia} onChange={(e) => e.target.value && setDia(e.target.value)} /></label>
        <button className={s.verdeBoton} onClick={() => window.print()}>🖨 Imprimir / PDF</button>
      </div>
      <h2 className={s.tituloReporte}>Ingresos del {fechaLarga(dia)}</h2>
      {error ? <div className={`${s.estado} ${s.rojo}`}>{error}</div> : !d ? <p className={s.cargando}>Cargando...</p> : (
        <>
          <div className={s.tarjetas}>
            <div className={s.tarjeta}><span className={s.numero}>{d.ingresos.length}</span>
              <span>reservas ingresan</span><span className={s.chico}>{d.habitaciones} habitaciones</span></div>
            {monedas.map((m) => (
              <div key={m} className={`${s.tarjeta} ${d.a_cobrar[m] > 0 ? s.tAmarilla : s.tVerde}`}>
                <span className={s.numero}>{monto(d.a_cobrar[m], m)}</span>
                <span>a cobrar ({m})</span>
                <span className={s.chico}>ya pagado {monto(d.cobrado[m], m)} de {monto(d.total[m], m)}</span>
              </div>
            ))}
            <div className={s.tarjeta}>
              <span>✅ Pagadas: <b>{d.por_estado.pagada}</b></span>
              <span>🟡 Pagaron una parte: <b>{d.por_estado.sena}</b></span>
              <span>🔴 Deben todo: <b>{d.por_estado.debe_todo}</b></span>
              {d.por_estado.sin_dato > 0 && <span>⚪ Sin dato: <b>{d.por_estado.sin_dato}</b></span>}
            </div>
          </div>
          {d.ingresos.length === 0 ? <div className={s.caja}><p className={s.gris}>Nadie ingresa este dia segun TA.</p></div> : (
            <div className={s.tablaScroll}>
              <table className={s.tabla}>
                <thead><tr><th>Estado</th><th>Huesped</th><th>Hab.</th><th>Sale</th><th>Origen</th>
                  <th>Total</th><th>Pagado</th><th>Saldo</th><th className={s.noImprimir}></th></tr></thead>
                <tbody>
                  {d.ingresos.map((i) => {
                    const e = ESTADO_PAGO[i.estado_pago];
                    return (
                      <tr key={i.nro}>
                        <td><span className={`${s.etiquetaPago} ${s[e.clase]}`}>{e.icono} {i.estado_texto}</span></td>
                        <td><b>{i.pasajero}</b> <span className={s.gris}>#{i.nro}</span>
                          {i.empresa && <div className={s.chico}>{i.empresa}</div>}
                          {i.forma_pago && <div className={s.chico}>Forma de pago: {i.forma_pago}</div>}
                          {i.no_reembolsable && <div className={s.chico}>No reembolsable</div>}
                          {i.nota && <div className={`${s.chico} ${s.notaPago}`}>⚠️ {i.nota}</div>}
                        </td>
                        <td>{i.cant_hab}{i.habitaciones.length ? ` (${i.habitaciones.join(", ")})` : ""}</td>
                        <td>{diaSemana(i.salida)} {fecha(i.salida)}<div className={s.chico}>{i.noches} noche(s)</div></td>
                        <td>{i.origen}</td>
                        <td className={s.plata}>{monto(i.total, i.moneda)}</td>
                        <td className={s.plata}>{monto(i.pagado, i.moneda)}</td>
                        <td className={s.plata}><b>{monto(i.saldo, i.moneda)}</b></td>
                        <td className={s.noImprimir}>
                          <button className={s.botonFicha} onClick={() => descargarFicha(i)}>📄 Ficha PDF</button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
          <p className={s.chico} style={{ marginTop: 10 }}>
            Montos segun Todo Alojamiento. Si un pago no se registro en TA, aca aparece como pendiente.
          </p>
        </>
      )}
    </>
  );
}

/* ------------------------------------------------------------------ historial */

function Historial({ version }) {
  const [desde, setDesde] = useState(isoLocal(new Date(Date.now() - 864e5 * 7)));
  const [quien, setQuien] = useState("");
  const [lista, setLista] = useState(null);
  useEffect(() => {
    api(`/historial?desde=${desde}&quien=${encodeURIComponent(quien)}`).then(setLista).catch(() => {});
  }, [desde, quien, version]);
  return (
    <>
      <div className={s.filtros}>
        <label>Desde <input type="date" value={desde} onChange={(e) => setDesde(e.target.value)} /></label>
        <label>Quien
          <select value={quien} onChange={(e) => setQuien(e.target.value)}>
            <option value="">Todos</option><option value="bot">Bot</option>
            <option value="recepcion">recepcion</option><option value="admin">admin</option>
          </select>
        </label>
      </div>
      {!lista ? <p className={s.cargando}>Cargando...</p> : (
        <div className={s.tablaScroll}>
          <table className={s.tabla}>
            <thead><tr><th>Fecha y hora</th><th>Quien</th><th>Que</th><th>Detalle</th></tr></thead>
            <tbody>
              {lista.map((e) => (
                <tr key={e.id}><td>{fechaHora(e.fecha)}</td><td>{e.quien}</td><td>{e.tipo}</td><td>{e.detalle}</td></tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <p className={s.gris}>Este historial no se puede editar ni borrar desde el panel.</p>
    </>
  );
}

/* ------------------------------------------------------------------ panel */

const PESTANAS = [
  ["hoy", "🏠 Hoy"], ["alertas", "🔔 Alertas"], ["calendario", "📅 Calendario"],
  ["ingresos", "💰 Ingresos"], ["reservas", "🔎 Reservas"], ["reportes", "📊 Reportes"], ["historial", "🕓 Historial", "admin"],
];

/* ------------------------------------------------------------------ avisos (sonido + notificacion) */

let audio = null;
function sonar(urgente) {
  try {
    audio = audio || new (window.AudioContext || window.webkitAudioContext)();
    if (audio.state === "suspended") audio.resume();
    const tonos = urgente ? [880, 660, 880, 660] : [660, 880];
    tonos.forEach((frec, i) => {
      const osc = audio.createOscillator();
      const vol = audio.createGain();
      osc.frequency.value = frec;
      osc.connect(vol);
      vol.connect(audio.destination);
      const t = audio.currentTime + i * 0.22;
      vol.gain.setValueAtTime(0.25, t);
      vol.gain.exponentialRampToValueAtTime(0.001, t + 0.2);
      osc.start(t);
      osc.stop(t + 0.2);
    });
  } catch { /* sin sonido */ }
}

function notificar(eventos) {
  const urgente = eventos.some((e) => /🚨|SOBREVENTA|Falla/i.test(e.tipo));
  sonar(urgente);
  try {
    if ("Notification" in window && Notification.permission === "granted") {
      const n = new Notification(
        `${urgente ? "🚨 URGENTE · " : ""}Ayres Dorados: ${eventos.length} novedad${eventos.length > 1 ? "es" : ""}`,
        { body: eventos.slice(0, 4).map((e) => `${e.tipo}: ${e.detalle}`).join("\n").slice(0, 300),
          icon: "/favicon.png", tag: "ayres-novedades", renotify: true });
      n.onclick = () => { window.focus(); n.close(); };
    }
  } catch { /* sin notificacion del sistema: queda el cartel */ }
}

function EstadoEnVivo({ corrida, avisos, sonidoListo }) {
  if (!corrida?.fecha) return null;
  const min = Math.max(0, Math.round((Date.now() - new Date(corrida.fecha.replace(" ", "T"))) / 60000));
  const mal = !corrida.ok || min > 25;
  return (
    <div className={`${s.enVivo} ${mal ? s.rojo : s.verde} ${s.noImprimir}`}>
      <span>{mal ? "🔴" : "🟢"} Datos del bot de las {corrida.fecha.slice(11, 16)} (hace {min} min)
        {mal && " · el bot no esta actualizando: avisar al administrador"}</span>
      {avisos && sonidoListo && (
        <button onClick={() => notificar([{ id: 0, tipo: "🔔 Prueba", detalle: "Asi suenan y se ven los avisos" }])}>
          🔊 Probar sonido
        </button>
      )}
    </div>
  );
}

function leerPref() {
  try { return localStorage.getItem("avisos_activos") === "1"; } catch { return false; }
}

function Novedades({ lista, alCerrar, irA }) {
  if (!lista.length) return null;
  const urgente = lista.some((e) => /🚨|SOBREVENTA|Falla/i.test(e.tipo));
  return (
    <div className={`${s.novedades} ${urgente ? s.rojo : s.amarillo}`}>
      <div className={s.novedadesTitulo}>
        🔔 {lista.length} novedad{lista.length > 1 ? "es" : ""} del bot
        <span>
          <button onClick={() => { irA("alertas"); alCerrar(); }}>Ver alertas</button>
          <button onClick={alCerrar}>Entendido</button>
        </span>
      </div>
      <ul>
        {lista.slice(-15).map((e) => (
          <li key={e.id}><b>{fechaHora(e.fecha).slice(-5)} · {e.tipo}</b> {e.detalle}</li>
        ))}
      </ul>
    </div>
  );
}

export default function AdminPanel() {
  const [usuario, setUsuario] = useState(undefined);
  const [pestana, setPestana] = useState("hoy");
  const [pendientes, setPendientes] = useState(0);
  const [avisos, setAvisos] = useState(leerPref());
  const [nuevas, setNuevas] = useState([]);
  const [version, setVersion] = useState(0);        // sube cada vez que el bot corre: refresca la pantalla
  const [corrida, setCorrida] = useState(null);     // {fecha, ok} de la ultima corrida del bot
  const [sonidoListo, setSonidoListo] = useState(false);
  const [, setReloj] = useState(0);                 // para que "hace X min" avance solo
  const ultimoId = useRef(0);
  const ultimaCorrida = useRef(null);

  // el navegador deja sonar recien despues de un clic en la pagina: se destraba con el primer clic
  useEffect(() => {
    const destrabar = () => {
      try {
        audio = audio || new (window.AudioContext || window.webkitAudioContext)();
        audio.resume().then(() => setSonidoListo(audio.state === "running"));
      } catch { /* */ }
    };
    window.addEventListener("pointerdown", destrabar);
    window.addEventListener("keydown", destrabar);
    const t = setInterval(() => setReloj((x) => x + 1), 30000);
    return () => {
      window.removeEventListener("pointerdown", destrabar);
      window.removeEventListener("keydown", destrabar);
      clearInterval(t);
    };
  }, []);

  useEffect(() => { api("/yo").then(setUsuario).catch(() => setUsuario(null)); }, []);
  const contar = useCallback(() => {
    api("/hoy").then((d) => setPendientes(d.alertas.sin_revisar)).catch(() => {});
  }, []);

  // cada minuto: hay novedades del bot? -> sonido + notificacion + cartel
  useEffect(() => {
    if (!usuario) return;
    const revisar = async () => {
      try {
        const d = await api(`/novedades?desde_id=${ultimoId.current}`);
        setPendientes(d.sin_revisar);
        if (ultimoId.current > 0 && d.eventos.length) {
          setNuevas((prev) => [...prev, ...d.eventos]);
          if (avisos) notificar(d.eventos);
        }
        ultimoId.current = d.ultimo;
        setCorrida({ fecha: d.corrida, ok: d.corrida_ok });
        if (d.corrida && d.corrida !== ultimaCorrida.current) {
          if (ultimaCorrida.current) setVersion((v) => v + 1); // corrio el bot: refrescar lo que se ve
          ultimaCorrida.current = d.corrida;
        }
      } catch (e) {
        if (e.message === "SESION") setUsuario(null);
      }
    };
    revisar();
    const t = setInterval(revisar, 60000);
    return () => clearInterval(t);
  }, [usuario, avisos]);

  useEffect(() => {
    document.title = `${nuevas.length ? `(${nuevas.length}) ` : ""}Panel de reservas | Ayres Dorados`;
  }, [nuevas]);

  const activarAvisos = async () => {
    try { if ("Notification" in window) await Notification.requestPermission(); } catch { /* */ }
    sonar(false);
    try { localStorage.setItem("avisos_activos", "1"); } catch { /* */ }
    setAvisos(true);
  };

  if (usuario === undefined) return <p className={s.cargando}>Cargando...</p>;
  if (!usuario) return <Login alEntrar={setUsuario} />;

  const salir = async () => { await api("/logout", { method: "POST" }).catch(() => {}); setUsuario(null); };
  const visibles = PESTANAS.filter(([, , rol]) => !rol || rol === usuario.rol);

  return (
    <div className={s.panel}>
      <header className={`${s.cabecera} ${s.noImprimir}`}>
        <div><b>Ayres Dorados</b> · Panel de reservas</div>
        <div>👤 {usuario.usuario} <button onClick={salir}>Salir</button></div>
      </header>
      <EstadoEnVivo corrida={corrida} avisos={avisos} sonidoListo={sonidoListo} />
      {!avisos && (
        <button className={`${s.activarAvisos} ${s.noImprimir}`} onClick={activarAvisos}>
          🔔 Activar sonido y avisos (tocar una vez al abrir el panel)
        </button>
      )}
      {avisos && !sonidoListo && (
        <button className={`${s.activarAvisos} ${s.noImprimir}`} onClick={() => sonar(false)}>
          🔇 El sonido esta en pausa: toca aca (o en cualquier parte del panel) para activarlo
        </button>
      )}
      <Novedades lista={nuevas} alCerrar={() => setNuevas([])} irA={setPestana} />
      <nav className={`${s.pestanas} ${s.noImprimir}`}>
        {visibles.map(([id, texto]) => (
          <button key={id} className={pestana === id ? s.activo : ""} onClick={() => setPestana(id)}>
            {texto}{id === "alertas" && pendientes > 0 && <span className={s.globo}>{pendientes}</span>}
          </button>
        ))}
      </nav>
      <main className={s.contenido}>
        {pestana === "hoy" && <Hoy irA={setPestana} version={version} />}
        {pestana === "alertas" && <Alertas alCambiar={contar} version={version} />}
        {pestana === "calendario" && <Calendario version={version} />}
        {pestana === "ingresos" && <Ingresos version={version} />}
        {pestana === "reservas" && <Reservas version={version} />}
        {pestana === "reportes" && <Reportes version={version} />}
        {pestana === "historial" && usuario.rol === "admin" && <Historial version={version} />}
      </main>
    </div>
  );
}
