/** Same rules as the backfill in liquidaciones.sql: drop titles and extra spaces, fix all-caps / all-lowercase. */
export function cleanName(raw: string): string {
    const name = raw.trim().replace(/\s+/g, " ").replace(/^(dra?|lic)(\.\s*|\s+)/i, "")
    if (name !== name.toUpperCase() && name !== name.toLowerCase()) return name
    return name.toLowerCase().replace(/(^|[\s'-])(\p{L})/gu, (_, sep, letter) => sep + letter.toUpperCase())
}

/** The only way names are written to `doctors`, so full_name is always "Nombre Apellido". Null if either is missing. */
export function doctorNameFields(firstName: string, lastName: string) {
    const first_name = cleanName(firstName)
    const last_name = cleanName(lastName)
    if (!first_name || !last_name) return null
    return { first_name, last_name, full_name: `${first_name} ${last_name}` }
}

const normalize = (s: string) => s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase()

/** Accent-insensitive search in any word order: "perez ju" matches "Juan Pérez". */
export function matchesName(name: string, query: string): boolean {
    const target = normalize(name)
    return normalize(query).split(/\s+/).every((word) => target.includes(word))
}
