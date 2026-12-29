# Bot de WhatsApp

Chat 1 a 1 entre cada médico y MediClock, con la API oficial de Meta (Cloud API).

| Qué | Cuándo | Canal |
|---|---|---|
| Guardia asignada | Al asignarla | WhatsApp (correo solo si WhatsApp no se pudo enviar) |
| Guardia transferida o reasignada | Al transferirla | WhatsApp y correo |
| Recordatorio de guardias | 18 h (las de mañana) y 7 h (las de hoy) | WhatsApp |
| Guardias sin confirmar (próximos 7 días) | 7 h y 18 h, hasta que las confirme | WhatsApp |
| Reporte mensual | 7 días antes de cada mes | Correo |
| Mensaje de la administración en el chat | Al enviarlo | Chat interno y WhatsApp |
| Respuesta del médico por WhatsApp | Al recibirla | Chat interno |

En el plan Hobby de Vercel cada tarea puede ejecutarse hasta 59 minutos después de su hora.

## Puesta en marcha

1. **Base de datos**: ejecutar `whatsapp.sql` en el SQL Editor de Supabase.
2. **Meta**: en [developers.facebook.com](https://developers.facebook.com) crear una app de tipo Business con el producto
   WhatsApp, registrar un número (que no esté en uso en la app de WhatsApp) y cargar un medio de pago.
3. **Token**: en Business Settings > System users, generar un token permanente con el permiso `whatsapp_business_messaging`.
4. **Variables en Vercel** (Production):

   | Variable | Valor |
   |---|---|
   | `WHATSAPP_ACCESS_TOKEN` | Token del paso 3 |
   | `WHATSAPP_PHONE_NUMBER_ID` | WhatsApp > API Setup > Phone number ID |
   | `WHATSAPP_APP_SECRET` | App settings > Basic > App secret |
   | `WHATSAPP_VERIFY_TOKEN` | Un texto secreto inventado por ustedes |
   | `CRON_SECRET` | Un texto aleatorio de 16 caracteres o más |

5. **Plantillas**: crear las cuatro de abajo y esperar a que Meta las apruebe.
6. **Desplegar a producción**. Los crons de `vercel.json` solo corren en ese entorno.
7. **Webhook**: en WhatsApp > Configuration, URL `https://<dominio>/api/whatsapp/webhook`, el mismo verify token,
   y suscribirse al campo `messages`.
8. **Teléfonos**: corregir los inválidos en Médicos > Editar perfil. La respuesta y el log de
   `/api/cron/send-reminders` listan en `notReached` a quienes no se pudo enviar.

Hasta completar las variables no se envía nada por WhatsApp y las asignaciones siguen saliendo por correo.

## Plantillas

Categoría **Utility**, idioma **Spanish (ARG)** (`es_AR`), variables numeradas. El nombre y la cantidad de variables deben
ser exactos. A todas conviene agregarles un botón de URL fija "Abrir MediClock" a `https://<dominio>/dashboard`.

**`guardia_asignada`** (nombre, detalle)

> Hola {{1}}, tenés una nueva asignación en MediClock: {{2}}. Entrá a la app para confirmarla o rechazarla.

**`recordatorio_guardia`** (nombre, hoy/mañana, detalle)

> Hola {{1}}, te recordamos que {{2}} tenés guardia: {{3}}. Acordate de registrar tu entrada en la app.

**`guardias_sin_confirmar`** (nombre, detalle)

> Hola {{1}}, todavía no confirmaste estas guardias: {{2}}. Entrá a la app para confirmarlas o rechazarlas.

**`mensaje_administracion`** (nombre, mensaje)

> Hola {{1}}, la administración de MediClock te escribió: "{{2}}". Podés responder por este chat.

Las plantillas se cobran por mensaje. Cuando el médico escribe, durante 24 horas los mensajes del chat le llegan como
texto normal, sin plantilla.
