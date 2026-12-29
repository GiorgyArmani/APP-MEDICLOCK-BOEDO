export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type DoctorRole = "doctor" | "administrator" | "honorarios"
export type ShiftStatus = "new" | "free" | "confirmed" | "rejected" | "free_pending"
export type ShiftType = "assigned" | "free"
export type AdmissionOrigin = "derivacion" | "consultorio"

export interface Database {
  public: {
    Tables: {
      doctors: {
        Row: {
          id: string
          email: string
          full_name: string
          first_name: string | null
          last_name: string | null
          phone_number: string | null
          role: DoctorRole
          rejected_count: number
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          email: string
          full_name: string
          first_name?: string | null
          last_name?: string | null
          phone_number?: string | null
          role: DoctorRole
          rejected_count?: number
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          email?: string
          full_name?: string
          first_name?: string | null
          last_name?: string | null
          phone_number?: string | null
          role?: DoctorRole
          rejected_count?: number
          created_at?: string
          updated_at?: string
        }
        Relationships: []
      }
      shifts: {
        Row: {
          id: string
          doctor_id: string | null
          shift_type: ShiftType
          shift_category: string
          shift_area: string
          shift_hours: string
          shift_date: string
          status: ShiftStatus
          notes: string | null
          free_pending_at: string | null
          created_at: string
          updated_at: string
          recurrence_id: string | null
          clock_in: string | null
          clock_out: string | null
          closed_at: string | null
          emergency_assigned_at: string | null
          clock_in_lat: number | null
          clock_in_lng: number | null
          clock_in_accuracy: number | null
          clock_in_distance_m: number | null
          clock_in_location_id: string | null
          clock_out_lat: number | null
          clock_out_lng: number | null
          clock_out_accuracy: number | null
          clock_out_distance_m: number | null
          clock_out_location_id: string | null
          doctor_notes: string | null
        }
        Insert: {
          id?: string
          doctor_id?: string | null
          shift_type?: ShiftType
          shift_category: string
          shift_area: string
          shift_hours: string
          shift_date: string
          status?: ShiftStatus
          notes?: string | null
          assigned_to_pool?: DoctorRole[] | null
          free_pending_at?: string | null
          created_at?: string
          updated_at?: string
          recurrence_id?: string | null
          clock_in?: string | null
          clock_out?: string | null
          closed_at?: string | null
          emergency_assigned_at?: string | null
          clock_in_lat?: number | null
          clock_in_lng?: number | null
          clock_in_accuracy?: number | null
          clock_in_distance_m?: number | null
          clock_in_location_id?: string | null
          clock_out_lat?: number | null
          clock_out_lng?: number | null
          clock_out_accuracy?: number | null
          clock_out_distance_m?: number | null
          clock_out_location_id?: string | null
          doctor_notes?: string | null
        }
        Update: {
          id?: string
          doctor_id?: string | null
          shift_type?: ShiftType
          shift_category?: string
          shift_area?: string
          shift_hours?: string
          shift_date?: string
          status?: ShiftStatus
          notes?: string | null
          assigned_to_pool?: DoctorRole[] | null
          free_pending_at?: string | null
          created_at?: string
          updated_at?: string
          recurrence_id?: string | null
          clock_in?: string | null
          clock_out?: string | null
          closed_at?: string | null
          emergency_assigned_at?: string | null
          clock_in_lat?: number | null
          clock_in_lng?: number | null
          clock_in_accuracy?: number | null
          clock_in_distance_m?: number | null
          clock_in_location_id?: string | null
          clock_out_lat?: number | null
          clock_out_lng?: number | null
          clock_out_accuracy?: number | null
          clock_out_distance_m?: number | null
          clock_out_location_id?: string | null
          doctor_notes?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "shifts_doctor_id_fkey"
            columns: ["doctor_id"]
            isOneToOne: false
            referencedRelation: "doctors"
            referencedColumns: ["id"]
          }
        ]
      }
      shift_events: {
        Row: {
          id: string
          shift_id: string
          event_type: string
          doctor_id: string | null
          notes: string | null
          created_at: string
        }
        Insert: {
          id?: string
          shift_id: string
          event_type: string
          doctor_id?: string | null
          notes?: string | null
          created_at?: string
        }
        Update: {
          id?: string
          shift_id?: string
          event_type?: string
          doctor_id?: string | null
          notes?: string | null
          created_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "shift_events_shift_id_fkey"
            columns: ["shift_id"]
            isOneToOne: false
            referencedRelation: "shifts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "shift_events_doctor_id_fkey"
            columns: ["doctor_id"]
            isOneToOne: false
            referencedRelation: "doctors"
            referencedColumns: ["id"]
          }
        ]
      }
      availability: {
        Row: {
          id: string
          doctor_id: string
          day_of_week: number
          start_time: string
          end_time: string
          is_available: boolean
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          doctor_id: string
          day_of_week: number
          start_time: string
          end_time: string
          is_available?: boolean
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          doctor_id?: string
          day_of_week?: number
          start_time?: string
          end_time?: string
          is_available?: boolean
          created_at?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "availability_doctor_id_fkey"
            columns: ["doctor_id"]
            isOneToOne: false
            referencedRelation: "doctors"
            referencedColumns: ["id"]
          }
        ]
      }
      notifications: {
        Row: {
          id: string
          type: string
          message: string
          shift_id: string | null
          doctor_id: string | null
          recipient_role: DoctorRole | null
          read: boolean
          created_at: string
        }
        Insert: {
          id?: string
          type: string
          message: string
          shift_id?: string | null
          doctor_id?: string | null
          recipient_role?: DoctorRole | null
          read?: boolean
          created_at?: string
        }
        Update: {
          id?: string
          type?: string
          message?: string
          shift_id?: string | null
          doctor_id?: string | null
          recipient_role?: DoctorRole | null
          read?: boolean
          created_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "notifications_shift_id_fkey"
            columns: ["shift_id"]
            isOneToOne: false
            referencedRelation: "shifts"
            referencedColumns: ["id"]
          }
        ]
      },
      users: {
        Row: {
          id: string
          role: string
        }
        Insert: {
          id: string
          role: string
        }
        Update: {
          id?: string
          role?: string
        }
        Relationships: []
      }
      chat_messages: {
        Row: {
          id: string
          doctor_id: string
          sender_id: string
          content: string
          whatsapp_id: string | null
          is_read: boolean
          created_at: string
        }
        Insert: {
          id?: string
          doctor_id: string
          sender_id: string
          content: string
          whatsapp_id?: string | null
          is_read?: boolean
          created_at?: string
        }
        Update: {
          id?: string
          doctor_id?: string
          sender_id?: string
          content?: string
          whatsapp_id?: string | null
          is_read?: boolean
          created_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "chat_messages_doctor_id_fkey"
            columns: ["doctor_id"]
            isOneToOne: false
            referencedRelation: "doctors"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "chat_messages_sender_id_fkey"
            columns: ["sender_id"]
            isOneToOne: false
            referencedRelation: "doctors"
            referencedColumns: ["id"]
          }
        ]
      }
      work_locations: {
        Row: {
          id: string
          name: string
          latitude: number
          longitude: number
          radius_meters: number
          is_active: boolean
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          name: string
          latitude: number
          longitude: number
          radius_meters?: number
          is_active?: boolean
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          name?: string
          latitude?: number
          longitude?: number
          radius_meters?: number
          is_active?: boolean
          created_at?: string
          updated_at?: string
        }
        Relationships: []
      }
      push_subscriptions: {
        Row: { endpoint: string; doctor_id: string; p256dh: string; auth: string }
        Insert: { endpoint: string; doctor_id: string; p256dh: string; auth: string }
        Update: { doctor_id?: string; p256dh?: string; auth?: string }
        Relationships: []
      }
      shift_reminders: {
        Row: { shift_id: string; doctor_id: string; kind: string; sent_at: string }
        Insert: { shift_id: string; doctor_id: string; kind: string; sent_at?: string }
        Update: { sent_at?: string }
        Relationships: []
      }
      billing_values: {
        Row: {
          key: string
          value: number | null
          updated_at: string
        }
        Insert: {
          key: string
          value?: number | null
          updated_at?: string
        }
        Update: {
          value?: number | null
          updated_at?: string
        }
        Relationships: []
      }
      liquidations: {
        Row: {
          id: string
          doctor_id: string
          doctor_name: string
          period_from: string
          period_to: string
          mode: "hours" | "admissions" | "both"
          total: number
          detail: Json
          created_by_name: string
          created_at: string
          voided_at: string | null
          voided_by_name: string | null
        }
        Insert: {
          doctor_id: string
          doctor_name: string
          period_from: string
          period_to: string
          mode: "hours" | "admissions" | "both"
          total: number
          detail: Json
          created_by_name: string
        }
        Update: {
          voided_at?: string | null
          voided_by_name?: string | null
        }
        Relationships: []
      }
      shift_admissions: {
        Row: {
          id: string
          shift_id: string
          doctor_id: string
          patient_name: string
          document_number: string
          origin: AdmissionOrigin
          created_at: string
        }
        Insert: {
          id?: string
          shift_id: string
          doctor_id: string
          patient_name: string
          document_number: string
          origin: AdmissionOrigin
          created_at?: string
        }
        Update: {
          id?: string
          shift_id?: string
          doctor_id?: string
          patient_name?: string
          document_number?: string
          origin?: AdmissionOrigin
          created_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "shift_admissions_shift_id_fkey"
            columns: ["shift_id"]
            isOneToOne: false
            referencedRelation: "shifts"
            referencedColumns: ["id"]
          }
        ]
      }
    }
    Views: {}
    Functions: {}
    Enums: {
      doctor_role: DoctorRole
      shift_status: ShiftStatus
      shift_type: ShiftType
    }
    CompositeTypes: {}
  }
}

// Export type aliases for convenience
export type Doctor = Database["public"]["Tables"]["doctors"]["Row"]
export type DoctorInsert = Database["public"]["Tables"]["doctors"]["Insert"]
export type DoctorUpdate = Database["public"]["Tables"]["doctors"]["Update"]

export type Shift = Database["public"]["Tables"]["shifts"]["Row"]
export type ShiftInsert = Database["public"]["Tables"]["shifts"]["Insert"]
export type ShiftUpdate = Database["public"]["Tables"]["shifts"]["Update"]

export type ShiftEvent = Database["public"]["Tables"]["shift_events"]["Row"]
export type ShiftEventInsert = Database["public"]["Tables"]["shift_events"]["Insert"]

export type Notification = Database["public"]["Tables"]["notifications"]["Row"]
export type NotificationInsert = Database["public"]["Tables"]["notifications"]["Insert"]

export type ChatMessage = Database["public"]["Tables"]["chat_messages"]["Row"]
export type ChatMessageInsert = Database["public"]["Tables"]["chat_messages"]["Insert"]

export type WorkLocation = Database["public"]["Tables"]["work_locations"]["Row"]
export type WorkLocationInsert = Database["public"]["Tables"]["work_locations"]["Insert"]
export type WorkLocationUpdate = Database["public"]["Tables"]["work_locations"]["Update"]

export type BillingValue = Database["public"]["Tables"]["billing_values"]["Row"]

export type ShiftAdmission = Database["public"]["Tables"]["shift_admissions"]["Row"]

/** Everything but `detail`, which holds patient data and is only loaded to issue the PDF */
export type LiquidationSummary = Omit<Database["public"]["Tables"]["liquidations"]["Row"], "detail">

export type PushSubscriptionRow = Database["public"]["Tables"]["push_subscriptions"]["Row"]
