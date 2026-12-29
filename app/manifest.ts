import type { MetadataRoute } from "next"

export default function manifest(): MetadataRoute.Manifest {
    return {
        name: "MediClock - Gestión de Guardias",
        short_name: "MediClock",
        start_url: "/dashboard",
        display: "standalone",
        background_color: "#ffffff",
        theme_color: "#2563eb",
        icons: [
            { src: "/apple-touch-icon.png", sizes: "180x180", type: "image/png" },
            { src: "/logo.png", sizes: "512x512", type: "image/png" },
        ],
    }
}
