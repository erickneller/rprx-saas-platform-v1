import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

// Only config/back-office tables — user data tables are intentionally excluded
const ALLOWED_TABLES = [
  "strategy_catalog_v2",
  "prompt_engine_config",
  "assessment_questions",
  "deep_dive_questions",
  "badge_definitions",
  "onboarding_content",
  "prompt_templates",
  "feature_flags",
  "page_help_content",
  "knowledge_base",
  "dashboard_card_config",
  "sidebar_nav_config",
  "activity_xp_config",
  "user_guide_sections",
  "partner_categories",
  "partners",
  "wizard_step_content",
];

// Columns an import may write, per table. Anything else in the file is dropped,
// including database-managed fields (created_at, updated_at, updated_by).
const IMPORTABLE_COLUMNS: Record<string, string[]> = {
  strategy_catalog_v2: ["canonical_strategy_id", "dedupe_status", "difficulty", "effort_level", "estimated_impact_display", "estimated_impact_max", "estimated_impact_min", "example", "goal_tags", "horseman_type", "id", "implementation_steps", "is_active", "legacy_id", "potential_savings_benefits", "requires_advisor", "sort_order", "source_description", "strategy_details", "strategy_id", "tax_return_line_or_area", "time_to_impact", "title", "who_best_for"],
  prompt_engine_config: ["config", "id", "is_active", "name"],
  assessment_questions: ["category", "horseman_weights", "id", "options", "order_index", "question_text", "question_type"],
  deep_dive_questions: ["horseman_type", "id", "options", "order_index", "question_text", "question_type"],
  badge_definitions: ["category", "description", "icon", "id", "is_active", "name", "points", "sort_order", "trigger_type", "trigger_value"],
  onboarding_content: ["action_target", "action_text", "action_type", "body", "content_type", "day_number", "estimated_minutes", "horseman_type", "id", "is_active", "phase", "points_reward", "quiz_data", "sort_order", "title"],
  prompt_templates: ["content", "description", "id", "name"],
  feature_flags: ["enabled", "id", "value"],
  page_help_content: ["help_body", "help_title", "hint_text", "id", "is_active", "page_name", "sort_order", "video_placeholder_text", "video_url"],
  knowledge_base: ["content", "description", "id", "is_active", "name", "source_url"],
  dashboard_card_config: ["audience_company_ids", "audience_tiers", "component_key", "content", "content_type", "default_size", "description", "display_name", "id", "is_custom", "is_visible", "sort_order", "title"],
  sidebar_nav_config: ["icon", "id", "is_course", "is_system", "kind", "label", "link_type", "parent_id", "required_tier", "sort_order", "url", "visible"],
  activity_xp_config: ["base_xp", "description", "display_name", "id", "is_active", "sort_order"],
  user_guide_sections: ["body", "id", "is_active", "sort_order", "title"],
  partner_categories: ["description", "id", "is_active", "name", "sort_order"],
  partners: ["button_label", "category_id", "description", "id", "is_active", "logo_url", "name", "partner_url", "sort_order", "video_url"],
  wizard_step_content: ["id", "is_active", "step_number", "subtitle", "title"],
};

// Per-table upsert conflict key. Defaults to "id" when not specified.
const UPSERT_CONFLICT_KEYS: Record<string, string> = {
  strategy_catalog_v2: "strategy_id",
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader?.startsWith("Bearer ")) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const anonClient = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_ANON_KEY")!,
      { global: { headers: { Authorization: authHeader } } }
    );

    const token = authHeader.replace("Bearer ", "");
    const { data: claimsData, error: claimsError } =
      await anonClient.auth.getClaims(token);
    if (claimsError || !claimsData?.claims) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const callerUserId = claimsData.claims.sub as string;
    const { data: isAdmin } = await anonClient.rpc("has_role", {
      _user_id: callerUserId,
      _role: "admin",
    });
    if (!isAdmin) {
      return new Response(JSON.stringify({ error: "Forbidden: Admin only" }), {
        status: 403,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // A suspended admin keeps a valid token until it expires: check the account itself.
    {
      const adminCheckClient = createClient(
        Deno.env.get("SUPABASE_URL")!,
        Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
      );
      const { data: callerData, error: callerError } =
        await adminCheckClient.auth.admin.getUserById(callerUserId);
      const bannedUntil = (callerData?.user as { banned_until?: string | null } | null)?.banned_until;
      const suspended = !!bannedUntil && new Date(bannedUntil).getTime() > Date.now();
      if (callerError || !callerData?.user || suspended) {
        return new Response(JSON.stringify({ error: "Forbidden: account unavailable" }), {
          status: 403,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
    }

    const body = await req.json();
    const { table, rows, mode } = body as {
      table: string;
      rows: Record<string, unknown>[];
      mode: "upsert" | "replace";
    };

    if (!table || !ALLOWED_TABLES.includes(table)) {
      return new Response(JSON.stringify({ error: `Invalid table: ${table}` }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    if (!Array.isArray(rows) || rows.length === 0) {
      return new Response(JSON.stringify({ error: "No rows provided" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    if (mode !== "upsert" && mode !== "replace") {
      return new Response(JSON.stringify({ error: "Invalid mode" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const serviceClient = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
    );

    // Only the columns listed for this table are written; unknown or
    // database-managed columns in the file are dropped.
    const allowedColumns = IMPORTABLE_COLUMNS[table];
    if (!allowedColumns) {
      return new Response(JSON.stringify({ error: `Invalid table: ${table}` }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const cleaned = rows.map((r) => {
      const out: Record<string, unknown> = {};
      if (r && typeof r === "object") {
        for (const k of allowedColumns) {
          if (Object.prototype.hasOwnProperty.call(r, k)) out[k] = (r as Record<string, unknown>)[k];
        }
      }
      return out;
    });
    if (cleaned.some((r) => Object.keys(r).length === 0)) {
      return new Response(JSON.stringify({ error: "A row has no recognised columns for this table" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    if (mode === "replace") {
      const { error: delErr } = await serviceClient
        .from(table)
        .delete()
        .not("id", "is", null);
      if (delErr) throw delErr;

      const { error: insErr } = await serviceClient.from(table).insert(cleaned);
      if (insErr) throw insErr;
    } else {
      // Upsert by table-specific conflict key (defaults to id)
      const conflictKey = UPSERT_CONFLICT_KEYS[table] || "id";

      // For strategy_catalog_v2 specifically: if rows lack `id` but have `strategy_id`,
      // mirror strategy_id into id so the PK is populated on insert.
      if (table === "strategy_catalog_v2") {
        for (const r of cleaned) {
          if ((!r.id || r.id === null || r.id === "") && r.strategy_id) {
            r.id = r.strategy_id;
          }
        }
      }

      const { error: upErr } = await serviceClient
        .from(table)
        .upsert(cleaned, { onConflict: conflictKey });
      if (upErr) throw upErr;
    }

    return new Response(
      JSON.stringify({
        success: true,
        rowsProcessed: cleaned.length,
        mode,
        table,
      }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (err) {
    console.error("admin-data-import error:", err);
    return new Response(
      JSON.stringify({ error: (err as Error).message || "Internal error" }),
      {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      }
    );
  }
});
