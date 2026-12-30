import type { ReactNode } from "react"
import { Check, Download, FileSpreadsheet, Pencil, Plus, Trash2 } from "lucide-react"
import { Mark, MockAlert, MockButton, MockCard, MockDialog, MockField, MockInput, MockTabs, TutorialTabs, type Tutorial } from "@/components/tutorials/tutorials"
import { formatMoney } from "@/lib/utils/liquidation"
import { cn } from "@/lib/utils"

/** One shift of the "Horas cumplidas" table */
function MockShift({ date, times, note, doctorNote, reason, hours, rate, holiday, tap }: {
    date: string
    times: string
    note?: string
    doctorNote?: string
    reason?: string
    hours: number
    rate: number
    holiday?: number
    tap?: "hours" | "holiday"
}) {
    return (
        <div className="space-y-2 border-t border-slate-100 pt-3">
            <div className="flex flex-wrap items-baseline justify-between gap-x-3">
                <p><span className="font-semibold text-slate-900">Consultorio A 8-14</span> · {date} <span className="text-slate-500">({times})</span></p>
                {note && <p className="font-medium text-amber-700">{note}</p>}
            </div>
            {doctorNote && <p><strong>Nota del médico:</strong> {doctorNote}</p>}
            {reason && <MockInput>{reason}</MockInput>}
            <div className="flex flex-wrap items-end gap-3">
                <MockField label="Horas"><MockInput tap={tap === "hours"} className="w-14 justify-end">{hours}</MockInput></MockField>
                <MockField label="Valor hora"><MockInput className="w-20 justify-end">{rate}</MockInput></MockField>
                <MockField label="Feriado">
                    <span className="flex h-[30px] items-center gap-1.5">
                        <span className={cn("relative flex h-4 w-4 items-center justify-center rounded border", holiday ? "border-primary bg-primary text-white" : "border-slate-300 bg-white")}>
                            {holiday && <Check className="h-3 w-3" />}
                            {tap === "holiday" && <Mark at="left" />}
                        </span>
                        {holiday && `${holiday} %`}
                    </span>
                </MockField>
                <p className="ml-auto pb-1.5 font-semibold tabular-nums text-slate-900">{formatMoney(hours * rate * (1 + (holiday ?? 0) / 100))}</p>
            </div>
        </div>
    )
}

function MockLine({ label, amount }: { label: ReactNode; amount: number }) {
    return <p className="flex justify-between gap-3"><span className="text-slate-600">{label}</span><span className="font-semibold tabular-nums text-slate-900">{formatMoney(amount)}</span></p>
}

const DOCTOR = "Laura Gómez"

const TUTORIALS: Tutorial[] = [
    {
        id: "values",
        tab: "Cargar valores",
        title: "Cargar o actualizar los valores",
        intro: "Hazlo antes de la primera liquidación y cada vez que haya un aumento.",
        path: "/honorarios/values",
        linkLabel: "Ir a Valores",
        steps: [
            {
                title: "Escribe el valor por hora de cada turno",
                body: "En el menú, entra a Valores. Cada turno y sector tiene su propio valor, igual para todos los médicos.",
                screen: (
                    <MockCard title="Consultorio ($ por hora)">
                        {[["Consultorio A 8-14", "10000"], ["Consultorio A 14-20", "10000"], ["Noche consultorio A", "Sin definir"]].map(([label, value], i) => (
                            <div key={label} className="flex items-center justify-between gap-3">
                                <span className="font-medium text-slate-700">{label}</span>
                                <MockInput tap={i === 2} className={cn("w-28 justify-end", i === 2 && "text-slate-400")}>{value}</MockInput>
                            </div>
                        ))}
                    </MockCard>
                ),
            },
            {
                title: "Completa internaciones y feriados, y guarda",
                body: "El recargo por feriado es un porcentaje que se suma al valor del turno. Al terminar, toca «Guardar valores».",
                screen: (
                    <>
                        <MockCard title="Internaciones y feriados">
                            {[["Valor por internación ($)", "15000"], ["Recargo por feriado (%)", "50"]].map(([label, value]) => (
                                <div key={label} className="flex items-center justify-between gap-3">
                                    <span className="font-medium text-slate-700">{label}</span>
                                    <MockInput className="w-28 justify-end">{value}</MockInput>
                                </div>
                            ))}
                        </MockCard>
                        <div className="flex justify-end"><MockButton tap>Guardar valores</MockButton></div>
                    </>
                ),
            },
            {
                title: "Si hubo un aumento, liquida antes lo pendiente",
                body: "Las liquidaciones guardadas no cambian, pero un período viejo sin liquidar tomará los valores nuevos. En ese caso verás este aviso: corrige el valor de cada guardia y el de internación antes de guardar.",
                path: "/honorarios/liquidation",
                screen: <MockAlert>Los valores generales se cambiaron después de este período. Si hubo un aumento, revisa los valores antes de guardar.</MockAlert>,
            },
        ],
    },
    {
        id: "shifts",
        tab: "Revisar guardias",
        title: "Revisar las guardias del mes",
        intro: "El Panel muestra todas las guardias. Es solo de consulta: desde aquí no se modifica nada.",
        path: "/honorarios",
        linkLabel: "Ir al Panel",
        steps: [
            {
                title: "Filtra lo que quieres ver",
                body: "Puedes filtrar por médico, área, turno, tipo de día y fechas. Al entrar se muestra el mes actual.",
                screen: (
                    <MockCard>
                        <div className="grid grid-cols-2 gap-3">
                            <MockField label="Médico"><MockInput select tap>{DOCTOR}</MockInput></MockField>
                            <MockField label="Área"><MockInput select>Todas las áreas</MockInput></MockField>
                            <MockField label="Desde"><MockInput>01/12/2026</MockInput></MockField>
                            <MockField label="Hasta"><MockInput>31/12/2026</MockInput></MockField>
                        </div>
                    </MockCard>
                ),
            },
            {
                title: "Mira las confirmadas",
                body: "Solo las guardias confirmadas se liquidan. Un guion en Entrada o Salida significa que el médico no la marcó, y esa guardia cuenta 0 horas.",
                screen: (
                    <MockCard>
                        <MockTabs items={["Todas (4)", "Confirmadas (3)"]} active="Confirmadas (3)" tap />
                        <div className="grid grid-cols-[1fr_auto_auto_auto] gap-x-4 gap-y-2.5 tabular-nums">
                            {["Fecha", "Entrada", "Salida", "Horas"].map((h) => <span key={h} className="font-medium text-slate-500">{h}</span>)}
                            {[["01/12/2026", "08:02", "14:03", "6"], ["04/12/2026", "08:48", "14:01", "5"], ["11/12/2026", "08:02", "—", "—"]].flatMap((row) =>
                                row.map((cell, i) => <span key={`${row[0]}-${i}`} className={cn("text-slate-900", i === 3 && "text-right font-semibold")}>{cell}</span>),
                            )}
                        </div>
                    </MockCard>
                ),
            },
        ],
    },
    {
        id: "liquidation",
        tab: "Liquidar",
        title: "Liquidar a un médico",
        intro: "La app calcula las horas y las internaciones. Tú revisas, ajustas lo que haga falta y guardas.",
        path: "/honorarios/liquidation",
        linkLabel: "Ir a Liquidación",
        steps: [
            {
                title: "Elige el médico y el período",
                body: "«Este mes» y «Mes anterior» completan las fechas. Luego toca «Ver liquidación».",
                screen: (
                    <MockCard>
                        <MockField label="Médico"><MockInput select>{DOCTOR}</MockInput></MockField>
                        <div className="grid grid-cols-2 gap-3">
                            <MockField label="Desde"><MockInput>01/12/2026</MockInput></MockField>
                            <MockField label="Hasta"><MockInput>31/12/2026</MockInput></MockField>
                        </div>
                        <div className="flex flex-wrap gap-2">
                            <MockButton variant="outline">Este mes</MockButton>
                            <MockButton variant="outline">Mes anterior</MockButton>
                            <MockButton tap className="sm:ml-auto">Ver liquidación</MockButton>
                        </div>
                    </MockCard>
                ),
            },
            {
                title: "Elige qué vas a pagar",
                body: "«Ambas» incluye horas e internaciones. También puedes liquidarlas por separado. Si hay guardias sin cerrar, espera a que el médico las cierre: todavía puede cambiar sus internaciones.",
                screen: (
                    <>
                        <MockTabs items={["Ambas", "Horas", "Internaciones"]} active="Ambas" tap />
                        <MockAlert>1 guardia sin cerrar: el médico todavía puede cambiar sus internaciones.</MockAlert>
                    </>
                ),
            },
            {
                title: "Revisa las horas y marca los feriados",
                body: "Empieza por las guardias del aviso amarillo: les falta una marca o tienen una nota del médico. Se pagan horas completas del turno, sin extras. Con más de 35 minutos de tardanza no se paga la hora en que llegó tarde. La app no detecta los feriados: márcalos en cada guardia y se suma el recargo.",
                screen: (
                    <>
                        <MockAlert><strong>Revisa las horas de 1 guardia:</strong> falta la entrada o la salida, o el médico dejó una nota (04/12/2026).</MockAlert>
                        <MockCard title="Horas cumplidas">
                            <MockShift date="01/12/2026" times="08:02 – 14:03" hours={6} rate={10000} />
                            <MockShift date="04/12/2026" times="08:48 – 14:01" note="Más de 35 min tarde: se descuenta la hora" doctorNote="Avisé la demora por teléfono." hours={5} rate={10000} />
                            <MockShift date="08/12/2026" times="08:04 – 14:00" hours={6} rate={10000} holiday={50} tap="holiday" />
                        </MockCard>
                    </>
                ),
            },
            {
                title: "Suma adicionales o descuentos",
                body: "Es opcional. Toca «Agregar concepto» y escribe el concepto y el monto. Para descontar, usa un monto negativo.",
                screen: (
                    <MockCard title="Adicionales y descuentos">
                        <div className="flex items-center gap-2">
                            <MockInput className="flex-1">Viáticos</MockInput>
                            <MockInput className="w-24 justify-end">20000</MockInput>
                            <Trash2 className="h-4 w-4 shrink-0 text-red-600" />
                        </div>
                        <MockButton variant="outline" tap><Plus />Agregar concepto</MockButton>
                    </MockCard>
                ),
            },
            {
                title: "Controla el total y guarda",
                body: "Al confirmar, la liquidación queda en el Historial y se descarga el PDF. Después no se puede editar, así que revisa el total antes.",
                screen: (
                    <MockCard title={DOCTOR}>
                        <MockLine label="Consultorio A 8-14 (17 h × $ 10.000)" amount={170000} />
                        <MockLine label="Recargo feriado 50%" amount={30000} />
                        <MockLine label="2 internaciones" amount={30000} />
                        <MockLine label="Adicionales y descuentos" amount={20000} />
                        <p className="flex items-baseline justify-between border-t border-slate-200 pt-3 font-semibold text-slate-900">
                            Total <span className="text-xl font-extrabold tabular-nums">{formatMoney(250000)}</span>
                        </p>
                        <MockButton tap className="w-full"><Download />Guardar y descargar PDF</MockButton>
                    </MockCard>
                ),
            },
        ],
    },
    {
        id: "special",
        tab: "Casos especiales",
        title: "Resolver casos especiales",
        intro: "No son pasos en orden: busca el caso que tengas. Todos se resuelven en Liquidación, antes de guardar.",
        path: "/honorarios/liquidation",
        linkLabel: "Ir a Liquidación",
        steps: [
            {
                title: "Hay que corregir las horas",
                body: "Cambia el número en Horas y escribe el motivo. Es obligatorio y queda en el PDF.",
                screen: (
                    <MockCard title="Horas cumplidas">
                        <MockShift date="04/12/2026" times="08:48 – 14:01" note="Más de 35 min tarde: se descuenta la hora" reason="Demora avisada y autorizada" hours={6} rate={10000} tap="hours" />
                    </MockCard>
                ),
            },
            {
                title: "El médico no marcó la entrada o la salida",
                body: "La guardia aparece con 0 horas. Si el médico dejó una nota con su horario, la ves ahí mismo, pero la nota no cambia nada por sí sola. Verifica que haya cumplido el turno y recién entonces escribe las horas y el motivo.",
                screen: (
                    <MockCard title="Horas cumplidas">
                        <MockShift date="11/12/2026" times="08:02 – —" note="Sin salida" doctorNote="Olvidé marcar la salida. Terminé a las 14." reason="Olvidó marcar la salida. Verificado." hours={6} rate={10000} tap="hours" />
                    </MockCard>
                ),
            },
            {
                title: "Una internación está mal o falta",
                body: "Corrígela con el lápiz o toca «Agregar internación» si falta. Verifica el dato antes: queda registrado quién hizo el cambio. Si hay que quitar una, pídeselo a un administrador.",
                screen: (
                    <MockCard title="Internaciones (2)">
                        {["Paciente de ejemplo 1", "Paciente de ejemplo 2"].map((patient, i) => (
                            <div key={patient} className="flex items-center justify-between gap-3 border-t border-slate-100 pt-3">
                                <p><span className="font-medium text-slate-900">{patient}</span><span className="block text-slate-500">01/12/2026</span></p>
                                <MockButton variant="outline" tap={i === 0 && "left"} className="border-transparent"><Pencil /></MockButton>
                            </div>
                        ))}
                        <MockButton variant="outline"><Plus />Agregar internación</MockButton>
                    </MockCard>
                ),
            },
            {
                title: "El período ya tiene una liquidación",
                body: "No sigas sin revisar: podrías pagar dos veces lo mismo. Toca «Ver en el historial». Si la anterior está mal, anúlala y liquida de nuevo.",
                screen: (
                    <MockAlert tone="red">
                        <p className="font-semibold">Este período ya tiene una liquidación</p>
                        <p>01/12/2026 – 31/12/2026 · Horas e internaciones · {formatMoney(250000)}</p>
                        <span className="relative font-semibold underline">Ver en el historial<Mark /></span>
                    </MockAlert>
                ),
            },
        ],
    },
    {
        id: "history",
        tab: "Historial",
        title: "Buscar, descargar o anular una liquidación",
        intro: "Las liquidaciones no se editan ni se borran. Si hay un error, se anula y se hace otra.",
        path: "/honorarios/history",
        linkLabel: "Ir a Historial",
        steps: [
            {
                title: "Busca y descarga el PDF",
                body: "Elige las fechas, toca «Aplicar» y filtra por médico. El botón «PDF» descarga la liquidación tal como se guardó.",
                screen: (
                    <>
                        <MockInput select className="max-w-56">Todos los médicos</MockInput>
                        <MockCard>
                            <div className="flex flex-wrap items-center justify-between gap-3">
                                <p><span className="font-semibold text-slate-900">{DOCTOR}</span><span className="block text-slate-500">01/12/2026 – 31/12/2026</span></p>
                                <p className="font-semibold tabular-nums text-slate-900">{formatMoney(250000)}</p>
                                <div className="flex gap-1">
                                    <MockButton variant="outline" tap="left"><Download />PDF</MockButton>
                                    <MockButton variant="dangerText">Anular</MockButton>
                                </div>
                            </div>
                        </MockCard>
                    </>
                ),
            },
            {
                title: "Anula si hubo un error",
                body: "Toca «Anular» y confirma. No se puede deshacer. La liquidación queda tachada, con el nombre de quien la anuló, y deja de sumar en el total.",
                screen: (
                    <div className="-m-4 bg-slate-900/40 px-6 py-8 sm:-m-5">
                        <MockDialog
                            title="¿Anular esta liquidación?"
                            body={`${DOCTOR} · ${formatMoney(250000)}. Quedará en el historial como anulada y el período se podrá liquidar de nuevo. No se puede deshacer.`}
                            back="Volver"
                            action="Anular"
                        />
                    </div>
                ),
            },
        ],
    },
    {
        id: "doctors",
        tab: "Médicos y reportes",
        title: "Corregir datos de un médico y exportar reportes",
        intro: "Tareas cortas que ayudan a que los PDF y las planillas salgan bien.",
        path: "/honorarios/reports",
        linkLabel: "Ir a Reportes",
        steps: [
            {
                title: "Corrige el nombre o el teléfono",
                body: "En Médicos, toca «Editar perfil». El nombre se muestra igual en toda la app. Si dice «Falta apellido», complétalo antes de liquidar. «Liquidar» abre la liquidación de ese médico.",
                path: "/honorarios/doctors",
                screen: (
                    <MockCard>
                        <div className="flex flex-wrap items-center justify-between gap-3">
                            <p className="flex items-center gap-2 font-semibold text-slate-900">
                                Laura <span className="rounded-md border border-amber-200 bg-amber-100 px-2 py-0.5 font-medium text-amber-800">Falta apellido</span>
                            </p>
                            <div className="flex gap-2">
                                <MockButton variant="outline" tap><Pencil />Editar perfil</MockButton>
                                <MockButton>Liquidar</MockButton>
                            </div>
                        </div>
                    </MockCard>
                ),
            },
            {
                title: "Mira o descarga sus documentos",
                body: "En Médicos, toca «Documentos» para ver o descargar el DNI, la matrícula, el título y el currículum. Los sube cada médico desde su cuenta. Cuando un médico nuevo termina de subirlos, te llega un aviso en la campana para que los revises y crees su usuario de GECLISA.",
                path: "/honorarios/doctors",
                screen: (
                    <MockCard title="Documentos de Laura Gómez">
                        {["DNI", "Matrícula", "Título", "Currículum"].map((label, i) => (
                            <div key={label} className="flex items-center justify-between gap-3">
                                <p className="font-semibold text-slate-900">{label}</p>
                                <div className="flex gap-2">
                                    <MockButton variant="outline">Ver</MockButton>
                                    <MockButton variant="outline" tap={i === 0}>Descargar</MockButton>
                                </div>
                            </div>
                        ))}
                    </MockCard>
                ),
            },
            {
                title: "Exporta un reporte de guardias",
                body: "En Reportes, elige el período, los filtros y el tipo: «Detallado» lista cada guardia y «Resumen Mensual» suma por médico. Descárgalo en Excel (CSV) o PDF. El reporte no reemplaza a la liquidación.",
                screen: (
                    <MockCard title="Configuración del Reporte">
                        <div className="grid gap-3 sm:grid-cols-2">
                            <MockField label="Médico"><MockInput select>Todos los médicos</MockInput></MockField>
                            <MockField label="Tipo de Reporte"><MockInput select>Resumen Mensual (por médico)</MockInput></MockField>
                        </div>
                        <div className="grid grid-cols-2 gap-3">
                            <MockButton variant="outline" tap><FileSpreadsheet className="text-green-600" />Excel (CSV)</MockButton>
                            <MockButton><Download />PDF Reporte</MockButton>
                        </div>
                    </MockCard>
                ),
            },
        ],
    },
]

export function Tutorials() {
    return <TutorialTabs tutorials={TUTORIALS} />
}
