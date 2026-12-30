"use client"

import { useEffect, useRef, useState, useCallback } from "react"
import { getSupabaseServerClient } from "@/lib/supabase/server"
import { createClient } from "@/lib/supabase/client"
import type { Notification } from "@/lib/supabase/types"
import { playNotificationSound } from "@/lib/utils/notification-sound"
import { DOCUMENTS_READY_NOTICE } from "@/lib/utils/documents"
import { withoutRepeatedNotices } from "@/lib/utils/notifications"

export function useNotifications(doctorId?: string, recipientRole?: string) {
    const [notifications, setNotifications] = useState<Notification[]>([])
    const [unreadCount, setUnreadCount] = useState(0)
    const [loading, setLoading] = useState(true)
    const lastNoticeAt = useRef<number | null>(null)

    // Fetch notifications
    const fetchNotifications = useCallback(async () => {
        if (!doctorId) {
            setLoading(false)
            return
        }

        try {
            const supabase = createClient()
            let query = supabase
                .from("notifications")
                .select("*")
                .order("created_at", { ascending: false })
                .limit(20)

            if (doctorId && recipientRole) {
                query = query.or(`doctor_id.eq.${doctorId},recipient_role.eq.${recipientRole}`)
            } else if (doctorId) {
                query = query.eq("doctor_id", doctorId)
            } else if (recipientRole) {
                query = query.eq("recipient_role", recipientRole)
            } else {
                setLoading(false)
                return
            }

            // Billing used to receive every free shift: those old notices stay hidden
            if (recipientRole === "honorarios") query = query.eq("type", DOCUMENTS_READY_NOTICE)

            const { data: rows, error } = await query

            if (error) {
                console.error("Error fetching notifications:", error)
                return
            }

            if (rows) {
                const data = withoutRepeatedNotices(rows as Notification[])
                const newestAt = data.length > 0 ? Date.parse(data[0].created_at) : null
                // By date: deleting the newest notice must not announce the previous one again
                const isNew = newestAt !== null && lastNoticeAt.current !== null && newestAt > lastNoticeAt.current
                // Saved before alerting, so a failed alert is not repeated on every poll
                if (newestAt !== null) lastNoticeAt.current = Math.max(newestAt, lastNoticeAt.current ?? 0)

                setNotifications(data)
                setUnreadCount(data.filter((n) => !n.read).length)

                if (isNew) {
                    // New notification arrived!
                    playNotificationSound()

                    // Request browser notification permission if not granted
                    if (typeof window !== "undefined" && "Notification" in window) {
                        if (Notification.permission === "granted") {
                            try {
                                // The tag makes several open tabs share one alert
                                new Notification("MediClock", {
                                    body: data[0].message,
                                    icon: "/icon.png",
                                    badge: "/icon.png",
                                    tag: data[0].id,
                                })
                            } catch {
                                // Chrome on Android does not allow this constructor: the bell and the sound remain
                            }
                        } else if (Notification.permission !== "denied") {
                            Notification.requestPermission()
                        }
                    }
                }
            }
        } catch (error) {
            console.error("Error in fetchNotifications:", error)
        } finally {
            setLoading(false)
        }
    }, [doctorId, recipientRole])

    // Mark notification as read
    const markAsRead = useCallback(async (notificationId: string) => {
        try {
            const supabase = createClient()
            const { error } = await supabase
                .from("notifications")
                .update({ read: true })
                .eq("id", notificationId)

            if (error) {
                console.error("Error marking notification as read:", error)
                return
            }

            // Update local state
            setNotifications((prev) =>
                prev.map((n) => (n.id === notificationId ? { ...n, read: true } : n))
            )
            setUnreadCount((prev) => Math.max(0, prev - 1))
        } catch (error) {
            console.error("Error in markAsRead:", error)
        }
    }, [])

    // Mark all as read
    const markAllAsRead = useCallback(async () => {
        if (!doctorId) return

        try {
            const supabase = createClient()
            const { error } = await supabase
                .from("notifications")
                .update({ read: true })
                .eq("doctor_id", doctorId)
                .eq("read", false)

            if (error) {
                console.error("Error marking all as read:", error)
                return
            }

            // Update local state
            setNotifications((prev) => prev.map((n) => ({ ...n, read: true })))
            setUnreadCount(0)
        } catch (error) {
            console.error("Error in markAllAsRead:", error)
        }
    }, [doctorId])

    // Poll for new notifications every 30 seconds
    useEffect(() => {
        fetchNotifications()
        const interval = setInterval(fetchNotifications, 30000)
        return () => clearInterval(interval)
    }, [fetchNotifications])

    // Request notification permission on mount
    useEffect(() => {
        if (typeof window !== "undefined" && "Notification" in window) {
            if (Notification.permission === "default") {
                Notification.requestPermission()
            }
        }
    }, [])

    return {
        notifications,
        unreadCount,
        loading,
        markAsRead,
        markAllAsRead: async () => {
            if (!doctorId && !recipientRole) return

            try {
                const supabase = createClient()
                let query = supabase
                    .from("notifications")
                    .update({ read: true })
                    .eq("read", false)

                if (doctorId && recipientRole) {
                    query = query.or(`doctor_id.eq.${doctorId},recipient_role.eq.${recipientRole}`)
                } else if (doctorId) {
                    query = query.eq("doctor_id", doctorId)
                } else {
                    query = query.eq("recipient_role", recipientRole)
                }

                const { error } = await query

                if (error) {
                    console.error("Error marking all as read:", error)
                    return
                }

                // Update local state
                setNotifications((prev) => prev.map((n) => ({ ...n, read: true })))
                setUnreadCount(0)
            } catch (error) {
                console.error("Error in markAllAsRead:", error)
            }
        },
        refresh: fetchNotifications,
    }
}
