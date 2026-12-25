export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "17.2"
  }
  public: {
    Tables: {
      admin_emails: {
        Row: {
          email: string
        }
        ComputedFields: never
        Insert: {
          email: string
        }
        Update: {
          email?: string
        }
        Relationships: []
      }
      contact_messages: {
        Row: {
          consent: boolean
          contact: string
          created_at: string
          id: string
          message: string
          name: string
        }
        ComputedFields: never
        Insert: {
          consent?: boolean
          contact: string
          created_at?: string
          id?: string
          message: string
          name: string
        }
        Update: {
          consent?: boolean
          contact?: string
          created_at?: string
          id?: string
          message?: string
          name?: string
        }
        Relationships: []
      }
      email_log: {
        Row: {
          created_at: string
          dedupe_key: string | null
          id: string
          kind: string
          recipient_hash: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          dedupe_key?: string | null
          id?: string
          kind: string
          recipient_hash: string
        }
        Update: {
          created_at?: string
          dedupe_key?: string | null
          id?: string
          kind?: string
          recipient_hash?: string
        }
        Relationships: []
      }
      group_sessions: {
        Row: {
          capacity: number
          created_at: string
          description: string
          id: string
          image_path: string | null
          image_url: string | null
          is_published: boolean
          price_rub: number
          seats_taken: number
          second_session_date: string | null
          session_date: string
          theme: string
        }
        ComputedFields: never
        Insert: {
          capacity?: number
          created_at?: string
          description?: string
          id?: string
          image_path?: string | null
          image_url?: string | null
          is_published?: boolean
          price_rub?: number
          seats_taken?: number
          second_session_date?: string | null
          session_date: string
          theme: string
        }
        Update: {
          capacity?: number
          created_at?: string
          description?: string
          id?: string
          image_path?: string | null
          image_url?: string | null
          is_published?: boolean
          price_rub?: number
          seats_taken?: number
          second_session_date?: string | null
          session_date?: string
          theme?: string
        }
        Relationships: []
      }
      notifications: {
        Row: {
          area: string
          body: string
          created_at: string
          id: string
          kind: string
          read_at: string | null
          section: string
          title: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          area?: string
          body?: string
          created_at?: string
          id?: string
          kind: string
          read_at?: string | null
          section?: string
          title: string
          user_id: string
        }
        Update: {
          area?: string
          body?: string
          created_at?: string
          id?: string
          kind?: string
          read_at?: string | null
          section?: string
          title?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "notifications_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      page_views: {
        Row: {
          created_at: string
          device: string
          id: number
          path: string
          referrer_host: string
          visit_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          device: string
          id?: never
          path: string
          referrer_host?: string
          visit_id: string
        }
        Update: {
          created_at?: string
          device?: string
          id?: never
          path?: string
          referrer_host?: string
          visit_id?: string
        }
        Relationships: []
      }
      payment_settings: {
        Row: {
          id: boolean
          prepayment_percent: number
          prepayment_timing: string
          yookassa_enabled: boolean
          yookassa_shop_id: string
        }
        ComputedFields: never
        Insert: {
          id?: boolean
          prepayment_percent?: number
          prepayment_timing?: string
          yookassa_enabled?: boolean
          yookassa_shop_id?: string
        }
        Update: {
          id?: boolean
          prepayment_percent?: number
          prepayment_timing?: string
          yookassa_enabled?: boolean
          yookassa_shop_id?: string
        }
        Relationships: []
      }
      profiles: {
        Row: {
          contact: string
          created_at: string
          full_name: string
          id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          contact?: string
          created_at?: string
          full_name?: string
          id: string
          updated_at?: string
        }
        Update: {
          contact?: string
          created_at?: string
          full_name?: string
          id?: string
          updated_at?: string
        }
        Relationships: []
      }
      telegram_accounts: {
        Row: {
          created_at: string
          first_name: string
          telegram_id: number
          updated_at: string
          user_id: string
          username: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          first_name?: string
          telegram_id: number
          updated_at?: string
          user_id: string
          username?: string
        }
        Update: {
          created_at?: string
          first_name?: string
          telegram_id?: number
          updated_at?: string
          user_id?: string
          username?: string
        }
        Relationships: [
          {
            foreignKeyName: "telegram_accounts_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      telegram_logins: {
        Row: {
          created_at: string
          expires_at: string
          id: string
          poll_hash: string
          purpose: string
          start_token: string
          status: string
          telegram_id: number | null
          telegram_name: string
          telegram_username: string
          updated_at: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          expires_at?: string
          id?: string
          poll_hash: string
          purpose: string
          start_token: string
          status?: string
          telegram_id?: number | null
          telegram_name?: string
          telegram_username?: string
          updated_at?: string
          user_id?: string | null
        }
        Update: {
          created_at?: string
          expires_at?: string
          id?: string
          poll_hash?: string
          purpose?: string
          start_token?: string
          status?: string
          telegram_id?: number | null
          telegram_name?: string
          telegram_username?: string
          updated_at?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "telegram_logins_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      user_roles: {
        Row: {
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
      workshop_dates: {
        Row: {
          date: string
          is_available: boolean
        }
        ComputedFields: never
        Insert: {
          date: string
          is_available?: boolean
        }
        Update: {
          date?: string
          is_available?: boolean
        }
        Relationships: []
      }
      workshop_payments: {
        Row: {
          amount_rub: number
          confirmation_url: string | null
          created_at: string
          id: string
          kind: string
          method: string
          note: string
          paid_at: string | null
          provider_payment_id: string | null
          request_id: string
          status: string
        }
        ComputedFields: never
        Insert: {
          amount_rub: number
          confirmation_url?: string | null
          created_at?: string
          id?: string
          kind: string
          method: string
          note?: string
          paid_at?: string | null
          provider_payment_id?: string | null
          request_id: string
          status?: string
        }
        Update: {
          amount_rub?: number
          confirmation_url?: string | null
          created_at?: string
          id?: string
          kind?: string
          method?: string
          note?: string
          paid_at?: string | null
          provider_payment_id?: string | null
          request_id?: string
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "workshop_payments_request_id_fkey"
            columns: ["request_id"]
            isOneToOne: false
            referencedRelation: "workshop_requests"
            referencedColumns: ["id"]
          },
        ]
      }
      workshop_requests: {
        Row: {
          artwork_title: string | null
          booking_date: string | null
          comment: string
          consent: boolean
          contact: string
          created_at: string
          details_submitted_at: string | null
          direction: string
          estimated_price_rub: number | null
          genre: string
          goal: string
          group_session_id: string | null
          id: string
          idea: string | null
          interior_paths: string[]
          materials: string | null
          name: string
          painting_size: string | null
          participant_count: number | null
          participants: string
          purpose: string | null
          reference_paths: string[]
          reference_type: string
          rules_accepted_at: string | null
          session_days: number | null
          status: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          artwork_title?: string | null
          booking_date?: string | null
          comment?: string
          consent?: boolean
          contact: string
          created_at?: string
          details_submitted_at?: string | null
          direction: string
          estimated_price_rub?: number | null
          genre: string
          goal: string
          group_session_id?: string | null
          id?: string
          idea?: string | null
          interior_paths?: string[]
          materials?: string | null
          name: string
          painting_size?: string | null
          participant_count?: number | null
          participants: string
          purpose?: string | null
          reference_paths?: string[]
          reference_type: string
          rules_accepted_at?: string | null
          session_days?: number | null
          status?: string
          user_id?: string | null
        }
        Update: {
          artwork_title?: string | null
          booking_date?: string | null
          comment?: string
          consent?: boolean
          contact?: string
          created_at?: string
          details_submitted_at?: string | null
          direction?: string
          estimated_price_rub?: number | null
          genre?: string
          goal?: string
          group_session_id?: string | null
          id?: string
          idea?: string | null
          interior_paths?: string[]
          materials?: string | null
          name?: string
          painting_size?: string | null
          participant_count?: number | null
          participants?: string
          purpose?: string | null
          reference_paths?: string[]
          reference_type?: string
          rules_accepted_at?: string | null
          session_days?: number | null
          status?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "workshop_requests_group_session_id_fkey"
            columns: ["group_session_id"]
            isOneToOne: false
            referencedRelation: "group_sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      workshop_settings: {
        Row: {
          directions: string
          id: boolean
          instagram_url: string
          price_per_person_rub: number
          schedule_modal_enabled: boolean
          snow_enabled: boolean
          telegram_url: string
          whatsapp_url: string
        }
        ComputedFields: never
        Insert: {
          directions?: string
          id?: boolean
          instagram_url?: string
          price_per_person_rub?: number
          schedule_modal_enabled?: boolean
          snow_enabled?: boolean
          telegram_url?: string
          whatsapp_url?: string
        }
        Update: {
          directions?: string
          id?: boolean
          instagram_url?: string
          price_per_person_rub?: number
          schedule_modal_enabled?: boolean
          snow_enabled?: boolean
          telegram_url?: string
          whatsapp_url?: string
        }
        Relationships: []
      }
      workshop_types: {
        Row: {
          capacity_text: string
          description: string
          details: string
          goal: string
          h1: string
          image_author: string | null
          image_path: string | null
          image_title: string | null
          image_year: string | null
          is_published: boolean
          max_participants: number
          meta_description: string
          note: string
          price_rub: number | null
          second_image_author: string | null
          second_image_path: string | null
          second_image_title: string | null
          second_image_year: string | null
          seo_title: string
          slug: string
          sort_order: number
          steps: string
          tags: string[]
        }
        ComputedFields: never
        Insert: {
          capacity_text: string
          description: string
          details: string
          goal: string
          h1: string
          image_author?: string | null
          image_path?: string | null
          image_title?: string | null
          image_year?: string | null
          is_published?: boolean
          max_participants?: number
          meta_description: string
          note?: string
          price_rub?: number | null
          second_image_author?: string | null
          second_image_path?: string | null
          second_image_title?: string | null
          second_image_year?: string | null
          seo_title: string
          slug: string
          sort_order: number
          steps?: string
          tags?: string[]
        }
        Update: {
          capacity_text?: string
          description?: string
          details?: string
          goal?: string
          h1?: string
          image_author?: string | null
          image_path?: string | null
          image_title?: string | null
          image_year?: string | null
          is_published?: boolean
          max_participants?: number
          meta_description?: string
          note?: string
          price_rub?: number | null
          second_image_author?: string | null
          second_image_path?: string | null
          second_image_title?: string | null
          second_image_year?: string | null
          seo_title?: string
          slug?: string
          sort_order?: number
          steps?: string
          tags?: string[]
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      admin_site_stats: { Args: { _days?: number }; Returns: Json }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      notification_rub: { Args: { _amount: number }; Returns: string }
      notify_admins: {
        Args: { _body: string; _kind: string; _section: string; _title: string }
        Returns: undefined
      }
      notify_user: {
        Args: {
          _body: string
          _kind: string
          _section: string
          _title: string
          _user: string
        }
        Returns: undefined
      }
      workshop_slug: { Args: { _name: string }; Returns: string }
    }
    Enums: {
      app_role: "admin" | "user"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {
      app_role: ["admin", "user"],
    },
  },
} as const
