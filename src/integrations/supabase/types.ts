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
    PostgrestVersion: "14.18"
  }
  public: {
    Tables: {
      admin_audit_log: {
        Row: {
          action: string
          admin_id: string
          created_at: string
          details: NonNullable<Json>
          id: string
          target_id: string | null
          target_type: string
        }
        ComputedFields: never
        Insert: {
          action: string
          admin_id: string
          created_at?: string
          details?: NonNullable<Json>
          id?: string
          target_id?: string | null
          target_type: string
        }
        Update: {
          action?: string
          admin_id?: string
          created_at?: string
          details?: NonNullable<Json>
          id?: string
          target_id?: string | null
          target_type?: string
        }
        Relationships: []
      }
      bookings: {
        Row: {
          advance_paid: number
          cancelled_at: string | null
          commission_amount: number
          confirmed_at: string | null
          court_id: string
          created_at: string
          end_at: string
          guest_name: string | null
          guest_phone: string | null
          hold_expires_at: string | null
          id: string
          notes: string | null
          player_id: string | null
          source: Database["public"]["Enums"]["booking_source"]
          start_at: string
          status: Database["public"]["Enums"]["booking_status"]
          total_amount: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          advance_paid?: number
          cancelled_at?: string | null
          commission_amount?: number
          confirmed_at?: string | null
          court_id: string
          created_at?: string
          end_at: string
          guest_name?: string | null
          guest_phone?: string | null
          hold_expires_at?: string | null
          id?: string
          notes?: string | null
          player_id?: string | null
          source?: Database["public"]["Enums"]["booking_source"]
          start_at: string
          status?: Database["public"]["Enums"]["booking_status"]
          total_amount?: number
          updated_at?: string
        }
        Update: {
          advance_paid?: number
          cancelled_at?: string | null
          commission_amount?: number
          confirmed_at?: string | null
          court_id?: string
          created_at?: string
          end_at?: string
          guest_name?: string | null
          guest_phone?: string | null
          hold_expires_at?: string | null
          id?: string
          notes?: string | null
          player_id?: string | null
          source?: Database["public"]["Enums"]["booking_source"]
          start_at?: string
          status?: Database["public"]["Enums"]["booking_status"]
          total_amount?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "bookings_court_id_fkey"
            columns: ["court_id"]
            isOneToOne: false
            referencedRelation: "courts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "bookings_player_id_fkey"
            columns: ["player_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      court_hours: {
        Row: {
          close_time: string | null
          court_id: string
          created_at: string
          day_of_week: number
          is_open: boolean
          open_time: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          close_time?: string | null
          court_id: string
          created_at?: string
          day_of_week: number
          is_open?: boolean
          open_time?: string | null
          updated_at?: string
        }
        Update: {
          close_time?: string | null
          court_id?: string
          created_at?: string
          day_of_week?: number
          is_open?: boolean
          open_time?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "court_hours_court_id_fkey"
            columns: ["court_id"]
            isOneToOne: false
            referencedRelation: "courts"
            referencedColumns: ["id"]
          },
        ]
      }
      courts: {
        Row: {
          created_at: string
          id: string
          is_active: boolean
          name: string
          slot_minutes: number
          sports: string[]
          turf_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          is_active?: boolean
          name: string
          slot_minutes?: number
          sports?: string[]
          turf_id: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          is_active?: boolean
          name?: string
          slot_minutes?: number
          sports?: string[]
          turf_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "courts_turf_id_fkey"
            columns: ["turf_id"]
            isOneToOne: false
            referencedRelation: "turfs"
            referencedColumns: ["id"]
          },
        ]
      }
      payouts: {
        Row: {
          amount: number
          created_at: string
          currency: string
          id: string
          owner_id: string
          paid_at: string | null
          period_end: string
          period_start: string
          status: Database["public"]["Enums"]["payout_status"]
        }
        ComputedFields: never
        Insert: {
          amount?: number
          created_at?: string
          currency?: string
          id?: string
          owner_id: string
          paid_at?: string | null
          period_end: string
          period_start: string
          status?: Database["public"]["Enums"]["payout_status"]
        }
        Update: {
          amount?: number
          created_at?: string
          currency?: string
          id?: string
          owner_id?: string
          paid_at?: string | null
          period_end?: string
          period_start?: string
          status?: Database["public"]["Enums"]["payout_status"]
        }
        Relationships: [
          {
            foreignKeyName: "payouts_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      platform_settings: {
        Row: {
          setting_key: string
          setting_value: NonNullable<Json>
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          setting_key: string
          setting_value: NonNullable<Json>
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          setting_key?: string
          setting_value?: NonNullable<Json>
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "platform_settings_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      pricing_rules: {
        Row: {
          court_id: string
          created_at: string
          days_of_week: number[]
          end_time: string
          id: string
          label: string
          price_per_slot: number
          priority: number
          start_time: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          court_id: string
          created_at?: string
          days_of_week?: number[]
          end_time: string
          id?: string
          label: string
          price_per_slot?: number
          priority?: number
          start_time: string
          updated_at?: string
        }
        Update: {
          court_id?: string
          created_at?: string
          days_of_week?: number[]
          end_time?: string
          id?: string
          label?: string
          price_per_slot?: number
          priority?: number
          start_time?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "pricing_rules_court_id_fkey"
            columns: ["court_id"]
            isOneToOne: false
            referencedRelation: "courts"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          created_at: string
          email: string | null
          full_name: string
          id: string
          phone: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email?: string | null
          full_name?: string
          id: string
          phone?: string | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          email?: string | null
          full_name?: string
          id?: string
          phone?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      turfs: {
        Row: {
          address: string
          amenities: string[]
          area: string
          city: string
          commission_pct_override: number | null
          created_at: string
          description: string
          id: string
          latitude: number | null
          longitude: number | null
          name: string
          owner_id: string
          photos: string[]
          status: Database["public"]["Enums"]["turf_status"]
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          address: string
          amenities?: string[]
          area?: string
          city: string
          commission_pct_override?: number | null
          created_at?: string
          description?: string
          id?: string
          latitude?: number | null
          longitude?: number | null
          name: string
          owner_id: string
          photos?: string[]
          status?: Database["public"]["Enums"]["turf_status"]
          updated_at?: string
        }
        Update: {
          address?: string
          amenities?: string[]
          area?: string
          city?: string
          commission_pct_override?: number | null
          created_at?: string
          description?: string
          id?: string
          latitude?: number | null
          longitude?: number | null
          name?: string
          owner_id?: string
          photos?: string[]
          status?: Database["public"]["Enums"]["turf_status"]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "turfs_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      user_roles: {
        Row: {
          created_at: string
          role: Database["public"]["Enums"]["user_role"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          role: Database["public"]["Enums"]["user_role"]
          user_id: string
        }
        Update: {
          created_at?: string
          role?: Database["public"]["Enums"]["user_role"]
          user_id?: string
        }
        Relationships: []
      }
      wallet_transactions: {
        Row: {
          amount: number
          balance_after: number
          booking_id: string | null
          created_at: string
          created_by: string | null
          id: string
          kind: string
          note: string | null
          reference: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          balance_after: number
          booking_id?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          kind: string
          note?: string | null
          reference?: string | null
          user_id: string
        }
        Update: {
          amount?: number
          balance_after?: number
          booking_id?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          kind?: string
          note?: string | null
          reference?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "wallet_transactions_booking_id_fkey"
            columns: ["booking_id"]
            isOneToOne: false
            referencedRelation: "bookings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "wallet_transactions_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      wallets: {
        Row: {
          balance: number
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          balance?: number
          updated_at?: string
          user_id: string
        }
        Update: {
          balance?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "wallets_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      admin_audit_list: {
        Args: { p_limit?: number }
        Returns: {
          action: string
          created_at: string
          details: Json
          id: string
          target_id: string
          target_type: string
        }[]
      }
      admin_cancel_booking: {
        Args: { p_booking: string; p_reason: string }
        Returns: undefined
      }
      admin_list_bookings: {
        Args: {
          p_from?: string
          p_limit?: number
          p_status?: string
          p_to?: string
        }
        Returns: {
          court_name: string
          created_at: string
          end_at: string
          guest_name: string
          id: string
          player_email: string
          player_name: string
          player_phone: string
          source: string
          start_at: string
          status: string
          total_amount: number
          turf_name: string
        }[]
      }
      admin_list_turfs: {
        Args: { p_status?: string }
        Returns: {
          area: string
          city: string
          court_count: number
          created_at: string
          id: string
          name: string
          owner_email: string
          owner_id: string
          owner_name: string
          owner_phone: string
          status: string
        }[]
      }
      admin_list_users: {
        Args: { p_role?: string }
        Returns: {
          booking_count: number
          created_at: string
          email: string
          full_name: string
          id: string
          phone: string
          role: string
          turf_count: number
        }[]
      }
      admin_list_wallets: {
        Args: { p_search?: string }
        Returns: {
          balance: number
          email: string
          full_name: string
          id: string
          last_topup_at: string
          phone: string
        }[]
      }
      admin_overview: { Args: Record<PropertyKey, never>; Returns: Json }
      admin_set_turf_status: {
        Args: {
          p_note?: string
          p_status: Database["public"]["Enums"]["turf_status"]
          p_turf: string
        }
        Returns: undefined
      }
      admin_wallet_adjust: {
        Args: { p_amount: number; p_note: string; p_user: string }
        Returns: number
      }
      admin_wallet_history: {
        Args: { p_limit?: number; p_user: string }
        Returns: {
          amount: number
          balance_after: number
          booking_id: string
          created_at: string
          id: string
          kind: string
          note: string
          reference: string
        }[]
      }
      admin_wallet_topup: {
        Args: {
          p_amount: number
          p_note?: string
          p_reference: string
          p_user: string
        }
        Returns: number
      }
      assign_initial_role: {
        Args: { p_role: Database["public"]["Enums"]["user_role"] }
        Returns: Database["public"]["Enums"]["user_role"]
      }
      cancel_booking: { Args: { p_booking: string }; Returns: undefined }
      confirm_booking: { Args: { p_booking: string }; Returns: undefined }
      expire_holds: { Args: Record<PropertyKey, never>; Returns: number }
      get_court_slots: {
        Args: { p_court: string; p_date: string }
        Returns: {
          is_available: boolean
          price: number
          slot_end: string
          slot_start: string
        }[]
      }
      get_slots: {
        Args: { p_court: string; p_date: string }
        Returns: {
          is_available: boolean
          price: number
          slot_end: string
          slot_start: string
        }[]
      }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["user_role"]
          _user_id: string
        }
        Returns: boolean
      }
      hold_slot: {
        Args: { p_court: string; p_end: string; p_start: string }
        Returns: string
      }
      my_role: {
        Args: Record<PropertyKey, never>
        Returns: Database["public"]["Enums"]["user_role"]
      }
      owner_block_slot: {
        Args: {
          p_court: string
          p_end: string
          p_guest_name: string
          p_guest_phone: string
          p_notes: string
          p_source: Database["public"]["Enums"]["booking_source"]
          p_start: string
        }
        Returns: string
      }
      owner_release_block: { Args: { p_booking: string }; Returns: undefined }
      pay_booking_from_wallet: { Args: { p_booking: string }; Returns: number }
      slot_price: {
        Args: { p_court: string; p_end: string; p_start: string }
        Returns: number
      }
    }
    Enums: {
      booking_source: "online" | "walk_in" | "phone" | "other"
      booking_status: "held" | "confirmed" | "blocked" | "cancelled"
      payout_status: "pending" | "paid" | "failed"
      turf_status: "approved" | "hidden" | "pending" | "rejected"
      user_role: "player" | "owner" | "admin"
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
      booking_source: ["online", "walk_in", "phone", "other"],
      booking_status: ["held", "confirmed", "blocked", "cancelled"],
      payout_status: ["pending", "paid", "failed"],
      turf_status: ["approved", "hidden", "pending", "rejected"],
      user_role: ["player", "owner", "admin"],
    },
  },
} as const
