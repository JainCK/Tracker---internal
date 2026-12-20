export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "17.1";
  };
  public: {
    Tables: {
      app_settings: {
        Row: {
          key: string;
          value: NonNullable<Json>;
        };
        ComputedFields: never;
        Insert: {
          key: string;
          value: NonNullable<Json>;
        };
        Update: {
          key?: string;
          value?: NonNullable<Json>;
        };
        Relationships: [];
      };
      audit_log: {
        Row: {
          action: string;
          actor: string | null;
          at: string;
          changes: Json | null;
          id: number;
          row_id: string | null;
          table_name: string;
        };
        ComputedFields: never;
        Insert: {
          action: string;
          actor?: string | null;
          at?: string;
          changes?: Json | null;
          id?: number;
          row_id?: string | null;
          table_name: string;
        };
        Update: {
          action?: string;
          actor?: string | null;
          at?: string;
          changes?: Json | null;
          id?: number;
          row_id?: string | null;
          table_name?: string;
        };
        Relationships: [];
      };
      businesses: {
        Row: {
          city: string | null;
          created_at: string;
          created_by: string | null;
          deleted_at: string | null;
          id: string;
          industry_id: string | null;
          industry_other: string | null;
          name: string;
          name_norm: string | null;
          updated_at: string;
          website: string | null;
        };
        ComputedFields: never;
        Insert: {
          city?: string | null;
          created_at?: string;
          created_by?: string | null;
          deleted_at?: string | null;
          id?: string;
          industry_id?: string | null;
          industry_other?: string | null;
          name: string;
          name_norm?: never;
          updated_at?: string;
          website?: string | null;
        };
        Update: {
          city?: string | null;
          created_at?: string;
          created_by?: string | null;
          deleted_at?: string | null;
          id?: string;
          industry_id?: string | null;
          industry_other?: string | null;
          name?: string;
          name_norm?: never;
          updated_at?: string;
          website?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "businesses_created_by_fkey";
            columns: ["created_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "businesses_industry_id_fkey";
            columns: ["industry_id"];
            isOneToOne: false;
            referencedRelation: "options";
            referencedColumns: ["id"];
          },
        ];
      };
      contacts: {
        Row: {
          created_at: string;
          created_by: string | null;
          deleted_at: string | null;
          email: string | null;
          full_name: string;
          id: string;
          phone_e164: string | null;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          created_by?: string | null;
          deleted_at?: string | null;
          email?: string | null;
          full_name: string;
          id?: string;
          phone_e164?: string | null;
          updated_at?: string;
        };
        Update: {
          created_at?: string;
          created_by?: string | null;
          deleted_at?: string | null;
          email?: string | null;
          full_name?: string;
          id?: string;
          phone_e164?: string | null;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "contacts_created_by_fkey";
            columns: ["created_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      followups: {
        Row: {
          attempt_no: number | null;
          channel: Database["public"]["Enums"]["channel"];
          completed_at: string | null;
          created_at: string;
          created_by: string | null;
          due_date: string;
          id: string;
          lead_id: string;
          state: Database["public"]["Enums"]["fu_state"];
        };
        ComputedFields: never;
        Insert: {
          attempt_no?: number | null;
          channel: Database["public"]["Enums"]["channel"];
          completed_at?: string | null;
          created_at?: string;
          created_by?: string | null;
          due_date: string;
          id?: string;
          lead_id: string;
          state?: Database["public"]["Enums"]["fu_state"];
        };
        Update: {
          attempt_no?: number | null;
          channel?: Database["public"]["Enums"]["channel"];
          completed_at?: string | null;
          created_at?: string;
          created_by?: string | null;
          due_date?: string;
          id?: string;
          lead_id?: string;
          state?: Database["public"]["Enums"]["fu_state"];
        };
        Relationships: [
          {
            foreignKeyName: "followups_created_by_fkey";
            columns: ["created_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "followups_lead_id_fkey";
            columns: ["lead_id"];
            isOneToOne: false;
            referencedRelation: "lead_rows";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "followups_lead_id_fkey";
            columns: ["lead_id"];
            isOneToOne: false;
            referencedRelation: "leads";
            referencedColumns: ["id"];
          },
        ];
      };
      lead_notes: {
        Row: {
          body: string;
          created_at: string;
          created_by: string | null;
          id: string;
          lead_id: string;
        };
        ComputedFields: never;
        Insert: {
          body: string;
          created_at?: string;
          created_by?: string | null;
          id?: string;
          lead_id: string;
        };
        Update: {
          body?: string;
          created_at?: string;
          created_by?: string | null;
          id?: string;
          lead_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "lead_notes_created_by_fkey";
            columns: ["created_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "lead_notes_lead_id_fkey";
            columns: ["lead_id"];
            isOneToOne: false;
            referencedRelation: "lead_rows";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "lead_notes_lead_id_fkey";
            columns: ["lead_id"];
            isOneToOne: false;
            referencedRelation: "leads";
            referencedColumns: ["id"];
          },
        ];
      };
      leads: {
        Row: {
          assigned_to: string | null;
          business_id: string;
          call_stage_id: string | null;
          cold_attempts: number;
          contact_id: string;
          contact_role: string | null;
          created_at: string;
          created_by: string | null;
          deleted_at: string | null;
          id: string;
          last_touch_at: string | null;
          next_followup_channel: Database["public"]["Enums"]["channel"] | null;
          next_followup_date: string | null;
          status_id: string | null;
          updated_at: string;
          whatsapp_status_id: string | null;
        };
        ComputedFields: never;
        Insert: {
          assigned_to?: string | null;
          business_id: string;
          call_stage_id?: string | null;
          cold_attempts?: number;
          contact_id: string;
          contact_role?: string | null;
          created_at?: string;
          created_by?: string | null;
          deleted_at?: string | null;
          id?: string;
          last_touch_at?: string | null;
          next_followup_channel?: Database["public"]["Enums"]["channel"] | null;
          next_followup_date?: string | null;
          status_id?: string | null;
          updated_at?: string;
          whatsapp_status_id?: string | null;
        };
        Update: {
          assigned_to?: string | null;
          business_id?: string;
          call_stage_id?: string | null;
          cold_attempts?: number;
          contact_id?: string;
          contact_role?: string | null;
          created_at?: string;
          created_by?: string | null;
          deleted_at?: string | null;
          id?: string;
          last_touch_at?: string | null;
          next_followup_channel?: Database["public"]["Enums"]["channel"] | null;
          next_followup_date?: string | null;
          status_id?: string | null;
          updated_at?: string;
          whatsapp_status_id?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "leads_assigned_to_fkey";
            columns: ["assigned_to"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "leads_business_id_fkey";
            columns: ["business_id"];
            isOneToOne: false;
            referencedRelation: "businesses";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "leads_call_stage_id_fkey";
            columns: ["call_stage_id"];
            isOneToOne: false;
            referencedRelation: "options";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "leads_contact_id_fkey";
            columns: ["contact_id"];
            isOneToOne: false;
            referencedRelation: "contacts";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "leads_created_by_fkey";
            columns: ["created_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "leads_status_id_fkey";
            columns: ["status_id"];
            isOneToOne: false;
            referencedRelation: "options";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "leads_whatsapp_status_id_fkey";
            columns: ["whatsapp_status_id"];
            isOneToOne: false;
            referencedRelation: "options";
            referencedColumns: ["id"];
          },
        ];
      };
      notifications: {
        Row: {
          created_at: string;
          id: string;
          kind: string;
          message: string;
          pushed_at: string | null;
          read_at: string | null;
          ref_id: string | null;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          id?: string;
          kind: string;
          message: string;
          pushed_at?: string | null;
          read_at?: string | null;
          ref_id?: string | null;
          user_id: string;
        };
        Update: {
          created_at?: string;
          id?: string;
          kind?: string;
          message?: string;
          pushed_at?: string | null;
          read_at?: string | null;
          ref_id?: string | null;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "notifications_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      options: {
        Row: {
          behavior: string | null;
          category: string;
          color: string | null;
          id: string;
          is_active: boolean;
          key: string | null;
          label: string;
          sort_order: number;
        };
        ComputedFields: never;
        Insert: {
          behavior?: string | null;
          category: string;
          color?: string | null;
          id?: string;
          is_active?: boolean;
          key?: string | null;
          label: string;
          sort_order?: number;
        };
        Update: {
          behavior?: string | null;
          category?: string;
          color?: string | null;
          id?: string;
          is_active?: boolean;
          key?: string | null;
          label?: string;
          sort_order?: number;
        };
        Relationships: [];
      };
      profiles: {
        Row: {
          created_at: string;
          full_name: string;
          id: string;
          is_active: boolean;
          role: Database["public"]["Enums"]["app_role"];
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          full_name: string;
          id: string;
          is_active?: boolean;
          role?: Database["public"]["Enums"]["app_role"];
        };
        Update: {
          created_at?: string;
          full_name?: string;
          id?: string;
          is_active?: boolean;
          role?: Database["public"]["Enums"]["app_role"];
        };
        Relationships: [];
      };
      push_subscriptions: {
        Row: {
          created_at: string;
          id: string;
          subscription: NonNullable<Json>;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          id?: string;
          subscription: NonNullable<Json>;
          user_id: string;
        };
        Update: {
          created_at?: string;
          id?: string;
          subscription?: NonNullable<Json>;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "push_subscriptions_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      tasks: {
        Row: {
          assigned_by: string;
          assigned_to: string;
          completed_at: string | null;
          created_at: string;
          description: string | null;
          due_date: string | null;
          id: string;
          lead_id: string | null;
          priority: number;
          state: Database["public"]["Enums"]["task_state"];
          title: string;
        };
        ComputedFields: never;
        Insert: {
          assigned_by: string;
          assigned_to: string;
          completed_at?: string | null;
          created_at?: string;
          description?: string | null;
          due_date?: string | null;
          id?: string;
          lead_id?: string | null;
          priority?: number;
          state?: Database["public"]["Enums"]["task_state"];
          title: string;
        };
        Update: {
          assigned_by?: string;
          assigned_to?: string;
          completed_at?: string | null;
          created_at?: string;
          description?: string | null;
          due_date?: string | null;
          id?: string;
          lead_id?: string | null;
          priority?: number;
          state?: Database["public"]["Enums"]["task_state"];
          title?: string;
        };
        Relationships: [
          {
            foreignKeyName: "tasks_assigned_by_fkey";
            columns: ["assigned_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "tasks_assigned_to_fkey";
            columns: ["assigned_to"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "tasks_lead_id_fkey";
            columns: ["lead_id"];
            isOneToOne: false;
            referencedRelation: "lead_rows";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "tasks_lead_id_fkey";
            columns: ["lead_id"];
            isOneToOne: false;
            referencedRelation: "leads";
            referencedColumns: ["id"];
          },
        ];
      };
      touchpoints: {
        Row: {
          channel: Database["public"]["Enums"]["channel"];
          created_by: string | null;
          happened_at: string;
          id: string;
          lead_id: string;
          note: string | null;
          outcome: string;
        };
        ComputedFields: never;
        Insert: {
          channel: Database["public"]["Enums"]["channel"];
          created_by?: string | null;
          happened_at?: string;
          id?: string;
          lead_id: string;
          note?: string | null;
          outcome: string;
        };
        Update: {
          channel?: Database["public"]["Enums"]["channel"];
          created_by?: string | null;
          happened_at?: string;
          id?: string;
          lead_id?: string;
          note?: string | null;
          outcome?: string;
        };
        Relationships: [
          {
            foreignKeyName: "touchpoints_created_by_fkey";
            columns: ["created_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "touchpoints_lead_id_fkey";
            columns: ["lead_id"];
            isOneToOne: false;
            referencedRelation: "lead_rows";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "touchpoints_lead_id_fkey";
            columns: ["lead_id"];
            isOneToOne: false;
            referencedRelation: "leads";
            referencedColumns: ["id"];
          },
        ];
      };
    };
    Views: {
      lead_rows: {
        Row: {
          assigned_to: string | null;
          business_id: string | null;
          business_name: string | null;
          call_stage_id: string | null;
          city: string | null;
          cold_attempts: number | null;
          contact_id: string | null;
          contact_name: string | null;
          contact_role: string | null;
          email: string | null;
          id: string | null;
          industry_id: string | null;
          industry_other: string | null;
          is_closed: boolean | null;
          last_touch_at: string | null;
          latest_note: string | null;
          next_followup_channel: Database["public"]["Enums"]["channel"] | null;
          next_followup_date: string | null;
          phone_e164: string | null;
          status_id: string | null;
          updated_at: string | null;
          whatsapp_status_id: string | null;
        };
        ComputedFields: never;
        Relationships: [
          {
            foreignKeyName: "businesses_industry_id_fkey";
            columns: ["industry_id"];
            isOneToOne: false;
            referencedRelation: "options";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "leads_assigned_to_fkey";
            columns: ["assigned_to"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "leads_business_id_fkey";
            columns: ["business_id"];
            isOneToOne: false;
            referencedRelation: "businesses";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "leads_call_stage_id_fkey";
            columns: ["call_stage_id"];
            isOneToOne: false;
            referencedRelation: "options";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "leads_contact_id_fkey";
            columns: ["contact_id"];
            isOneToOne: false;
            referencedRelation: "contacts";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "leads_status_id_fkey";
            columns: ["status_id"];
            isOneToOne: false;
            referencedRelation: "options";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "leads_whatsapp_status_id_fkey";
            columns: ["whatsapp_status_id"];
            isOneToOne: false;
            referencedRelation: "options";
            referencedColumns: ["id"];
          },
        ];
      };
    };
    Functions: {
      find_duplicates: {
        Args: { p_business?: string; p_email?: string; p_phone?: string };
        Returns: {
          business_name: string;
          contact_name: string;
          lead_id: string;
          reason: string;
          score: number;
        }[];
      };
      generate_daily_notifications: {
        Args: Record<PropertyKey, never>;
        Returns: undefined;
      };
      is_active_user: { Args: Record<PropertyKey, never>; Returns: boolean };
      is_admin: { Args: Record<PropertyKey, never>; Returns: boolean };
      lead_status_history: {
        Args: { p_lead: string };
        Returns: {
          actor: string;
          at: string;
          id: number;
          new_status_id: string;
          old_status_id: string;
        }[];
      };
      lead_tab_counts: {
        Args: Record<PropertyKey, never>;
        Returns: {
          all_count: number;
          closed_count: number;
          overdue_count: number;
          today_count: number;
          upcoming_count: number;
        }[];
      };
      log_touchpoint: {
        Args: {
          p_channel: Database["public"]["Enums"]["channel"];
          p_lead: string;
          p_next_channel?: Database["public"]["Enums"]["channel"];
          p_next_date?: string;
          p_note?: string;
          p_outcome: string;
          p_status_id?: string;
        };
        Returns: Json;
      };
      set_next_followup: {
        Args: {
          p_channel?: Database["public"]["Enums"]["channel"];
          p_date: string;
          p_lead: string;
        };
        Returns: undefined;
      };
      show_limit: { Args: Record<PropertyKey, never>; Returns: number };
      show_trgm: { Args: { "": string }; Returns: string[] };
      team_overview: {
        Args: { p_from: string; p_to: string };
        Returns: {
          calls_count: number;
          emails_count: number;
          followups_done: number;
          full_name: string;
          leads_by_status: Json;
          meetings_count: number;
          overdue_count: number;
          role: Database["public"]["Enums"]["app_role"];
          touchpoints_total: number;
          user_id: string;
          whatsapp_count: number;
        }[];
      };
      today_ist: { Args: Record<PropertyKey, never>; Returns: string };
    };
    Enums: {
      app_role: "admin" | "user";
      channel: "call" | "email" | "whatsapp" | "meeting";
      fu_state: "pending" | "done" | "skipped";
      task_state: "todo" | "in_progress" | "done";
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
};

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">;

type DefaultSchema = DatabaseWithoutInternals[Extract<
  keyof Database,
  "public"
>];

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R;
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R;
      }
      ? R
      : never
    : never;

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema["Tables"] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I;
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I;
      }
      ? I
      : never
    : never;

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema["Tables"] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U;
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U;
      }
      ? U
      : never
    : never;

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    keyof DefaultSchema["Enums"] | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never;

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never;

export const Constants = {
  public: {
    Enums: {
      app_role: ["admin", "user"],
      channel: ["call", "email", "whatsapp", "meeting"],
      fu_state: ["pending", "done", "skipped"],
      task_state: ["todo", "in_progress", "done"],
    },
  },
} as const;
