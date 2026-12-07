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
    PostgrestVersion: "17.1"
  }
  public: {
    Tables: {
      exchange_blocks: {
        Row: {
          blocked_id: string
          blocker_id: string
          created_at: string
        }
        ComputedFields: never
        Insert: {
          blocked_id: string
          blocker_id: string
          created_at?: string
        }
        Update: {
          blocked_id?: string
          blocker_id?: string
          created_at?: string
        }
        Relationships: []
      }
      exchange_matches: {
        Row: {
          created_at: string
          id: string
          last_interaction_at: string
          session_started_at: string | null
          status: string
          user_1_id: string
          user_2_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          last_interaction_at?: string
          session_started_at?: string | null
          status?: string
          user_1_id: string
          user_2_id: string
        }
        Update: {
          created_at?: string
          id?: string
          last_interaction_at?: string
          session_started_at?: string | null
          status?: string
          user_1_id?: string
          user_2_id?: string
        }
        Relationships: []
      }
      exchange_messages: {
        Row: {
          audio_url: string | null
          content: string
          correction: Json | null
          created_at: string
          id: string
          match_id: string
          sender_id: string
        }
        ComputedFields: never
        Insert: {
          audio_url?: string | null
          content?: string
          correction?: Json | null
          created_at?: string
          id?: string
          match_id: string
          sender_id: string
        }
        Update: {
          audio_url?: string | null
          content?: string
          correction?: Json | null
          created_at?: string
          id?: string
          match_id?: string
          sender_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "exchange_messages_match_id_fkey"
            columns: ["match_id"]
            isOneToOne: false
            referencedRelation: "exchange_matches"
            referencedColumns: ["id"]
          },
        ]
      }
      exchange_profiles: {
        Row: {
          avatar_url: string | null
          bio: string
          created_at: string
          display_name: string
          id: string
          interests: string[]
          is_minor: boolean
          is_online: boolean
          last_active_at: string
          level: string
          native_language: string
          target_language: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          avatar_url?: string | null
          bio?: string
          created_at?: string
          display_name: string
          id?: string
          interests?: string[]
          is_minor?: boolean
          is_online?: boolean
          last_active_at?: string
          level?: string
          native_language: string
          target_language: string
          user_id: string
        }
        Update: {
          avatar_url?: string | null
          bio?: string
          created_at?: string
          display_name?: string
          id?: string
          interests?: string[]
          is_minor?: boolean
          is_online?: boolean
          last_active_at?: string
          level?: string
          native_language?: string
          target_language?: string
          user_id?: string
        }
        Relationships: []
      }
      exchange_reports: {
        Row: {
          created_at: string
          details: string
          id: string
          match_id: string | null
          reason: string
          reported_id: string
          reporter_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          details?: string
          id?: string
          match_id?: string | null
          reason: string
          reported_id: string
          reporter_id: string
        }
        Update: {
          created_at?: string
          details?: string
          id?: string
          match_id?: string | null
          reason?: string
          reported_id?: string
          reporter_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "exchange_reports_match_id_fkey"
            columns: ["match_id"]
            isOneToOne: false
            referencedRelation: "exchange_matches"
            referencedColumns: ["id"]
          },
        ]
      }
      exchange_reviews: {
        Row: {
          badges: string[]
          comment: string
          created_at: string
          id: string
          match_id: string
          rating: number | null
          reviewee_id: string
          reviewer_id: string
        }
        ComputedFields: never
        Insert: {
          badges?: string[]
          comment?: string
          created_at?: string
          id?: string
          match_id: string
          rating?: number | null
          reviewee_id: string
          reviewer_id: string
        }
        Update: {
          badges?: string[]
          comment?: string
          created_at?: string
          id?: string
          match_id?: string
          rating?: number | null
          reviewee_id?: string
          reviewer_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "exchange_reviews_match_id_fkey"
            columns: ["match_id"]
            isOneToOne: false
            referencedRelation: "exchange_matches"
            referencedColumns: ["id"]
          },
        ]
      }
      reading_circle_members: {
        Row: {
          circle_id: string
          joined_at: string
          name: string
          progress: number
          user_id: string
        }
        ComputedFields: never
        Insert: {
          circle_id: string
          joined_at?: string
          name: string
          progress?: number
          user_id: string
        }
        Update: {
          circle_id?: string
          joined_at?: string
          name?: string
          progress?: number
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "reading_circle_members_circle_id_fkey"
            columns: ["circle_id"]
            isOneToOne: false
            referencedRelation: "reading_circles"
            referencedColumns: ["id"]
          },
        ]
      }
      reading_circle_notes: {
        Row: {
          body: string
          circle_id: string
          created_at: string
          id: string
          quote: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          body: string
          circle_id: string
          created_at?: string
          id?: string
          quote?: string
          user_id: string
        }
        Update: {
          body?: string
          circle_id?: string
          created_at?: string
          id?: string
          quote?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "reading_circle_notes_circle_id_fkey"
            columns: ["circle_id"]
            isOneToOne: false
            referencedRelation: "reading_circles"
            referencedColumns: ["id"]
          },
        ]
      }
      reading_circles: {
        Row: {
          created_at: string
          id: string
          invite_code: string
          owner_id: string
          text: string
          title: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          invite_code?: string
          owner_id: string
          text: string
          title: string
        }
        Update: {
          created_at?: string
          id?: string
          invite_code?: string
          owner_id?: string
          text?: string
          title?: string
        }
        Relationships: []
      }
      life_sources: {
        Row: {
          id: string
          owner_id: string
          profile_id: string
          title: string
          source_type: string
          source_lang: string
          lang_confidence: number
          target_lang: string
          raw_text: string
          corrected_text: string
          uncertain_spans: Json
          extraction_version: number
          extraction_status: string
          storage_path: string | null
          retention_policy: string
          created_at: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          owner_id: string
          profile_id?: string
          title: string
          source_type: string
          source_lang: string
          lang_confidence?: number
          target_lang: string
          raw_text: string
          corrected_text: string
          uncertain_spans?: Json
          extraction_version?: number
          extraction_status?: string
          storage_path?: string | null
          retention_policy?: string
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          owner_id?: string
          profile_id?: string
          title?: string
          source_type?: string
          source_lang?: string
          lang_confidence?: number
          target_lang?: string
          raw_text?: string
          corrected_text?: string
          uncertain_spans?: Json
          extraction_version?: number
          extraction_status?: string
          storage_path?: string | null
          retention_policy?: string
          created_at?: string
          updated_at?: string
        }
        Relationships: []
      }
      life_lessons: {
        Row: {
          id: string
          source_id: string
          owner_id: string
          target_lang: string
          level: string
          length_pref: string
          emphasis: string
          idempotency_key: string
          context_summary: string
          lesson_payload: Json
          adapted_text: string | null
          status: string
          created_at: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          source_id: string
          owner_id: string
          target_lang: string
          level: string
          length_pref?: string
          emphasis?: string
          idempotency_key: string
          context_summary?: string
          lesson_payload: Json
          adapted_text?: string | null
          status?: string
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          source_id?: string
          owner_id?: string
          target_lang?: string
          level?: string
          length_pref?: string
          emphasis?: string
          idempotency_key?: string
          context_summary?: string
          lesson_payload?: Json
          adapted_text?: string | null
          status?: string
          created_at?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "life_lessons_source_id_fkey"
            columns: ["source_id"]
            isOneToOne: false
            referencedRelation: "life_sources"
            referencedColumns: ["id"]
          },
        ]
      }
      life_lesson_links: {
        Row: {
          id: string
          lesson_id: string
          owner_id: string
          vocab_key: string
          activity_type: string
          created_at: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          lesson_id: string
          owner_id: string
          vocab_key: string
          activity_type?: string
          created_at?: string
        }
        Update: {
          id?: string
          lesson_id?: string
          owner_id?: string
          vocab_key?: string
          activity_type?: string
          created_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "life_lesson_links_lesson_id_fkey"
            columns: ["lesson_id"]
            isOneToOne: false
            referencedRelation: "life_lessons"
            referencedColumns: ["id"]
          },
        ]
      }
      life_lesson_events: {
        Row: {
          id: string
          lesson_id: string
          owner_id: string
          event_type: string
          section_key: string | null
          payload: Json
          created_at: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          lesson_id: string
          owner_id: string
          event_type: string
          section_key?: string | null
          payload?: Json
          created_at?: string
        }
        Update: {
          id?: string
          lesson_id?: string
          owner_id?: string
          event_type?: string
          section_key?: string | null
          payload?: Json
          created_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "life_lesson_events_lesson_id_fkey"
            columns: ["lesson_id"]
            isOneToOne: false
            referencedRelation: "life_lessons"
            referencedColumns: ["id"]
          },
        ]
      }
      learning_events: {
        Row: {
          id: string
          owner_id: string
          profile_id: string
          client_event_id: string
          target_lang: string
          skill: string
          event_kind: string
          source: string
          score: number | null
          passed: boolean | null
          item_id: string | null
          conditions: Json
          summary: string | null
          occurred_at: string
          created_at: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          owner_id: string
          profile_id?: string
          client_event_id: string
          target_lang: string
          skill: string
          event_kind: string
          source: string
          score?: number | null
          passed?: boolean | null
          item_id?: string | null
          conditions?: Json
          summary?: string | null
          occurred_at?: string
          created_at?: string
        }
        Update: {
          id?: string
          owner_id?: string
          profile_id?: string
          client_event_id?: string
          target_lang?: string
          skill?: string
          event_kind?: string
          source?: string
          score?: number | null
          passed?: boolean | null
          item_id?: string | null
          conditions?: Json
          summary?: string | null
          occurred_at?: string
          created_at?: string
        }
        Relationships: []
      }
      learner_intelligence_profiles: {
        Row: {
          id: string
          owner_id: string
          profile_id: string
          self_reported_level: string
          self_reported_updated_at: string | null
          learning_goal: string
          available_minutes: number
          focus_skills: string[]
          dismissed_recs: string[]
          snoozed_recs: Json
          accessibility_prefs: Json
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          owner_id: string
          profile_id?: string
          self_reported_level?: string
          self_reported_updated_at?: string | null
          learning_goal?: string
          available_minutes?: number
          focus_skills?: string[]
          dismissed_recs?: string[]
          snoozed_recs?: Json
          accessibility_prefs?: Json
          updated_at?: string
        }
        Update: {
          id?: string
          owner_id?: string
          profile_id?: string
          self_reported_level?: string
          self_reported_updated_at?: string | null
          learning_goal?: string
          available_minutes?: number
          focus_skills?: string[]
          dismissed_recs?: string[]
          snoozed_recs?: Json
          accessibility_prefs?: Json
          updated_at?: string
        }
        Relationships: []
      }
      tutor_memories: {
        Row: {
          id: string
          owner_id: string
          profile_id: string
          client_memory_id: string
          category: string
          origin: string
          content: string
          reason: string
          target_lang: string
          paused: boolean
          expires_at: string | null
          created_at: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          owner_id: string
          profile_id?: string
          client_memory_id: string
          category: string
          origin: string
          content: string
          reason: string
          target_lang: string
          paused?: boolean
          expires_at?: string | null
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          owner_id?: string
          profile_id?: string
          client_memory_id?: string
          category?: string
          origin?: string
          content?: string
          reason?: string
          target_lang?: string
          paused?: boolean
          expires_at?: string | null
          created_at?: string
          updated_at?: string
        }
        Relationships: []
      }
      tutor_sessions: {
        Row: {
          id: string
          owner_id: string
          profile_id: string
          client_session_id: string
          target_lang: string
          native_lang: string
          level: string
          mode: string
          topic: string
          goal: string
          correction_pref: string
          status: string
          messages: Json
          summary_payload: Json | null
          summary_idempotency_key: string | null
          started_at: string
          ended_at: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          owner_id: string
          profile_id?: string
          client_session_id: string
          target_lang: string
          native_lang: string
          level: string
          mode: string
          topic?: string
          goal?: string
          correction_pref?: string
          status?: string
          messages?: Json
          summary_payload?: Json | null
          summary_idempotency_key?: string | null
          started_at?: string
          ended_at?: string | null
          updated_at?: string
        }
        Update: {
          id?: string
          owner_id?: string
          profile_id?: string
          client_session_id?: string
          target_lang?: string
          native_lang?: string
          level?: string
          mode?: string
          topic?: string
          goal?: string
          correction_pref?: string
          status?: string
          messages?: Json
          summary_payload?: Json | null
          summary_idempotency_key?: string | null
          started_at?: string
          ended_at?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      tutor_feedback: {
        Row: {
          id: string
          owner_id: string
          profile_id: string
          session_id: string
          message_id: string
          reason: string
          details: string
          created_at: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          owner_id: string
          profile_id?: string
          session_id: string
          message_id: string
          reason: string
          details?: string
          created_at?: string
        }
        Update: {
          id?: string
          owner_id?: string
          profile_id?: string
          session_id?: string
          message_id?: string
          reason?: string
          details?: string
          created_at?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      correct_exchange_message: {
        Args: { _corrected: string; _explanation: string; _message: string }
        Returns: undefined
      }
      exchange_blocked: { Args: { _a: string; _b: string }; Returns: boolean }
      exchange_in_match: {
        Args: { _match: string; _uid: string }
        Returns: boolean
      }
      exchange_in_match_text: {
        Args: { _match: string; _uid: string }
        Returns: boolean
      }
      exchange_is_minor: { Args: { _uid: string }; Returns: boolean }
      exchange_quick_match: {
        Args: Record<PropertyKey, never>
        Returns: string
      }
      exchange_ratings: {
        Args: { _ids: string[] }
        Returns: {
          avg_rating: number
          reviews: number
          user_id: string
        }[]
      }
      join_reading_circle: {
        Args: { code: string; display_name: string }
        Returns: string
      }
      my_reading_circles: {
        Args: Record<PropertyKey, never>
        Returns: string[]
      }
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
