# Recordatorios de entrada y salida

La app avisa en el celular, aunque esté cerrada:

| Aviso | Cuándo |
|---|---|
| Tu guardia empieza | 10 minutos antes |
| Falta marcar la entrada | 15 minutos después del inicio, si no la marcó |
| Terminó tu guardia | Al terminar el turno |
| Falta marcar la salida | 30 minutos después del final, si no la marcó |

Pueden llegar hasta 5 minutos después de esa hora. "Reemplazo Socios" no tiene horario fijo y no recibe avisos.

## Puesta en marcha

1. Generar las claves en la terminal, dentro del proyecto: `npx web-push generate-vapid-keys`
2. En Vercel > Settings > Environment Variables (Production):

   | Variable | Valor |
   |---|---|
   | `NEXT_PUBLIC_VAPID_PUBLIC_KEY` | Public Key |
   | `VAPID_PRIVATE_KEY` | Private Key |
   | `CRON_SECRET` | Un texto aleatorio de 16 caracteres o más (el mismo que usa WhatsApp, si ya existe) |

   No cambiar las claves después: cada médico tendría que activar los avisos otra vez.
3. Desplegar.
4. En Supabase, abrir **Vault** (en Integrations) y agregar un secreto con nombre `cron_secret` y el mismo valor que
   `CRON_SECRET` en Vercel. Supabase no puede leer las variables de Vercel, por eso se carga en los dos lados.
5. Ejecutar `recordatorios.sql` en el SQL Editor de Supabase. Ya tiene el dominio `https://www.mediclock.click`; si cambia,
   poner el final: uno que redirige (como el mismo sin www) no sirve.

## Cada médico, una sola vez

- **Android:** abrir MediClock en Chrome, tocar **Activar recordatorios** y aceptar.
- **iPhone (iOS 16.4 o posterior):** en Safari, Compartir > **Agregar a inicio**. Abrir MediClock desde ese ícono, tocar **Activar recordatorios** y aceptar.

Al activarlos llega una notificación de prueba.

## Si no llegan

En el SQL Editor de Supabase:

```sql
SELECT status_code, content, error_msg, created FROM net._http_response ORDER BY created DESC LIMIT 5;
```

- `200`: funciona. `sent` es la cantidad de avisos enviados.
- `401`: `cron_secret` en Vault no coincide con `CRON_SECRET` en Vercel. Si cambia uno, hay que cambiar el otro.
- `503`: faltan las claves en Vercel, o falta desplegar después de cargarlas.
- `307` o `308`: el dominio redirige, usar el final.
