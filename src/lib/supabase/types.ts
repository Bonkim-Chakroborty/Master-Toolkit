import type { UserRole } from '../../types/auth';
import type { ToolCategory } from '../../types/tools';

export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export interface Database {
  public: {
    Tables: {
      profiles: {
        Row: {
          id: string;
          email: string;
          full_name: string | null;
          preferred_locale: 'en' | 'bn';
          avatar_url: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id: string;
          email: string;
          full_name?: string | null;
          preferred_locale?: 'en' | 'bn';
          avatar_url?: string | null;
        };
        Update: {
          full_name?: string | null;
          preferred_locale?: 'en' | 'bn';
          avatar_url?: string | null;
        };
        Relationships: [];
      };
      workspaces: {
        Row: {
          id: string;
          name: string;
          slug: string;
          default_locale: 'en' | 'bn';
          created_by: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          name: string;
          slug: string;
          default_locale?: 'en' | 'bn';
          created_by?: string | null;
        };
        Update: {
          name?: string;
          default_locale?: 'en' | 'bn';
        };
        Relationships: [];
      };
      workspace_members: {
        Row: {
          workspace_id: string;
          user_id: string;
          role: UserRole;
          invited_by: string | null;
          joined_at: string;
        };
        Insert: {
          workspace_id: string;
          user_id: string;
          role?: UserRole;
          invited_by?: string | null;
        };
        Update: {
          role?: UserRole;
        };
        Relationships: [];
      };
      tools: {
        Row: {
          id: string;
          slug: string;
          category: ToolCategory;
          phase: 1 | 2 | 3;
          status: 'foundation_ready' | 'planned' | 'active' | 'deprecated';
          minimum_role: UserRole;
          name_en: string;
          name_bn: string;
          description_en: string;
          description_bn: string;
          is_enabled: boolean;
          sort_order: number;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          slug: string;
          category: ToolCategory;
          phase: 1 | 2 | 3;
          status?: 'foundation_ready' | 'planned' | 'active' | 'deprecated';
          minimum_role?: UserRole;
          name_en: string;
          name_bn: string;
          description_en: string;
          description_bn: string;
          is_enabled?: boolean;
          sort_order?: number;
        };
        Update: {
          status?: 'foundation_ready' | 'planned' | 'active' | 'deprecated';
          minimum_role?: UserRole;
          is_enabled?: boolean;
          sort_order?: number;
        };
        Relationships: [];
      };
      user_tool_favorites: {
        Row: {
          user_id: string;
          tool_slug: string;
          created_at: string;
        };
        Insert: {
          user_id: string;
          tool_slug: string;
        };
        Update: never;
        Relationships: [];
      };
      audit_events: {
        Row: {
          id: string;
          workspace_id: string | null;
          actor_id: string | null;
          action: string;
          target_type: string;
          target_id: string | null;
          metadata: Json;
          created_at: string;
        };
        Insert: {
          workspace_id?: string | null;
          actor_id?: string | null;
          action: string;
          target_type: string;
          target_id?: string | null;
          metadata?: Json;
        };
        Update: never;
        Relationships: [];
      };
      workspace_artifacts: {
        Row: {
          id: string;
          workspace_id: string;
          created_by: string;
          tool_slug: string;
          artifact_type: 'ai_copy' | 'seo_audit' | 'woo_catalog' | 'client_report';
          title: string;
          locale: 'en' | 'bn';
          payload: Json;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          workspace_id: string;
          created_by: string;
          tool_slug: string;
          artifact_type: 'ai_copy' | 'seo_audit' | 'woo_catalog' | 'client_report';
          title: string;
          locale?: 'en' | 'bn';
          payload: Json;
        };
        Update: {
          title?: string;
          locale?: 'en' | 'bn';
          payload?: Json;
        };
        Relationships: [];
      };
    };
    Views: Record<string, never>;
    Functions: {
      has_workspace_role: {
        Args: {
          target_workspace: string;
          allowed_roles: UserRole[];
        };
        Returns: boolean;
      };
    };
    Enums: {
      workspace_role: UserRole;
      tool_category: ToolCategory;
    };
  };
}
