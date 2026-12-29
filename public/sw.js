// Only shows shift reminders: no offline cache, so the app is never served stale
self.addEventListener("push", (event) => {
    const { title, body, url, tag } = event.data.json()
    event.waitUntil(
        self.registration.showNotification(title, { body, tag, renotify: true, icon: "/logo.png", badge: "/logo.png", data: { url } }),
    )
})

self.addEventListener("notificationclick", (event) => {
    event.notification.close()
    event.waitUntil(
        self.clients.matchAll({ type: "window" }).then(async (windows) => {
            const open = windows[0]
            if (!open) return self.clients.openWindow(event.notification.data.url)
            await open.focus()
            // navigate() is refused for pages this worker does not control yet
            return open.navigate(event.notification.data.url).catch(() => self.clients.openWindow(event.notification.data.url))
        }),
    )
})
