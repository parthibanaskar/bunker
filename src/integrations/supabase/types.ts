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
      bunker_members: {
        Row: {
          bunker_id: string
          joined_at: string
          last_read_at: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          bunker_id: string
          joined_at?: string
          last_read_at?: string | null
          user_id: string
        }
        Update: {
          bunker_id?: string
          joined_at?: string
          last_read_at?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "bunker_members_bunker_id_fkey"
            columns: ["bunker_id"]
            isOneToOne: false
            referencedRelation: "bunkers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "bunker_members_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      bunkers: {
        Row: {
          created_at: string
          created_by: string
          decor: NonNullable<Json>
          id: string
          invite_code: string
          name: string
          pinned_note: string | null
          wall: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by: string
          decor?: NonNullable<Json>
          id?: string
          invite_code: string
          name?: string
          pinned_note?: string | null
          wall?: string
        }
        Update: {
          created_at?: string
          created_by?: string
          decor?: NonNullable<Json>
          id?: string
          invite_code?: string
          name?: string
          pinned_note?: string | null
          wall?: string
        }
        Relationships: []
      }
      daily_answers: {
        Row: {
          body: string
          bunker_id: string
          created_at: string
          day: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          body: string
          bunker_id: string
          created_at?: string
          day: string
          user_id?: string
        }
        Update: {
          body?: string
          bunker_id?: string
          created_at?: string
          day?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "daily_answers_bunker_id_fkey"
            columns: ["bunker_id"]
            isOneToOne: false
            referencedRelation: "bunkers"
            referencedColumns: ["id"]
          },
        ]
      }
      games: {
        Row: {
          bunker_id: string
          created_at: string
          created_by: string
          id: string
          kind: string
          state: NonNullable<Json>
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          bunker_id: string
          created_at?: string
          created_by?: string
          id?: string
          kind: string
          state?: NonNullable<Json>
          status?: string
          updated_at?: string
        }
        Update: {
          bunker_id?: string
          created_at?: string
          created_by?: string
          id?: string
          kind?: string
          state?: NonNullable<Json>
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "games_bunker_id_fkey"
            columns: ["bunker_id"]
            isOneToOne: false
            referencedRelation: "bunkers"
            referencedColumns: ["id"]
          },
        ]
      }
      journal_entries: {
        Row: {
          author_id: string
          body: string
          bunker_id: string
          created_at: string
          id: string
          mood: string
        }
        ComputedFields: never
        Insert: {
          author_id?: string
          body: string
          bunker_id: string
          created_at?: string
          id?: string
          mood?: string
        }
        Update: {
          author_id?: string
          body?: string
          bunker_id?: string
          created_at?: string
          id?: string
          mood?: string
        }
        Relationships: [
          {
            foreignKeyName: "journal_entries_bunker_id_fkey"
            columns: ["bunker_id"]
            isOneToOne: false
            referencedRelation: "bunkers"
            referencedColumns: ["id"]
          },
        ]
      }
      messages: {
        Row: {
          body: string
          bunker_id: string
          created_at: string
          hearted_by: string[]
          id: string
          kind: string
          photo_path: string | null
          sender_id: string
        }
        ComputedFields: never
        Insert: {
          body: string
          bunker_id: string
          created_at?: string
          hearted_by?: string[]
          id?: string
          kind?: string
          photo_path?: string | null
          sender_id?: string
        }
        Update: {
          body?: string
          bunker_id?: string
          created_at?: string
          hearted_by?: string[]
          id?: string
          kind?: string
          photo_path?: string | null
          sender_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "messages_bunker_id_fkey"
            columns: ["bunker_id"]
            isOneToOne: false
            referencedRelation: "bunkers"
            referencedColumns: ["id"]
          },
        ]
      }
      music_states: {
        Row: {
          ambient: NonNullable<Json>
          bunker_id: string
          is_playing: boolean
          position_ms: number
          track_id: string
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          ambient?: NonNullable<Json>
          bunker_id: string
          is_playing?: boolean
          position_ms?: number
          track_id?: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          ambient?: NonNullable<Json>
          bunker_id?: string
          is_playing?: boolean
          position_ms?: number
          track_id?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "music_states_bunker_id_fkey"
            columns: ["bunker_id"]
            isOneToOne: true
            referencedRelation: "bunkers"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          avatar: string
          color: string
          created_at: string
          display_name: string
          id: string
          last_seen_at: string
        }
        ComputedFields: never
        Insert: {
          avatar?: string
          color?: string
          created_at?: string
          display_name?: string
          id: string
          last_seen_at?: string
        }
        Update: {
          avatar?: string
          color?: string
          created_at?: string
          display_name?: string
          id?: string
          last_seen_at?: string
        }
        Relationships: []
      }
      time_capsules: {
        Row: {
          author_id: string
          body: string
          bunker_id: string
          created_at: string
          id: string
          opens_at: string
        }
        ComputedFields: never
        Insert: {
          author_id?: string
          body: string
          bunker_id: string
          created_at?: string
          id?: string
          opens_at: string
        }
        Update: {
          author_id?: string
          body?: string
          bunker_id?: string
          created_at?: string
          id?: string
          opens_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "time_capsules_bunker_id_fkey"
            columns: ["bunker_id"]
            isOneToOne: false
            referencedRelation: "bunkers"
            referencedColumns: ["id"]
          },
        ]
      }
      wishes: {
        Row: {
          author_id: string
          bunker_id: string
          created_at: string
          done_at: string | null
          id: string
          title: string
        }
        ComputedFields: never
        Insert: {
          author_id?: string
          bunker_id: string
          created_at?: string
          done_at?: string | null
          id?: string
          title: string
        }
        Update: {
          author_id?: string
          bunker_id?: string
          created_at?: string
          done_at?: string | null
          id?: string
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "wishes_bunker_id_fkey"
            columns: ["bunker_id"]
            isOneToOne: false
            referencedRelation: "bunkers"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      bunker_mate_ids: { Args: Record<PropertyKey, never>; Returns: string[] }
      bunker_wrapped: { Args: { p_tz_minutes?: number }; Returns: Json }
      capsule_list: {
        Args: Record<PropertyKey, never>
        Returns: {
          author_id: string
          body: string
          created_at: string
          id: string
          opens_at: string
        }[]
      }
      create_bunker: { Args: { p_name: string }; Returns: string }
      join_bunker: { Args: { p_code: string }; Returns: string }
      mark_read: { Args: Record<PropertyKey, never>; Returns: undefined }
      my_answer_days: { Args: Record<PropertyKey, never>; Returns: string[] }
      ring_typing: { Args: Record<PropertyKey, never>; Returns: undefined }
      toggle_heart: { Args: { p_message: string }; Returns: boolean }
      user_bunker_ids: { Args: Record<PropertyKey, never>; Returns: string[] }
    }
    Enums: {
      [_ in never]: never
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
    Enums: {},
  },
} as const
