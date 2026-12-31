/**
 * Email notification service using Nodemailer (Hostinger SMTP)
 */

import nodemailer from 'nodemailer'
import { SHIFT_TYPES } from '@/lib/constants/shift-types'

const transporter = nodemailer.createTransport({
  host: process.env.SMTP_HOST || 'smtp.hostinger.com',
  port: Number(process.env.SMTP_PORT) || 465,
  secure: true, // true for 465, false for other ports
  auth: {
    user: process.env.SMTP_USER,
    pass: process.env.SMTP_PASSWORD,
  },
})

const FROM_EMAIL = process.env.SMTP_FROM || process.env.SMTP_USER || 'admin@mediclock.click'

async function sendEmail(to: string, subject: string, html: string, bcc?: string[]) {
  // Development mode: Skip actual email sending to preserve quota
  if (process.env.DISABLE_EMAILS === 'true') {
    console.log(`[Email - DEV MODE] Would send email:`)
    console.log(`  To: ${to}`)
    if (bcc && bcc.length > 0) {
      console.log(`  BCC: ${bcc.length} recipients - ${bcc.join(', ')}`)
    }
    console.log(`  Subject: ${subject}`)
    console.log(`  HTML Length: ${html.length} characters`)
    console.log(`[Email - DEV MODE] ✅ Email logged (not sent - quota preserved)`)
    return { success: true, emailId: 'dev-mode-' + Date.now() }
  }

  if (!process.env.SMTP_USER || !process.env.SMTP_PASSWORD) {
    console.error('[Email] Missing SMTP credentials')
    return { success: false, error: 'Missing SMTP credentials' }
  }

  try {
    console.log(`[Email] Attempting to send to: ${to}${bcc ? ` (BCC: ${bcc.length} recipients)` : ''} | Subject: ${subject}`)
    const info = await transporter.sendMail({
      from: `"MediClock" <${FROM_EMAIL}>`,
      to,
      bcc,
      subject,
      html,
    })

    console.log(`[Email] Sent successfully. MessageId: ${info.messageId}`)
    return { success: true, emailId: info.messageId }
  } catch (error) {
    console.error(`[Email] Error sending email:`, error)
    return { success: false, error }
  }
}

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL || 'https://mediclock.click'

const FONT = 'font-family:Figtree,Helvetica,Arial,sans-serif'
const INK = '#0b0d10'
const MUTED = '#4a515b'
const LINE = 'border-top:1px solid #dfe2e6'

const escapeHtml = (text: string) =>
  text.replace(/[&<>"']/g, (char) => `&#${char.charCodeAt(0)};`)

/** Shared by every email. Tables and inline styles because Outlook and Gmail ignore most modern CSS. */
function layout(email: {
  title: string
  /** Shown next to the subject in the inbox */
  preview: string
  /** Already escaped HTML */
  body: string
  action: { label: string; url: string }
  /** Already escaped HTML, below the button */
  note?: string
}) {
  return `<!DOCTYPE html>
<html lang="es">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="light">
<title>${escapeHtml(email.title)}</title>
</head>
<body style="margin:0;background:#ffffff">
<div style="display:none;max-height:0;overflow:hidden">${escapeHtml(email.preview)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:32px 20px 48px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;text-align:left"><tr><td style="${FONT};font-size:16px;line-height:26px;color:#23282f">
<table role="presentation" cellpadding="0" cellspacing="0" style="margin-bottom:40px"><tr>
<td style="padding-right:10px"><img src="${SITE_URL}/logo.png" alt="" width="28" height="28" style="display:block;border:0"></td>
<td style="${FONT};font-size:16px;line-height:28px;font-weight:700;color:${INK}">MediClock</td>
</tr></table>
<h1 style="margin:0 0 24px;font-size:28px;line-height:34px;font-weight:700;letter-spacing:-0.4px;color:${INK}">${escapeHtml(email.title)}</h1>
${email.body}
<table role="presentation" cellpadding="0" cellspacing="0" style="margin:32px 0"><tr><td bgcolor="#1d4ed8" style="border-radius:8px">
<a href="${escapeHtml(email.action.url)}" style="display:inline-block;padding:13px 24px;${FONT};font-size:16px;line-height:22px;font-weight:700;color:#ffffff;text-decoration:none">${email.action.label}</a>
</td></tr></table>
${email.note ? `<p style="margin:0 0 32px;font-size:14px;line-height:22px;color:${MUTED}">${email.note}</p>` : ''}
<p style="margin:0;padding-top:16px;${LINE};font-size:13px;line-height:20px;color:${MUTED}">MediClock, gestión de guardias médicas.<br>Este correo es automático: no hace falta responderlo.</p>
</td></tr></table>
</td></tr></table>
</body>
</html>`
}

/** "8-14" → "8 a 14 h" */
const formatHours = (hours: string) => hours.replace(/^(\d+)-(\d+)$/, '$1 a $2 h')

/** Name of the shift type, which already says the area; the hours in it are shown apart */
const formatType = (category: string) =>
  (SHIFT_TYPES.find((type) => type.value === category)?.label ?? category).replace(/ \d+-\d+/, '')

const paragraph = (html: string) => `<p style="margin:0 0 16px">${html}</p>`

/** Label and value rows; the ones without a value are left out */
function details(rows: [label: string, value: string | undefined][]) {
  const cells = rows.flatMap(([label, value]) =>
    value
      ? `<tr><td width="96" style="padding:12px 16px 12px 0;${LINE};vertical-align:top;color:${MUTED}">${label}</td><td style="padding:12px 0;${LINE};vertical-align:top;font-weight:700;color:${INK}">${escapeHtml(value)}</td></tr>`
      : [],
  )
  return `<table width="100%" cellpadding="0" cellspacing="0" style="margin-top:24px;font-size:16px;line-height:24px">${cells.join('')}</table>`
}

/** One shift per row: what matters in bold, the rest below, so it also fits on a phone */
function schedule(rows: { date: string; main: string; detail?: string; status?: string }[]) {
  const cells = rows.map(
    (row) => `<tr>
<td width="96" style="padding:12px 16px 12px 0;${LINE};vertical-align:top;white-space:nowrap;color:${INK}">${escapeHtml(row.date)}</td>
<td style="padding:12px 0;${LINE};vertical-align:top;color:${MUTED}"><strong style="color:${INK}">${escapeHtml(row.main)}</strong>${row.detail ? `<br>${escapeHtml(row.detail)}` : ''}</td>
${row.status ? `<td align="right" style="white-space:nowrap;padding:12px 0 12px 16px;${LINE};vertical-align:top;color:${row.status === 'Confirmada' ? MUTED : INK};font-weight:${row.status === 'Confirmada' ? 400 : 700}">${escapeHtml(row.status)}</td>` : ''}
</tr>`,
  )
  return `<table width="100%" cellpadding="0" cellspacing="0" style="margin-top:24px;font-size:15px;line-height:22px">${cells.join('')}</table>`
}

export interface ShiftEmailData {
  doctorName: string
  doctorEmail: string
  shiftCategory: string
  shiftHours: string
  shiftDate: string
  notes?: string
  /** Name of the previous doctor when the shift changes hands */
  transferredFrom?: string
}

/**
 * Send shift assignment email
 */
export async function sendShiftAssignmentEmail(data: ShiftEmailData) {
  const title = data.transferredFrom ? 'Te transfirieron una guardia' : 'Tienes una nueva guardia'
  return await sendEmail(
    data.doctorEmail,
    `${title}: ${data.shiftDate}, ${formatHours(data.shiftHours)}`,
    layout({
      title,
      preview: `${formatType(data.shiftCategory)}, ${data.shiftDate}, ${formatHours(data.shiftHours)}`,
      body:
        paragraph(`Hola, ${escapeHtml(data.doctorName)}:`) +
        paragraph(
          data.transferredFrom
            ? `${escapeHtml(data.transferredFrom)} te transfirió esta guardia.`
            : 'La administración te asignó esta guardia.',
        ) +
        details([
          ['Fecha', data.shiftDate],
          ['Horario', formatHours(data.shiftHours)],
          ['Tipo', formatType(data.shiftCategory)],
          ['Notas', data.notes],
        ]),
      action: { label: 'Ver la guardia', url: `${SITE_URL}/dashboard` },
    }),
  )
}

/**
 * Send recurring shift series assignment email (consolidates multiple shifts into one email)
 */
export async function sendRecurringShiftAssignmentEmail(
  doctorEmail: string,
  doctorName: string,
  shiftCategory: string,
  shiftHours: string,
  shifts: { date: string; notes?: string }[],
  notes?: string
) {
  const title = `Tienes ${shifts.length} guardias nuevas`
  return await sendEmail(
    doctorEmail,
    `${title}: ${formatType(shiftCategory)}`,
    layout({
      title,
      preview: `${formatHours(shiftHours)}, desde el ${shifts[0].date}`,
      body:
        paragraph(`Hola, ${escapeHtml(doctorName)}:`) +
        paragraph('La administración te asignó una serie de guardias. Ya están en tu calendario.') +
        details([
          ['Horario', formatHours(shiftHours)],
          ['Tipo', formatType(shiftCategory)],
          ['Notas', notes],
        ]) +
        // The notes of the series are above: a row only repeats them when they differ
        schedule(shifts.map((shift) => ({ date: shift.date, main: formatHours(shiftHours), detail: shift.notes === notes ? undefined : shift.notes }))),
      action: { label: 'Ver mis guardias', url: `${SITE_URL}/dashboard` },
    }),
  )
}

/**
 * Send the invitation with the link that starts the onboarding
 */
export async function sendInvitationEmail(
  email: string,
  fullName: string,
  invitationLink: string
) {
  return await sendEmail(
    email,
    'Activa tu cuenta de MediClock',
    layout({
      title: 'Activa tu cuenta de MediClock',
      preview: 'La administración creó tu cuenta para gestionar tus guardias.',
      body:
        paragraph(`Hola, ${escapeHtml(fullName)}:`) +
        paragraph('La administración creó tu cuenta en MediClock, el sistema de gestión de guardias. Completa los pasos que te pide la app y, al final, crea tu contraseña.') +
        paragraph('Si lo dejas a medias, vuelve a abrir este mismo enlace para continuar.'),
      action: { label: 'Activar mi cuenta', url: invitationLink },
      note: `El enlace es personal: no reenvíes este correo. Si venció, pide uno nuevo en <a href="${SITE_URL}/forgot-password" style="color:#1d4ed8">¿Olvidaste tu contraseña?</a>`,
    }),
  )
}

/**
 * Send monthly schedule email
 */
export async function sendMonthlyScheduleEmail(
  doctorEmail: string,
  doctorName: string,
  monthName: string,
  shifts: { date: string; hours: string; category: string; status: string }[]
) {
  const title = `Tus guardias de ${monthName.toLowerCase()}`
  const unconfirmed = shifts.filter((shift) => shift.status !== 'Confirmada').length
  const count = shifts.length === 1 ? '1 guardia' : `${shifts.length} guardias`
  const summary = unconfirmed ? `Tienes ${count}, ${unconfirmed} sin confirmar.` : `Tienes ${count}.`
  return await sendEmail(
    doctorEmail,
    title,
    layout({
      title,
      preview: summary,
      body:
        paragraph(`Hola, ${escapeHtml(doctorName)}:`) +
        paragraph(unconfirmed ? `${summary} Entra a la app para confirmar.` : summary) +
        schedule(shifts.map((shift) => ({ date: shift.date, main: formatHours(shift.hours), detail: formatType(shift.category), status: shift.status }))),
      action: { label: 'Ver mis guardias', url: `${SITE_URL}/dashboard` },
      note: 'Si necesitas un cambio, comunícate con la administración.',
    }),
  )
}

/**
 * Send password recovery email
 */
export async function sendPasswordRecoveryEmail(email: string, recoveryLink: string) {
  return await sendEmail(
    email,
    'Restablece tu contraseña de MediClock',
    layout({
      title: 'Restablece tu contraseña',
      preview: 'Usa este enlace para crear una contraseña nueva.',
      body: paragraph('Recibimos un pedido para cambiar la contraseña de tu cuenta de MediClock. Usa este enlace para crear una nueva.'),
      action: { label: 'Crear contraseña nueva', url: recoveryLink },
      note: 'El enlace sirve una sola vez. Si no pediste el cambio, ignora este correo: tu contraseña sigue siendo la misma.',
    }),
  )
}
