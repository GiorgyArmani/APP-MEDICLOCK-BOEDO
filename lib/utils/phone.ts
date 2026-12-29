/**
 * Phone in the format WhatsApp uses (digits only, country code first), or null if it is not valid.
 * Numbers without a "+" are read as Argentine mobiles: "11 1234-5678", "011 15 1234-5678" and
 * "+54 11 1234-5678" all become "5491112345678".
 */
export function toWhatsAppNumber(raw: string | null | undefined): string | null {
    if (!raw) return null
    const digits = raw.replace(/\D/g, "").replace(/^00/, "")
    const isInternational = /^\s*(\+|00)/.test(raw)
    if (isInternational && !digits.startsWith("54")) return /^[1-9]\d{7,14}$/.test(digits) ? digits : null

    const national = digits
        .replace(/^54(?=\d{10})/, "")
        .replace(/^0/, "")
        .replace(/^9(?=\d{10}$)/, "")
        .replace(/^(?:(11)15(\d{8})|(\d{3})15(\d{7})|(\d{4})15(\d{6}))$/, "$1$2$3$4$5$6")
    return /^[1-9]\d{9}$/.test(national) ? `549${national}` : null
}
