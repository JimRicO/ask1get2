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
    PostgrestVersion: "13.0.5"
  }
  public: {
    Tables: {
      cocktail_catalog: {
        Row: {
          card_png: string
          drink_png: string
          id: number
          recipe: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          card_png: string
          drink_png: string
          id: number
          recipe: NonNullable<Json>
        }
        Update: {
          card_png?: string
          drink_png?: string
          id?: number
          recipe?: NonNullable<Json>
        }
        Relationships: []
      }
      cocktail_entries: {
        Row: {
          id: string
          kind: string
          payload: NonNullable<Json>
          photo_path: string | null
          revision: number
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          kind: string
          payload?: NonNullable<Json>
          photo_path?: string | null
          revision?: number
          updated_at?: string
          user_id?: string
        }
        Update: {
          id?: string
          kind?: string
          payload?: NonNullable<Json>
          photo_path?: string | null
          revision?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      profiles: {
        Row: {
          avatar_url: string | null
          created_at: string | null
          full_name: string | null
          id: string
          market_country: string | null
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          avatar_url?: string | null
          created_at?: string | null
          full_name?: string | null
          id: string
          market_country?: string | null
          updated_at?: string | null
        }
        Update: {
          avatar_url?: string | null
          created_at?: string | null
          full_name?: string | null
          id?: string
          market_country?: string | null
          updated_at?: string | null
        }
        Relationships: []
      }
      restaurant_sessions: {
        Row: {
          created_at: string
          dishes_text: string | null
          id: string
          loved_wines: NonNullable<Json>
          menu_dishes: NonNullable<Json>
          menu_images: string[]
          ordered_dishes: NonNullable<Json>
          recommendations: Json | null
          restaurant_name: string | null
          updated_at: string
          user_id: string
          wine_list_entries: NonNullable<Json>
          wine_list_images: string[]
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          dishes_text?: string | null
          id?: string
          loved_wines?: NonNullable<Json>
          menu_dishes?: NonNullable<Json>
          menu_images?: string[]
          ordered_dishes?: NonNullable<Json>
          recommendations?: Json | null
          restaurant_name?: string | null
          updated_at?: string
          user_id?: string
          wine_list_entries?: NonNullable<Json>
          wine_list_images?: string[]
        }
        Update: {
          created_at?: string
          dishes_text?: string | null
          id?: string
          loved_wines?: NonNullable<Json>
          menu_dishes?: NonNullable<Json>
          menu_images?: string[]
          ordered_dishes?: NonNullable<Json>
          recommendations?: Json | null
          restaurant_name?: string | null
          updated_at?: string
          user_id?: string
          wine_list_entries?: NonNullable<Json>
          wine_list_images?: string[]
        }
        Relationships: []
      }
      sommelier_conversations: {
        Row: {
          created_at: string
          id: string
          turns: NonNullable<Json>
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          turns?: NonNullable<Json>
          updated_at?: string
          user_id?: string
        }
        Update: {
          created_at?: string
          id?: string
          turns?: NonNullable<Json>
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      tasting_notes: {
        Row: {
          audio_path: string | null
          created_at: string | null
          food_pairing: string | null
          id: string
          notes: string | null
          occasion: string | null
          rating: number | null
          tasting_date: string | null
          transcript: string | null
          user_id: string
          wine_id: string
        }
        ComputedFields: never
        Insert: {
          audio_path?: string | null
          created_at?: string | null
          food_pairing?: string | null
          id?: string
          notes?: string | null
          occasion?: string | null
          rating?: number | null
          tasting_date?: string | null
          transcript?: string | null
          user_id: string
          wine_id: string
        }
        Update: {
          audio_path?: string | null
          created_at?: string | null
          food_pairing?: string | null
          id?: string
          notes?: string | null
          occasion?: string | null
          rating?: number | null
          tasting_date?: string | null
          transcript?: string | null
          user_id?: string
          wine_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "tasting_notes_wine_id_fkey"
            columns: ["wine_id"]
            isOneToOne: false
            referencedRelation: "wines"
            referencedColumns: ["id"]
          },
        ]
      }
      wines: {
        Row: {
          ai_food_pairings: string[] | null
          ai_tasting_notes: string | null
          alcohol_content: number | null
          appellation: string | null
          archived_at: string | null
          country: string | null
          created_at: string | null
          critic_scores: Json | null
          current_stock: number | null
          description: string | null
          description_sources: string[] | null
          domain_description: string | null
          domain_sources: string[] | null
          grape_varietals: Json | null
          id: string
          images: Json | null
          notes: string | null
          optimal_drinking_window: string | null
          price_currency: string | null
          price_per_bottle: number | null
          producer: string | null
          region: string | null
          storage_location: string | null
          storage_locations: Json | null
          updated_at: string | null
          user_id: string
          vintage_year: number | null
          wine_name: string
          wine_type: Database["public"]["Enums"]["wine_type"] | null
        }
        ComputedFields: never
        Insert: {
          ai_food_pairings?: string[] | null
          ai_tasting_notes?: string | null
          alcohol_content?: number | null
          appellation?: string | null
          archived_at?: string | null
          country?: string | null
          created_at?: string | null
          critic_scores?: Json | null
          current_stock?: number | null
          description?: string | null
          description_sources?: string[] | null
          domain_description?: string | null
          domain_sources?: string[] | null
          grape_varietals?: Json | null
          id?: string
          images?: Json | null
          notes?: string | null
          optimal_drinking_window?: string | null
          price_currency?: string | null
          price_per_bottle?: number | null
          producer?: string | null
          region?: string | null
          storage_location?: string | null
          storage_locations?: Json | null
          updated_at?: string | null
          user_id: string
          vintage_year?: number | null
          wine_name: string
          wine_type?: Database["public"]["Enums"]["wine_type"] | null
        }
        Update: {
          ai_food_pairings?: string[] | null
          ai_tasting_notes?: string | null
          alcohol_content?: number | null
          appellation?: string | null
          archived_at?: string | null
          country?: string | null
          created_at?: string | null
          critic_scores?: Json | null
          current_stock?: number | null
          description?: string | null
          description_sources?: string[] | null
          domain_description?: string | null
          domain_sources?: string[] | null
          grape_varietals?: Json | null
          id?: string
          images?: Json | null
          notes?: string | null
          optimal_drinking_window?: string | null
          price_currency?: string | null
          price_per_bottle?: number | null
          producer?: string | null
          region?: string | null
          storage_location?: string | null
          storage_locations?: Json | null
          updated_at?: string | null
          user_id?: string
          vintage_year?: number | null
          wine_name?: string
          wine_type?: Database["public"]["Enums"]["wine_type"] | null
        }
        Relationships: []
      }
      wishlist: {
        Row: {
          country: string | null
          created_at: string
          description: string | null
          description_sources: string[] | null
          domain_description: string | null
          domain_sources: string[] | null
          grape_varietals: string | null
          id: string
          images: Json | null
          notes: string | null
          producer: string | null
          region: string | null
          user_id: string
          vintage_year: number | null
          wine_name: string
          wine_type: string | null
        }
        ComputedFields: never
        Insert: {
          country?: string | null
          created_at?: string
          description?: string | null
          description_sources?: string[] | null
          domain_description?: string | null
          domain_sources?: string[] | null
          grape_varietals?: string | null
          id?: string
          images?: Json | null
          notes?: string | null
          producer?: string | null
          region?: string | null
          user_id: string
          vintage_year?: number | null
          wine_name: string
          wine_type?: string | null
        }
        Update: {
          country?: string | null
          created_at?: string
          description?: string | null
          description_sources?: string[] | null
          domain_description?: string | null
          domain_sources?: string[] | null
          grape_varietals?: string | null
          id?: string
          images?: Json | null
          notes?: string | null
          producer?: string | null
          region?: string | null
          user_id?: string
          vintage_year?: number | null
          wine_name?: string
          wine_type?: string | null
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      [_ in never]: never
    }
    Enums: {
      wine_type:
        | "red"
        | "white"
        | "rose"
        | "sparkling"
        | "dessert"
        | "fortified"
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
      wine_type: ["red", "white", "rose", "sparkling", "dessert", "fortified"],
    },
  },
} as const
