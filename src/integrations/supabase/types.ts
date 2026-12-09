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
    PostgrestVersion: "14.5"
  }
  public: {
    Tables: {
      advanced_risk_settings: {
        Row: {
          kelly_fraction: number
          max_correlation: number
          max_portfolio_heat_pct: number
          max_sector_pct: number
          max_var_pct: number
          target_daily_vol_pct: number
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          kelly_fraction?: number
          max_correlation?: number
          max_portfolio_heat_pct?: number
          max_sector_pct?: number
          max_var_pct?: number
          target_daily_vol_pct?: number
          updated_at?: string
          user_id: string
        }
        Update: {
          kelly_fraction?: number
          max_correlation?: number
          max_portfolio_heat_pct?: number
          max_sector_pct?: number
          max_var_pct?: number
          target_daily_vol_pct?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      allfather_decisions: {
        Row: {
          approved: boolean
          created_at: string
          evidence: NonNullable<Json>
          father_id: string | null
          id: string
          mint: string | null
          mode: string
          outcome: Json | null
          reason: string
          symbol: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          approved?: boolean
          created_at?: string
          evidence?: NonNullable<Json>
          father_id?: string | null
          id?: string
          mint?: string | null
          mode: string
          outcome?: Json | null
          reason: string
          symbol?: string | null
          user_id: string
        }
        Update: {
          approved?: boolean
          created_at?: string
          evidence?: NonNullable<Json>
          father_id?: string | null
          id?: string
          mint?: string | null
          mode?: string
          outcome?: Json | null
          reason?: string
          symbol?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "allfather_decisions_father_id_fkey"
            columns: ["father_id"]
            isOneToOne: false
            referencedRelation: "allfather_observers"
            referencedColumns: ["id"]
          },
        ]
      }
      allfather_live_claims: {
        Row: {
          actual_impact_pct: number | null
          amount_sol: number
          closed_at: string | null
          created_at: string
          decision_id: string
          father_id: string
          id: string
          mint: string
          model_impact_pct: number | null
          params: NonNullable<Json>
          pnl_sol: number | null
          position_id: string | null
          status: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          actual_impact_pct?: number | null
          amount_sol: number
          closed_at?: string | null
          created_at?: string
          decision_id: string
          father_id: string
          id?: string
          mint: string
          model_impact_pct?: number | null
          params: NonNullable<Json>
          pnl_sol?: number | null
          position_id?: string | null
          status?: string
          user_id: string
        }
        Update: {
          actual_impact_pct?: number | null
          amount_sol?: number
          closed_at?: string | null
          created_at?: string
          decision_id?: string
          father_id?: string
          id?: string
          mint?: string
          model_impact_pct?: number | null
          params?: NonNullable<Json>
          pnl_sol?: number | null
          position_id?: string | null
          status?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "allfather_live_claims_decision_id_fkey"
            columns: ["decision_id"]
            isOneToOne: false
            referencedRelation: "allfather_decisions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "allfather_live_claims_father_id_fkey"
            columns: ["father_id"]
            isOneToOne: false
            referencedRelation: "allfather_observers"
            referencedColumns: ["id"]
          },
        ]
      }
      allfather_observers: {
        Row: {
          demotion_reason: string | null
          evidence: NonNullable<Json>
          id: string
          kind: string
          last_cycle_at: string | null
          limits: NonNullable<Json>
          live_since: string | null
          mode: string
          profiles: NonNullable<Json>
          shadow: NonNullable<Json>
          user_id: string
        }
        ComputedFields: never
        Insert: {
          demotion_reason?: string | null
          evidence?: NonNullable<Json>
          id?: string
          kind: string
          last_cycle_at?: string | null
          limits?: NonNullable<Json>
          live_since?: string | null
          mode?: string
          profiles?: NonNullable<Json>
          shadow?: NonNullable<Json>
          user_id: string
        }
        Update: {
          demotion_reason?: string | null
          evidence?: NonNullable<Json>
          id?: string
          kind?: string
          last_cycle_at?: string | null
          limits?: NonNullable<Json>
          live_since?: string | null
          mode?: string
          profiles?: NonNullable<Json>
          shadow?: NonNullable<Json>
          user_id?: string
        }
        Relationships: []
      }
      allfather_settings: {
        Row: {
          killed: boolean
          revision: number
          user_id: string
        }
        ComputedFields: never
        Insert: {
          killed?: boolean
          revision?: number
          user_id: string
        }
        Update: {
          killed?: boolean
          revision?: number
          user_id?: string
        }
        Relationships: []
      }
      api_request_log: {
        Row: {
          connection_id: string | null
          created_at: string
          error: string | null
          id: string
          is_signed: boolean
          latency_ms: number | null
          method: string
          order_id: string | null
          path: string
          request_params: NonNullable<Json>
          response_snippet: string | null
          status_code: number | null
          user_id: string
          venue: string
        }
        ComputedFields: never
        Insert: {
          connection_id?: string | null
          created_at?: string
          error?: string | null
          id?: string
          is_signed?: boolean
          latency_ms?: number | null
          method: string
          order_id?: string | null
          path: string
          request_params?: NonNullable<Json>
          response_snippet?: string | null
          status_code?: number | null
          user_id: string
          venue: string
        }
        Update: {
          connection_id?: string | null
          created_at?: string
          error?: string | null
          id?: string
          is_signed?: boolean
          latency_ms?: number | null
          method?: string
          order_id?: string | null
          path?: string
          request_params?: NonNullable<Json>
          response_snippet?: string | null
          status_code?: number | null
          user_id?: string
          venue?: string
        }
        Relationships: [
          {
            foreignKeyName: "api_request_log_connection_id_fkey"
            columns: ["connection_id"]
            isOneToOne: false
            referencedRelation: "exchange_connections"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "api_request_log_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
        ]
      }
      approval_records: {
        Row: {
          created_at: string
          decision: string
          entity_ref: string | null
          id: string
          kind: string
          payload: Json | null
          rationale: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          decision: string
          entity_ref?: string | null
          id?: string
          kind: string
          payload?: Json | null
          rationale?: string | null
          user_id: string
        }
        Update: {
          created_at?: string
          decision?: string
          entity_ref?: string | null
          id?: string
          kind?: string
          payload?: Json | null
          rationale?: string | null
          user_id?: string
        }
        Relationships: []
      }
      asset_universe: {
        Row: {
          asset_class: string
          base: string
          connector_id: string
          created_at: string
          exchange: string
          id: string
          is_active: boolean
          leverage_max: number
          meta: Json | null
          min_notional: number
          quote: string
          symbol: string
          tick_size: number
        }
        ComputedFields: never
        Insert: {
          asset_class: string
          base: string
          connector_id: string
          created_at?: string
          exchange: string
          id?: string
          is_active?: boolean
          leverage_max?: number
          meta?: Json | null
          min_notional?: number
          quote: string
          symbol: string
          tick_size?: number
        }
        Update: {
          asset_class?: string
          base?: string
          connector_id?: string
          created_at?: string
          exchange?: string
          id?: string
          is_active?: boolean
          leverage_max?: number
          meta?: Json | null
          min_notional?: number
          quote?: string
          symbol?: string
          tick_size?: number
        }
        Relationships: []
      }
      assistant_conversations: {
        Row: {
          created_at: string
          id: string
          title: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          title?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          title?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      assistant_messages: {
        Row: {
          content: string
          context_snapshot: Json | null
          conversation_id: string
          created_at: string
          id: string
          role: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          content: string
          context_snapshot?: Json | null
          conversation_id: string
          created_at?: string
          id?: string
          role: string
          user_id: string
        }
        Update: {
          content?: string
          context_snapshot?: Json | null
          conversation_id?: string
          created_at?: string
          id?: string
          role?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "assistant_messages_conversation_id_fkey"
            columns: ["conversation_id"]
            isOneToOne: false
            referencedRelation: "assistant_conversations"
            referencedColumns: ["id"]
          },
        ]
      }
      audit_log: {
        Row: {
          action: string
          created_at: string
          entity: string | null
          entity_id: string | null
          id: string
          payload: Json | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          action: string
          created_at?: string
          entity?: string | null
          entity_id?: string | null
          id?: string
          payload?: Json | null
          user_id: string
        }
        Update: {
          action?: string
          created_at?: string
          entity?: string | null
          entity_id?: string | null
          id?: string
          payload?: Json | null
          user_id?: string
        }
        Relationships: []
      }
      audit_reports: {
        Row: {
          created_at: string
          id: string
          metrics: NonNullable<Json>
          period: string
          period_end: string
          period_start: string
          summary_md: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          metrics?: NonNullable<Json>
          period: string
          period_end: string
          period_start: string
          summary_md: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          metrics?: NonNullable<Json>
          period?: string
          period_end?: string
          period_start?: string
          summary_md?: string
          user_id?: string
        }
        Relationships: []
      }
      automation_settings: {
        Row: {
          activation_confirmed_phrase_at: string | null
          aggressive_mode_enabled: boolean
          allowed_assets: string[]
          autonomous_consecutive_losses: number
          autonomous_cooldown_seconds: number
          autonomous_default_connection_id: string | null
          autonomous_last_run_at: string | null
          autonomous_live_enabled: boolean
          autonomous_max_consecutive_losses: number
          autonomous_max_open_positions: number
          autonomous_min_confidence: number
          capital_preservation_active: boolean
          consecutive_loss_limit: number
          cooldown_minutes: number
          daily_profit_target: number
          drawdown_lock_active: boolean
          equity_high_water: number
          exec_intel_enabled: boolean
          exec_min_confidence: number
          exec_model_version: number
          exec_session_filter_enabled: boolean
          fixed_trade_volume: number
          kill_switch_active: boolean
          live_consecutive_failures: number
          live_kill_reason: string | null
          live_kill_until: string | null
          live_max_notional_per_order: number
          live_rejected_today: number
          live_trading_enabled: boolean
          llm_debate_daily_call_cap: number
          llm_debate_enabled: boolean
          margin_pause_active: boolean
          max_account_drawdown_pct: number
          max_correlated_risk_pct: number
          max_crypto_beta: number
          max_daily_drawdown_pct: number
          max_daily_loss: number
          max_risk_reward: number
          max_spread_bps: number
          max_trade_size: number
          max_trades_per_day: number
          max_weekly_drawdown_pct: number
          min_confidence: number
          min_free_margin_pct: number
          min_risk_reward: number
          mode: string
          mtf_confirmation_required: boolean
          news_filter_enabled: boolean
          overtrading_max_trades: number
          overtrading_min_score: number
          overtrading_window_minutes: number
          pm_enabled: boolean
          pm_min_score: number
          portfolio_mode: string
          recovery_pause_until: string | null
          risk_level: string
          risk_per_trade_pct: number
          sector_limits: NonNullable<Json>
          trade_volume_mode: string
          updated_at: string
          user_id: string
          weekly_lock_active: boolean
        }
        ComputedFields: never
        Insert: {
          activation_confirmed_phrase_at?: string | null
          aggressive_mode_enabled?: boolean
          allowed_assets?: string[]
          autonomous_consecutive_losses?: number
          autonomous_cooldown_seconds?: number
          autonomous_default_connection_id?: string | null
          autonomous_last_run_at?: string | null
          autonomous_live_enabled?: boolean
          autonomous_max_consecutive_losses?: number
          autonomous_max_open_positions?: number
          autonomous_min_confidence?: number
          capital_preservation_active?: boolean
          consecutive_loss_limit?: number
          cooldown_minutes?: number
          daily_profit_target?: number
          drawdown_lock_active?: boolean
          equity_high_water?: number
          exec_intel_enabled?: boolean
          exec_min_confidence?: number
          exec_model_version?: number
          exec_session_filter_enabled?: boolean
          fixed_trade_volume?: number
          kill_switch_active?: boolean
          live_consecutive_failures?: number
          live_kill_reason?: string | null
          live_kill_until?: string | null
          live_max_notional_per_order?: number
          live_rejected_today?: number
          live_trading_enabled?: boolean
          llm_debate_daily_call_cap?: number
          llm_debate_enabled?: boolean
          margin_pause_active?: boolean
          max_account_drawdown_pct?: number
          max_correlated_risk_pct?: number
          max_crypto_beta?: number
          max_daily_drawdown_pct?: number
          max_daily_loss?: number
          max_risk_reward?: number
          max_spread_bps?: number
          max_trade_size?: number
          max_trades_per_day?: number
          max_weekly_drawdown_pct?: number
          min_confidence?: number
          min_free_margin_pct?: number
          min_risk_reward?: number
          mode?: string
          mtf_confirmation_required?: boolean
          news_filter_enabled?: boolean
          overtrading_max_trades?: number
          overtrading_min_score?: number
          overtrading_window_minutes?: number
          pm_enabled?: boolean
          pm_min_score?: number
          portfolio_mode?: string
          recovery_pause_until?: string | null
          risk_level?: string
          risk_per_trade_pct?: number
          sector_limits?: NonNullable<Json>
          trade_volume_mode?: string
          updated_at?: string
          user_id: string
          weekly_lock_active?: boolean
        }
        Update: {
          activation_confirmed_phrase_at?: string | null
          aggressive_mode_enabled?: boolean
          allowed_assets?: string[]
          autonomous_consecutive_losses?: number
          autonomous_cooldown_seconds?: number
          autonomous_default_connection_id?: string | null
          autonomous_last_run_at?: string | null
          autonomous_live_enabled?: boolean
          autonomous_max_consecutive_losses?: number
          autonomous_max_open_positions?: number
          autonomous_min_confidence?: number
          capital_preservation_active?: boolean
          consecutive_loss_limit?: number
          cooldown_minutes?: number
          daily_profit_target?: number
          drawdown_lock_active?: boolean
          equity_high_water?: number
          exec_intel_enabled?: boolean
          exec_min_confidence?: number
          exec_model_version?: number
          exec_session_filter_enabled?: boolean
          fixed_trade_volume?: number
          kill_switch_active?: boolean
          live_consecutive_failures?: number
          live_kill_reason?: string | null
          live_kill_until?: string | null
          live_max_notional_per_order?: number
          live_rejected_today?: number
          live_trading_enabled?: boolean
          llm_debate_daily_call_cap?: number
          llm_debate_enabled?: boolean
          margin_pause_active?: boolean
          max_account_drawdown_pct?: number
          max_correlated_risk_pct?: number
          max_crypto_beta?: number
          max_daily_drawdown_pct?: number
          max_daily_loss?: number
          max_risk_reward?: number
          max_spread_bps?: number
          max_trade_size?: number
          max_trades_per_day?: number
          max_weekly_drawdown_pct?: number
          min_confidence?: number
          min_free_margin_pct?: number
          min_risk_reward?: number
          mode?: string
          mtf_confirmation_required?: boolean
          news_filter_enabled?: boolean
          overtrading_max_trades?: number
          overtrading_min_score?: number
          overtrading_window_minutes?: number
          pm_enabled?: boolean
          pm_min_score?: number
          portfolio_mode?: string
          recovery_pause_until?: string | null
          risk_level?: string
          risk_per_trade_pct?: number
          sector_limits?: NonNullable<Json>
          trade_volume_mode?: string
          updated_at?: string
          user_id?: string
          weekly_lock_active?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "automation_settings_autonomous_default_connection_id_fkey"
            columns: ["autonomous_default_connection_id"]
            isOneToOne: false
            referencedRelation: "exchange_connections"
            referencedColumns: ["id"]
          },
        ]
      }
      autonomous_runs: {
        Row: {
          errors: NonNullable<Json>
          finished_at: string | null
          id: string
          live: boolean
          reject_reasons: NonNullable<Json>
          signals_deferred: number
          signals_executed: number
          signals_failed: number
          signals_rejected: number
          signals_scanned: number
          started_at: string
          trigger: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          errors?: NonNullable<Json>
          finished_at?: string | null
          id?: string
          live?: boolean
          reject_reasons?: NonNullable<Json>
          signals_deferred?: number
          signals_executed?: number
          signals_failed?: number
          signals_rejected?: number
          signals_scanned?: number
          started_at?: string
          trigger?: string
          user_id: string
        }
        Update: {
          errors?: NonNullable<Json>
          finished_at?: string | null
          id?: string
          live?: boolean
          reject_reasons?: NonNullable<Json>
          signals_deferred?: number
          signals_executed?: number
          signals_failed?: number
          signals_rejected?: number
          signals_scanned?: number
          started_at?: string
          trigger?: string
          user_id?: string
        }
        Relationships: []
      }
      backtest_runs: {
        Row: {
          created_at: string
          equity_curve: NonNullable<Json>
          error: string | null
          from_ts: string
          id: string
          interval: string
          kind: string
          label: string | null
          metrics: NonNullable<Json>
          params: NonNullable<Json>
          parent_run_id: string | null
          status: string
          strategy_id: string | null
          symbol: string
          to_ts: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          equity_curve?: NonNullable<Json>
          error?: string | null
          from_ts: string
          id?: string
          interval: string
          kind?: string
          label?: string | null
          metrics?: NonNullable<Json>
          params?: NonNullable<Json>
          parent_run_id?: string | null
          status?: string
          strategy_id?: string | null
          symbol: string
          to_ts: string
          user_id: string
        }
        Update: {
          created_at?: string
          equity_curve?: NonNullable<Json>
          error?: string | null
          from_ts?: string
          id?: string
          interval?: string
          kind?: string
          label?: string | null
          metrics?: NonNullable<Json>
          params?: NonNullable<Json>
          parent_run_id?: string | null
          status?: string
          strategy_id?: string | null
          symbol?: string
          to_ts?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "backtest_runs_parent_run_id_fkey"
            columns: ["parent_run_id"]
            isOneToOne: false
            referencedRelation: "backtest_runs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "backtest_runs_strategy_id_fkey"
            columns: ["strategy_id"]
            isOneToOne: false
            referencedRelation: "strategies"
            referencedColumns: ["id"]
          },
        ]
      }
      backtest_trades: {
        Row: {
          confidence: number | null
          created_at: string
          entry_price: number
          entry_ts: string
          exit_price: number | null
          exit_reason: string | null
          exit_ts: string | null
          id: string
          indicators: Json | null
          market_regime: string | null
          pnl: number | null
          pnl_pct: number | null
          qty: number
          run_id: string
          side: string
          symbol: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          confidence?: number | null
          created_at?: string
          entry_price: number
          entry_ts: string
          exit_price?: number | null
          exit_reason?: string | null
          exit_ts?: string | null
          id?: string
          indicators?: Json | null
          market_regime?: string | null
          pnl?: number | null
          pnl_pct?: number | null
          qty: number
          run_id: string
          side: string
          symbol: string
          user_id: string
        }
        Update: {
          confidence?: number | null
          created_at?: string
          entry_price?: number
          entry_ts?: string
          exit_price?: number | null
          exit_reason?: string | null
          exit_ts?: string | null
          id?: string
          indicators?: Json | null
          market_regime?: string | null
          pnl?: number | null
          pnl_pct?: number | null
          qty?: number
          run_id?: string
          side?: string
          symbol?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "backtest_trades_run_id_fkey"
            columns: ["run_id"]
            isOneToOne: false
            referencedRelation: "backtest_runs"
            referencedColumns: ["id"]
          },
        ]
      }
      broker_loss_safety_state: {
        Row: {
          autonomous_last_close_id: string | null
          cooldown_until: string | null
          last_close_id: string | null
          recovery_last_close_id: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          autonomous_last_close_id?: string | null
          cooldown_until?: string | null
          last_close_id?: string | null
          recovery_last_close_id?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          autonomous_last_close_id?: string | null
          cooldown_until?: string | null
          last_close_id?: string | null
          recovery_last_close_id?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      broker_trade_tickets: {
        Row: {
          broker_position_ticket: string | null
          broker_symbol: string | null
          client_order_id: string | null
          closed_at: string | null
          connection_id: string | null
          created_at: string
          detail: NonNullable<Json>
          id: string
          metaapi_order_id: string | null
          opened_at: string
          order_id: string | null
          position_id: string | null
          requested_symbol: string | null
          side: string | null
          state: string
          updated_at: string
          user_id: string
          venue: string
          volume: number | null
        }
        ComputedFields: never
        Insert: {
          broker_position_ticket?: string | null
          broker_symbol?: string | null
          client_order_id?: string | null
          closed_at?: string | null
          connection_id?: string | null
          created_at?: string
          detail?: NonNullable<Json>
          id?: string
          metaapi_order_id?: string | null
          opened_at?: string
          order_id?: string | null
          position_id?: string | null
          requested_symbol?: string | null
          side?: string | null
          state?: string
          updated_at?: string
          user_id: string
          venue?: string
          volume?: number | null
        }
        Update: {
          broker_position_ticket?: string | null
          broker_symbol?: string | null
          client_order_id?: string | null
          closed_at?: string | null
          connection_id?: string | null
          created_at?: string
          detail?: NonNullable<Json>
          id?: string
          metaapi_order_id?: string | null
          opened_at?: string
          order_id?: string | null
          position_id?: string | null
          requested_symbol?: string | null
          side?: string | null
          state?: string
          updated_at?: string
          user_id?: string
          venue?: string
          volume?: number | null
        }
        Relationships: []
      }
      capital_allocations: {
        Row: {
          bucket: string
          created_at: string
          id: string
          notes: string | null
          target_pct: number
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          bucket: string
          created_at?: string
          id?: string
          notes?: string | null
          target_pct: number
          updated_at?: string
          user_id: string
        }
        Update: {
          bucket?: string
          created_at?: string
          id?: string
          notes?: string | null
          target_pct?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      capital_engine_params: {
        Row: {
          created_at: string
          id: string
          metrics: NonNullable<Json>
          optimal_allocation_pct: number | null
          optimal_holding_minutes: number | null
          optimal_stop_atr_mult: number | null
          optimal_tp_r_multiple: number | null
          optimal_trailing_pct: number | null
          status: string
          strategy_weights: NonNullable<Json>
          trades_evaluated: number
          updated_at: string
          user_id: string
          validated_at: string | null
          version: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          metrics?: NonNullable<Json>
          optimal_allocation_pct?: number | null
          optimal_holding_minutes?: number | null
          optimal_stop_atr_mult?: number | null
          optimal_tp_r_multiple?: number | null
          optimal_trailing_pct?: number | null
          status?: string
          strategy_weights?: NonNullable<Json>
          trades_evaluated?: number
          updated_at?: string
          user_id: string
          validated_at?: string | null
          version?: number
        }
        Update: {
          created_at?: string
          id?: string
          metrics?: NonNullable<Json>
          optimal_allocation_pct?: number | null
          optimal_holding_minutes?: number | null
          optimal_stop_atr_mult?: number | null
          optimal_tp_r_multiple?: number | null
          optimal_trailing_pct?: number | null
          status?: string
          strategy_weights?: NonNullable<Json>
          trades_evaluated?: number
          updated_at?: string
          user_id?: string
          validated_at?: string | null
          version?: number
        }
        Relationships: []
      }
      capital_ledger: {
        Row: {
          amount_usd: number
          created_at: string
          entry_type: string
          id: string
          note: string | null
          occurred_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          amount_usd: number
          created_at?: string
          entry_type: string
          id?: string
          note?: string | null
          occurred_at?: string
          user_id: string
        }
        Update: {
          amount_usd?: number
          created_at?: string
          entry_type?: string
          id?: string
          note?: string | null
          occurred_at?: string
          user_id?: string
        }
        Relationships: []
      }
      capital_policy: {
        Row: {
          cash_reserve_pct: number
          compounding_mode: string
          created_at: string
          fixed_base_usd: number
          profit_withdraw_pct: number
          scale_down_drawdown_pct: number
          scale_up_threshold_pct: number
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          cash_reserve_pct?: number
          compounding_mode?: string
          created_at?: string
          fixed_base_usd?: number
          profit_withdraw_pct?: number
          scale_down_drawdown_pct?: number
          scale_up_threshold_pct?: number
          updated_at?: string
          user_id: string
        }
        Update: {
          cash_reserve_pct?: number
          compounding_mode?: string
          created_at?: string
          fixed_base_usd?: number
          profit_withdraw_pct?: number
          scale_down_drawdown_pct?: number
          scale_up_threshold_pct?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      capital_scale_recommendations: {
        Row: {
          created_at: string
          current_allocation: number | null
          decided_at: string | null
          direction: string
          id: string
          reasons: NonNullable<Json>
          status: string
          suggested_allocation: number | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          current_allocation?: number | null
          decided_at?: string | null
          direction: string
          id?: string
          reasons?: NonNullable<Json>
          status?: string
          suggested_allocation?: number | null
          user_id: string
        }
        Update: {
          created_at?: string
          current_allocation?: number | null
          decided_at?: string | null
          direction?: string
          id?: string
          reasons?: NonNullable<Json>
          status?: string
          suggested_allocation?: number | null
          user_id?: string
        }
        Relationships: []
      }
      capital_snapshots: {
        Row: {
          cash_balance: number
          created_at: string
          equity: number
          gross_exposure: number
          id: string
          open_positions: number
          realized_pnl_total: number
          snapshot_date: string
          unrealized_pnl: number
          user_id: string
        }
        ComputedFields: never
        Insert: {
          cash_balance?: number
          created_at?: string
          equity?: number
          gross_exposure?: number
          id?: string
          open_positions?: number
          realized_pnl_total?: number
          snapshot_date: string
          unrealized_pnl?: number
          user_id: string
        }
        Update: {
          cash_balance?: number
          created_at?: string
          equity?: number
          gross_exposure?: number
          id?: string
          open_positions?: number
          realized_pnl_total?: number
          snapshot_date?: string
          unrealized_pnl?: number
          user_id?: string
        }
        Relationships: []
      }
      configuration_snapshots: {
        Row: {
          automation: Json | null
          capital_policy: Json | null
          created_at: string
          id: string
          label: string
          risk: Json | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          automation?: Json | null
          capital_policy?: Json | null
          created_at?: string
          id?: string
          label: string
          risk?: Json | null
          user_id: string
        }
        Update: {
          automation?: Json | null
          capital_policy?: Json | null
          created_at?: string
          id?: string
          label?: string
          risk?: Json | null
          user_id?: string
        }
        Relationships: []
      }
      copy_subscriptions: {
        Row: {
          active: boolean
          allocation_pct: number
          created_at: string
          follower_id: string
          id: string
          leader_id: string
          max_position_size: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          allocation_pct?: number
          created_at?: string
          follower_id: string
          id?: string
          leader_id: string
          max_position_size?: number
          updated_at?: string
        }
        Update: {
          active?: boolean
          allocation_pct?: number
          created_at?: string
          follower_id?: string
          id?: string
          leader_id?: string
          max_position_size?: number
          updated_at?: string
        }
        Relationships: []
      }
      deployment_history: {
        Row: {
          actor: string
          after_state: Json | null
          before_state: Json | null
          change_type: string
          created_at: string
          id: string
          reason: string | null
          summary: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          actor?: string
          after_state?: Json | null
          before_state?: Json | null
          change_type: string
          created_at?: string
          id?: string
          reason?: string | null
          summary: string
          user_id: string
        }
        Update: {
          actor?: string
          after_state?: Json | null
          before_state?: Json | null
          change_type?: string
          created_at?: string
          id?: string
          reason?: string | null
          summary?: string
          user_id?: string
        }
        Relationships: []
      }
      emergency_check_runs: {
        Row: {
          created_at: string
          failed: number
          id: string
          passed: number
          results: NonNullable<Json>
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          failed?: number
          id?: string
          passed?: number
          results: NonNullable<Json>
          user_id: string
        }
        Update: {
          created_at?: string
          failed?: number
          id?: string
          passed?: number
          results?: NonNullable<Json>
          user_id?: string
        }
        Relationships: []
      }
      exchange_connections: {
        Row: {
          account_number: string | null
          auth_method: string | null
          broker_category: string | null
          broker_server: string | null
          clock_skew_ms: number | null
          connector_id: string
          created_at: string
          credential_ciphertext: string | null
          error_history: NonNullable<Json>
          health: string
          id: string
          label: string
          last_error: string | null
          last_reconcile_at: string | null
          last_sync_at: string | null
          last_test_at: string | null
          last_test_report: Json | null
          latency_ms: number | null
          live_equity_high_water: number
          max_notional_per_order: number | null
          oauth_expires_at: string | null
          oauth_token_ciphertext: string | null
          permission_scan: Json | null
          permissions_snapshot: NonNullable<Json>
          read_enabled: boolean
          status: string
          trading_activated_at: string | null
          trading_enabled: boolean
          unnecessary_permissions: string[]
          updated_at: string
          user_id: string
          withdrawal_detected: boolean
        }
        ComputedFields: never
        Insert: {
          account_number?: string | null
          auth_method?: string | null
          broker_category?: string | null
          broker_server?: string | null
          clock_skew_ms?: number | null
          connector_id: string
          created_at?: string
          credential_ciphertext?: string | null
          error_history?: NonNullable<Json>
          health?: string
          id?: string
          label: string
          last_error?: string | null
          last_reconcile_at?: string | null
          last_sync_at?: string | null
          last_test_at?: string | null
          last_test_report?: Json | null
          latency_ms?: number | null
          live_equity_high_water?: number
          max_notional_per_order?: number | null
          oauth_expires_at?: string | null
          oauth_token_ciphertext?: string | null
          permission_scan?: Json | null
          permissions_snapshot?: NonNullable<Json>
          read_enabled?: boolean
          status?: string
          trading_activated_at?: string | null
          trading_enabled?: boolean
          unnecessary_permissions?: string[]
          updated_at?: string
          user_id: string
          withdrawal_detected?: boolean
        }
        Update: {
          account_number?: string | null
          auth_method?: string | null
          broker_category?: string | null
          broker_server?: string | null
          clock_skew_ms?: number | null
          connector_id?: string
          created_at?: string
          credential_ciphertext?: string | null
          error_history?: NonNullable<Json>
          health?: string
          id?: string
          label?: string
          last_error?: string | null
          last_reconcile_at?: string | null
          last_sync_at?: string | null
          last_test_at?: string | null
          last_test_report?: Json | null
          latency_ms?: number | null
          live_equity_high_water?: number
          max_notional_per_order?: number | null
          oauth_expires_at?: string | null
          oauth_token_ciphertext?: string | null
          permission_scan?: Json | null
          permissions_snapshot?: NonNullable<Json>
          read_enabled?: boolean
          status?: string
          trading_activated_at?: string | null
          trading_enabled?: boolean
          unnecessary_permissions?: string[]
          updated_at?: string
          user_id?: string
          withdrawal_detected?: boolean
        }
        Relationships: []
      }
      execution_backtests: {
        Row: {
          baseline: NonNullable<Json>
          candidate: NonNullable<Json>
          confidence: number | null
          created_at: string
          id: string
          p_value: number | null
          promoted: boolean
          summary: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          baseline?: NonNullable<Json>
          candidate?: NonNullable<Json>
          confidence?: number | null
          created_at?: string
          id?: string
          p_value?: number | null
          promoted?: boolean
          summary?: string | null
          user_id: string
        }
        Update: {
          baseline?: NonNullable<Json>
          candidate?: NonNullable<Json>
          confidence?: number | null
          created_at?: string
          id?: string
          p_value?: number | null
          promoted?: boolean
          summary?: string | null
          user_id?: string
        }
        Relationships: []
      }
      execution_decisions: {
        Row: {
          action: string
          approved: boolean
          components: NonNullable<Json>
          confidence: number
          created_at: string
          entry_score: number
          expected_value: number | null
          grade: string
          id: string
          limit_price: number | null
          liquidity: NonNullable<Json>
          mtf: NonNullable<Json>
          order_type: string
          rejections: NonNullable<Json>
          risk_reward: number | null
          session: string | null
          session_score: number | null
          shadow_only: boolean
          side: string
          signal_id: string | null
          stop_loss: number | null
          strategy_id: string | null
          symbol: string
          take_profit: number | null
          user_id: string
          volatility_state: string | null
          win_probability: number | null
        }
        ComputedFields: never
        Insert: {
          action?: string
          approved?: boolean
          components?: NonNullable<Json>
          confidence?: number
          created_at?: string
          entry_score?: number
          expected_value?: number | null
          grade?: string
          id?: string
          limit_price?: number | null
          liquidity?: NonNullable<Json>
          mtf?: NonNullable<Json>
          order_type?: string
          rejections?: NonNullable<Json>
          risk_reward?: number | null
          session?: string | null
          session_score?: number | null
          shadow_only?: boolean
          side: string
          signal_id?: string | null
          stop_loss?: number | null
          strategy_id?: string | null
          symbol: string
          take_profit?: number | null
          user_id: string
          volatility_state?: string | null
          win_probability?: number | null
        }
        Update: {
          action?: string
          approved?: boolean
          components?: NonNullable<Json>
          confidence?: number
          created_at?: string
          entry_score?: number
          expected_value?: number | null
          grade?: string
          id?: string
          limit_price?: number | null
          liquidity?: NonNullable<Json>
          mtf?: NonNullable<Json>
          order_type?: string
          rejections?: NonNullable<Json>
          risk_reward?: number | null
          session?: string | null
          session_score?: number | null
          shadow_only?: boolean
          side?: string
          signal_id?: string | null
          stop_loss?: number | null
          strategy_id?: string | null
          symbol?: string
          take_profit?: number | null
          user_id?: string
          volatility_state?: string | null
          win_probability?: number | null
        }
        Relationships: []
      }
      execution_log: {
        Row: {
          created_at: string
          event: string
          id: string
          message: string | null
          order_id: string | null
          payload: NonNullable<Json>
          position_id: string | null
          severity: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          event: string
          id?: string
          message?: string | null
          order_id?: string | null
          payload?: NonNullable<Json>
          position_id?: string | null
          severity?: string
          user_id: string
        }
        Update: {
          created_at?: string
          event?: string
          id?: string
          message?: string | null
          order_id?: string | null
          payload?: NonNullable<Json>
          position_id?: string | null
          severity?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "execution_log_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "execution_log_position_id_fkey"
            columns: ["position_id"]
            isOneToOne: false
            referencedRelation: "positions"
            referencedColumns: ["id"]
          },
        ]
      }
      execution_model_params: {
        Row: {
          active: boolean
          created_at: string
          early_entries: number
          id: string
          late_entries: number
          notes: string | null
          params: NonNullable<Json>
          perfect_entries: number
          trades_evaluated: number
          user_id: string
          version: number
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          created_at?: string
          early_entries?: number
          id?: string
          late_entries?: number
          notes?: string | null
          params?: NonNullable<Json>
          perfect_entries?: number
          trades_evaluated?: number
          user_id: string
          version?: number
        }
        Update: {
          active?: boolean
          created_at?: string
          early_entries?: number
          id?: string
          late_entries?: number
          notes?: string | null
          params?: NonNullable<Json>
          perfect_entries?: number
          trades_evaluated?: number
          user_id?: string
          version?: number
        }
        Relationships: []
      }
      follows: {
        Row: {
          created_at: string
          follower_id: string
          following_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          follower_id: string
          following_id: string
        }
        Update: {
          created_at?: string
          follower_id?: string
          following_id?: string
        }
        Relationships: []
      }
      gdpr_requests: {
        Row: {
          completed_at: string | null
          id: string
          kind: string
          notes: string | null
          requested_at: string
          status: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          completed_at?: string | null
          id?: string
          kind: string
          notes?: string | null
          requested_at?: string
          status?: string
          user_id: string
        }
        Update: {
          completed_at?: string | null
          id?: string
          kind?: string
          notes?: string | null
          requested_at?: string
          status?: string
          user_id?: string
        }
        Relationships: []
      }
      learning_evaluations: {
        Row: {
          adjustments: NonNullable<Json>
          avg_r: number | null
          created_at: string
          expectancy: number | null
          id: string
          max_drawdown_pct: number | null
          profit_factor: number | null
          sharpe: number | null
          sortino: number | null
          trades_evaluated: number
          user_id: string
          win_rate: number | null
          window_end: string | null
          window_start: string | null
        }
        ComputedFields: never
        Insert: {
          adjustments?: NonNullable<Json>
          avg_r?: number | null
          created_at?: string
          expectancy?: number | null
          id?: string
          max_drawdown_pct?: number | null
          profit_factor?: number | null
          sharpe?: number | null
          sortino?: number | null
          trades_evaluated: number
          user_id: string
          win_rate?: number | null
          window_end?: string | null
          window_start?: string | null
        }
        Update: {
          adjustments?: NonNullable<Json>
          avg_r?: number | null
          created_at?: string
          expectancy?: number | null
          id?: string
          max_drawdown_pct?: number | null
          profit_factor?: number | null
          sharpe?: number | null
          sortino?: number | null
          trades_evaluated?: number
          user_id?: string
          win_rate?: number | null
          window_end?: string | null
          window_start?: string | null
        }
        Relationships: []
      }
      market_candles: {
        Row: {
          close: number
          created_at: string
          high: number
          id: number
          interval: string
          low: number
          open: number
          source: string
          symbol: string
          ts: string
          volume: number
        }
        ComputedFields: never
        Insert: {
          close: number
          created_at?: string
          high: number
          id?: number
          interval: string
          low: number
          open: number
          source?: string
          symbol: string
          ts: string
          volume?: number
        }
        Update: {
          close?: number
          created_at?: string
          high?: number
          id?: number
          interval?: string
          low?: number
          open?: number
          source?: string
          symbol?: string
          ts?: string
          volume?: number
        }
        Relationships: []
      }
      market_intel: {
        Row: {
          confidence: number
          expires_at: string
          id: string
          kind: string
          payload: NonNullable<Json>
          provider: string
          score: number
          symbol: string
          ts: string
        }
        ComputedFields: never
        Insert: {
          confidence?: number
          expires_at?: string
          id?: string
          kind: string
          payload?: NonNullable<Json>
          provider: string
          score: number
          symbol: string
          ts?: string
        }
        Update: {
          confidence?: number
          expires_at?: string
          id?: string
          kind?: string
          payload?: NonNullable<Json>
          provider?: string
          score?: number
          symbol?: string
          ts?: string
        }
        Relationships: []
      }
      market_regime_snapshots: {
        Row: {
          confidence: number
          created_at: string
          id: string
          label: string | null
          metrics: NonNullable<Json>
          regime: string
          symbol: string
          tradable: boolean
          user_id: string
        }
        ComputedFields: never
        Insert: {
          confidence?: number
          created_at?: string
          id?: string
          label?: string | null
          metrics?: NonNullable<Json>
          regime: string
          symbol: string
          tradable?: boolean
          user_id: string
        }
        Update: {
          confidence?: number
          created_at?: string
          id?: string
          label?: string | null
          metrics?: NonNullable<Json>
          regime?: string
          symbol?: string
          tradable?: boolean
          user_id?: string
        }
        Relationships: []
      }
      memecoin_live_candidates: {
        Row: {
          detected_at: string
          mint: string
          source: string
        }
        ComputedFields: never
        Insert: {
          detected_at?: string
          mint: string
          source?: string
        }
        Update: {
          detected_at?: string
          mint?: string
          source?: string
        }
        Relationships: []
      }
      memecoin_positions: {
        Row: {
          allfather_id: string | null
          amount_sol: number
          closed_at: string | null
          entry_price_usd: number | null
          entry_tx: string | null
          exit_price_usd: number | null
          exit_reason: string | null
          exit_tx: string | null
          id: string
          mint: string
          opened_at: string
          peak_price_usd: number | null
          pnl_pct: number | null
          pnl_sol: number | null
          score: number | null
          status: string
          stop_price_usd: number | null
          symbol: string
          tokens: number | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          allfather_id?: string | null
          amount_sol: number
          closed_at?: string | null
          entry_price_usd?: number | null
          entry_tx?: string | null
          exit_price_usd?: number | null
          exit_reason?: string | null
          exit_tx?: string | null
          id?: string
          mint: string
          opened_at?: string
          peak_price_usd?: number | null
          pnl_pct?: number | null
          pnl_sol?: number | null
          score?: number | null
          status?: string
          stop_price_usd?: number | null
          symbol: string
          tokens?: number | null
          user_id: string
        }
        Update: {
          allfather_id?: string | null
          amount_sol?: number
          closed_at?: string | null
          entry_price_usd?: number | null
          entry_tx?: string | null
          exit_price_usd?: number | null
          exit_reason?: string | null
          exit_tx?: string | null
          id?: string
          mint?: string
          opened_at?: string
          peak_price_usd?: number | null
          pnl_pct?: number | null
          pnl_sol?: number | null
          score?: number | null
          status?: string
          stop_price_usd?: number | null
          symbol?: string
          tokens?: number | null
          user_id?: string
        }
        Relationships: []
      }
      memecoin_reentry_state: {
        Row: {
          closed_at: string
          exit_reason: string
          mint: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          closed_at: string
          exit_reason: string
          mint: string
          user_id: string
        }
        Update: {
          closed_at?: string
          exit_reason?: string
          mint?: string
          user_id?: string
        }
        Relationships: []
      }
      memecoin_rugcheck_cache: {
        Row: {
          cache_key: string
          checked_at: string
          expires_at: string
          mint: string
          result: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          cache_key: string
          checked_at?: string
          expires_at: string
          mint: string
          result: NonNullable<Json>
        }
        Update: {
          cache_key?: string
          checked_at?: string
          expires_at?: string
          mint?: string
          result?: NonNullable<Json>
        }
        Relationships: []
      }
      memecoin_safety_state: {
        Row: {
          cooldown_until: string | null
          last_close_id: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          cooldown_until?: string | null
          last_close_id?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          cooldown_until?: string | null
          last_close_id?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      memecoin_scoring_config: {
        Row: {
          approved_at: string
          approved_by: string | null
          config: NonNullable<Json>
          created_at: string
          id: string
          rolled_back_from_version: number | null
          sample_size: number | null
          status: string
          suggestion_key: string | null
          version: number
        }
        ComputedFields: never
        Insert: {
          approved_at?: string
          approved_by?: string | null
          config: NonNullable<Json>
          created_at?: string
          id?: string
          rolled_back_from_version?: number | null
          sample_size?: number | null
          status?: string
          suggestion_key?: string | null
          version: number
        }
        Update: {
          approved_at?: string
          approved_by?: string | null
          config?: NonNullable<Json>
          created_at?: string
          id?: string
          rolled_back_from_version?: number | null
          sample_size?: number | null
          status?: string
          suggestion_key?: string | null
          version?: number
        }
        Relationships: []
      }
      memecoin_settings: {
        Row: {
          autotrade: boolean
          breakeven_buffer_pct: number
          breakeven_trigger_pct: number
          buy_amount_sol: number
          consecutive_loss_limit: number
          cooldown_minutes: number
          created_at: string
          enabled: boolean
          enhanced_rules_enabled: boolean
          max_daily_loss_sol: number
          max_open_positions: number
          min_liquidity_usd: number
          min_score: number
          private_max_tip_lamports: number
          reentry_cooldown_minutes: number
          rugcheck_enabled: boolean
          rugcheck_roundtrip_loss_max_pct: number
          rugcheck_top1_max_pct: number
          rugcheck_top10_max_pct: number
          slippage_bps: number
          sol_gate_pct: number
          stop_loss_pct: number
          stop_loss_reentry_cooldown_minutes: number
          submission_mode: string
          take_profit_pct: number
          time_stop_flat_pct: number
          time_stop_minutes: number
          trailing_stop_pct: number
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          autotrade?: boolean
          breakeven_buffer_pct?: number
          breakeven_trigger_pct?: number
          buy_amount_sol?: number
          consecutive_loss_limit?: number
          cooldown_minutes?: number
          created_at?: string
          enabled?: boolean
          enhanced_rules_enabled?: boolean
          max_daily_loss_sol?: number
          max_open_positions?: number
          min_liquidity_usd?: number
          min_score?: number
          private_max_tip_lamports?: number
          reentry_cooldown_minutes?: number
          rugcheck_enabled?: boolean
          rugcheck_roundtrip_loss_max_pct?: number
          rugcheck_top1_max_pct?: number
          rugcheck_top10_max_pct?: number
          slippage_bps?: number
          sol_gate_pct?: number
          stop_loss_pct?: number
          stop_loss_reentry_cooldown_minutes?: number
          submission_mode?: string
          take_profit_pct?: number
          time_stop_flat_pct?: number
          time_stop_minutes?: number
          trailing_stop_pct?: number
          updated_at?: string
          user_id: string
        }
        Update: {
          autotrade?: boolean
          breakeven_buffer_pct?: number
          breakeven_trigger_pct?: number
          buy_amount_sol?: number
          consecutive_loss_limit?: number
          cooldown_minutes?: number
          created_at?: string
          enabled?: boolean
          enhanced_rules_enabled?: boolean
          max_daily_loss_sol?: number
          max_open_positions?: number
          min_liquidity_usd?: number
          min_score?: number
          private_max_tip_lamports?: number
          reentry_cooldown_minutes?: number
          rugcheck_enabled?: boolean
          rugcheck_roundtrip_loss_max_pct?: number
          rugcheck_top1_max_pct?: number
          rugcheck_top10_max_pct?: number
          slippage_bps?: number
          sol_gate_pct?: number
          stop_loss_pct?: number
          stop_loss_reentry_cooldown_minutes?: number
          submission_mode?: string
          take_profit_pct?: number
          time_stop_flat_pct?: number
          time_stop_minutes?: number
          trailing_stop_pct?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      memecoin_signal_outcomes: {
        Row: {
          created_at: string
          entry_reference_price: number
          id: string
          mint: string
          price_15m: number | null
          price_5m: number | null
          price_60m: number | null
          resolved_at: string | null
          return_15m: number | null
          return_5m: number | null
          return_60m: number | null
          risk_flags: NonNullable<Json>
          score: number
          signal_id: string | null
          status: string
          verdict: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          entry_reference_price: number
          id?: string
          mint: string
          price_15m?: number | null
          price_5m?: number | null
          price_60m?: number | null
          resolved_at?: string | null
          return_15m?: number | null
          return_5m?: number | null
          return_60m?: number | null
          risk_flags?: NonNullable<Json>
          score: number
          signal_id?: string | null
          status?: string
          verdict: string
        }
        Update: {
          created_at?: string
          entry_reference_price?: number
          id?: string
          mint?: string
          price_15m?: number | null
          price_5m?: number | null
          price_60m?: number | null
          resolved_at?: string | null
          return_15m?: number | null
          return_5m?: number | null
          return_60m?: number | null
          risk_flags?: NonNullable<Json>
          score?: number
          signal_id?: string | null
          status?: string
          verdict?: string
        }
        Relationships: []
      }
      memecoin_signals: {
        Row: {
          age_minutes: number | null
          ai_thesis: string | null
          buy_sell_ratio: number | null
          change_1h: number | null
          change_5m: number | null
          created_at: string
          fdv_usd: number | null
          id: string
          liquidity_usd: number | null
          mint: string
          name: string | null
          pool_address: string | null
          price_usd: number | null
          reasons: NonNullable<Json>
          risk_flags: NonNullable<Json>
          rug_check: Json | null
          score: number
          symbol: string
          verdict: string
          volume_24h_usd: number | null
        }
        ComputedFields: never
        Insert: {
          age_minutes?: number | null
          ai_thesis?: string | null
          buy_sell_ratio?: number | null
          change_1h?: number | null
          change_5m?: number | null
          created_at?: string
          fdv_usd?: number | null
          id?: string
          liquidity_usd?: number | null
          mint: string
          name?: string | null
          pool_address?: string | null
          price_usd?: number | null
          reasons?: NonNullable<Json>
          risk_flags?: NonNullable<Json>
          rug_check?: Json | null
          score: number
          symbol: string
          verdict?: string
          volume_24h_usd?: number | null
        }
        Update: {
          age_minutes?: number | null
          ai_thesis?: string | null
          buy_sell_ratio?: number | null
          change_1h?: number | null
          change_5m?: number | null
          created_at?: string
          fdv_usd?: number | null
          id?: string
          liquidity_usd?: number | null
          mint?: string
          name?: string | null
          pool_address?: string | null
          price_usd?: number | null
          reasons?: NonNullable<Json>
          risk_flags?: NonNullable<Json>
          rug_check?: Json | null
          score?: number
          symbol?: string
          verdict?: string
          volume_24h_usd?: number | null
        }
        Relationships: []
      }
      memecoin_wallets: {
        Row: {
          created_at: string
          encrypted_secret: string | null
          label: string | null
          phantom_address: string | null
          public_key: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          encrypted_secret?: string | null
          label?: string | null
          phantom_address?: string | null
          public_key: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          encrypted_secret?: string | null
          label?: string | null
          phantom_address?: string | null
          public_key?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      model_drift_snapshots: {
        Row: {
          accuracy: number | null
          accuracy_delta: number | null
          brier: number | null
          calibration_error: number | null
          created_at: string
          details: Json | null
          distribution_shift: number | null
          drift_flag: boolean
          drift_reason: string | null
          id: string
          model: string
          sample_size: number
          user_id: string
          window_days: number
        }
        ComputedFields: never
        Insert: {
          accuracy?: number | null
          accuracy_delta?: number | null
          brier?: number | null
          calibration_error?: number | null
          created_at?: string
          details?: Json | null
          distribution_shift?: number | null
          drift_flag?: boolean
          drift_reason?: string | null
          id?: string
          model: string
          sample_size: number
          user_id: string
          window_days: number
        }
        Update: {
          accuracy?: number | null
          accuracy_delta?: number | null
          brier?: number | null
          calibration_error?: number | null
          created_at?: string
          details?: Json | null
          distribution_shift?: number | null
          drift_flag?: boolean
          drift_reason?: string | null
          id?: string
          model?: string
          sample_size?: number
          user_id?: string
          window_days?: number
        }
        Relationships: []
      }
      model_versions: {
        Row: {
          created_at: string
          feature_importance: NonNullable<Json>
          id: string
          is_candidate: boolean
          state: string
          strategy_id: string | null
          training_window: NonNullable<Json>
          updated_at: string
          user_id: string
          validation_metrics: NonNullable<Json>
          version: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          feature_importance?: NonNullable<Json>
          id?: string
          is_candidate?: boolean
          state?: string
          strategy_id?: string | null
          training_window?: NonNullable<Json>
          updated_at?: string
          user_id: string
          validation_metrics?: NonNullable<Json>
          version: string
        }
        Update: {
          created_at?: string
          feature_importance?: NonNullable<Json>
          id?: string
          is_candidate?: boolean
          state?: string
          strategy_id?: string | null
          training_window?: NonNullable<Json>
          updated_at?: string
          user_id?: string
          validation_metrics?: NonNullable<Json>
          version?: string
        }
        Relationships: [
          {
            foreignKeyName: "model_versions_strategy_id_fkey"
            columns: ["strategy_id"]
            isOneToOne: false
            referencedRelation: "strategies"
            referencedColumns: ["id"]
          },
        ]
      }
      notification_preferences: {
        Row: {
          channels: NonNullable<Json>
          created_at: string
          discord_webhook_url: string | null
          email_address: string | null
          kind_toggles: NonNullable<Json>
          quiet_hours_end: number | null
          quiet_hours_start: number | null
          severity_min: string
          telegram_chat_id: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          channels?: NonNullable<Json>
          created_at?: string
          discord_webhook_url?: string | null
          email_address?: string | null
          kind_toggles?: NonNullable<Json>
          quiet_hours_end?: number | null
          quiet_hours_start?: number | null
          severity_min?: string
          telegram_chat_id?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          channels?: NonNullable<Json>
          created_at?: string
          discord_webhook_url?: string | null
          email_address?: string | null
          kind_toggles?: NonNullable<Json>
          quiet_hours_end?: number | null
          quiet_hours_start?: number | null
          severity_min?: string
          telegram_chat_id?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      notifications: {
        Row: {
          channels_delivered: string[]
          created_at: string
          id: string
          kind: string
          message: string
          payload: NonNullable<Json>
          read_at: string | null
          severity: string
          title: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          channels_delivered?: string[]
          created_at?: string
          id?: string
          kind: string
          message: string
          payload?: NonNullable<Json>
          read_at?: string | null
          severity?: string
          title: string
          user_id: string
        }
        Update: {
          channels_delivered?: string[]
          created_at?: string
          id?: string
          kind?: string
          message?: string
          payload?: NonNullable<Json>
          read_at?: string | null
          severity?: string
          title?: string
          user_id?: string
        }
        Relationships: []
      }
      optimization_recommendations: {
        Row: {
          applied_at: string | null
          approved_at: string | null
          created_at: string
          evidence: Json | null
          id: string
          kind: string
          rationale: string
          rejected_at: string | null
          reviewer_note: string | null
          severity: string
          status: string
          suggested_change: NonNullable<Json>
          target: string | null
          title: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          applied_at?: string | null
          approved_at?: string | null
          created_at?: string
          evidence?: Json | null
          id?: string
          kind: string
          rationale: string
          rejected_at?: string | null
          reviewer_note?: string | null
          severity?: string
          status?: string
          suggested_change: NonNullable<Json>
          target?: string | null
          title: string
          user_id: string
        }
        Update: {
          applied_at?: string | null
          approved_at?: string | null
          created_at?: string
          evidence?: Json | null
          id?: string
          kind?: string
          rationale?: string
          rejected_at?: string | null
          reviewer_note?: string | null
          severity?: string
          status?: string
          suggested_change?: NonNullable<Json>
          target?: string | null
          title?: string
          user_id?: string
        }
        Relationships: []
      }
      optimization_runs: {
        Row: {
          bars: number
          best_metrics: NonNullable<Json>
          best_params: NonNullable<Json>
          created_at: string
          id: string
          interval: string
          param_grid: NonNullable<Json>
          results: NonNullable<Json>
          strategy_id: string | null
          symbol: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          bars: number
          best_metrics: NonNullable<Json>
          best_params: NonNullable<Json>
          created_at?: string
          id?: string
          interval: string
          param_grid: NonNullable<Json>
          results: NonNullable<Json>
          strategy_id?: string | null
          symbol: string
          updated_at?: string
          user_id: string
        }
        Update: {
          bars?: number
          best_metrics?: NonNullable<Json>
          best_params?: NonNullable<Json>
          created_at?: string
          id?: string
          interval?: string
          param_grid?: NonNullable<Json>
          results?: NonNullable<Json>
          strategy_id?: string | null
          symbol?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "optimization_runs_strategy_id_fkey"
            columns: ["strategy_id"]
            isOneToOne: false
            referencedRelation: "strategies"
            referencedColumns: ["id"]
          },
        ]
      }
      orders: {
        Row: {
          account_id: string
          client_order_id: string | null
          created_at: string
          error_message: string | null
          execution_venue: string
          external_order_id: string | null
          fees: number | null
          filled_at: string | null
          filled_price: number | null
          id: string
          is_live: boolean
          limit_price: number | null
          order_type: string
          parent_order_id: string | null
          position_id: string | null
          qty: number
          retry_count: number
          side: string
          slippage_bps: number | null
          status: string
          stop_price: number | null
          submitted_at: string | null
          symbol: string
          trailing_stop_pct: number | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          account_id: string
          client_order_id?: string | null
          created_at?: string
          error_message?: string | null
          execution_venue?: string
          external_order_id?: string | null
          fees?: number | null
          filled_at?: string | null
          filled_price?: number | null
          id?: string
          is_live?: boolean
          limit_price?: number | null
          order_type?: string
          parent_order_id?: string | null
          position_id?: string | null
          qty: number
          retry_count?: number
          side: string
          slippage_bps?: number | null
          status?: string
          stop_price?: number | null
          submitted_at?: string | null
          symbol: string
          trailing_stop_pct?: number | null
          user_id: string
        }
        Update: {
          account_id?: string
          client_order_id?: string | null
          created_at?: string
          error_message?: string | null
          execution_venue?: string
          external_order_id?: string | null
          fees?: number | null
          filled_at?: string | null
          filled_price?: number | null
          id?: string
          is_live?: boolean
          limit_price?: number | null
          order_type?: string
          parent_order_id?: string | null
          position_id?: string | null
          qty?: number
          retry_count?: number
          side?: string
          slippage_bps?: number | null
          status?: string
          stop_price?: number | null
          submitted_at?: string | null
          symbol?: string
          trailing_stop_pct?: number | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "orders_account_id_fkey"
            columns: ["account_id"]
            isOneToOne: false
            referencedRelation: "paper_accounts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "orders_parent_order_id_fkey"
            columns: ["parent_order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "orders_position_id_fkey"
            columns: ["position_id"]
            isOneToOne: false
            referencedRelation: "positions"
            referencedColumns: ["id"]
          },
        ]
      }
      paper_accounts: {
        Row: {
          base_currency: string
          cash_balance: number
          connection_id: string | null
          created_at: string
          equity: number
          id: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          base_currency?: string
          cash_balance?: number
          connection_id?: string | null
          created_at?: string
          equity?: number
          id?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          base_currency?: string
          cash_balance?: number
          connection_id?: string | null
          created_at?: string
          equity?: number
          id?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "paper_accounts_connection_id_fkey"
            columns: ["connection_id"]
            isOneToOne: false
            referencedRelation: "exchange_connections"
            referencedColumns: ["id"]
          },
        ]
      }
      paper_arena_champions: {
        Row: {
          bot_id: string
          created_at: string
          evidence: NonNullable<Json>
          params: NonNullable<Json>
          user_id: string
        }
        ComputedFields: never
        Insert: {
          bot_id: string
          created_at?: string
          evidence: NonNullable<Json>
          params: NonNullable<Json>
          user_id: string
        }
        Update: {
          bot_id?: string
          created_at?: string
          evidence?: NonNullable<Json>
          params?: NonNullable<Json>
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "paper_arena_champions_bot_id_fkey"
            columns: ["bot_id"]
            isOneToOne: true
            referencedRelation: "paper_bots"
            referencedColumns: ["id"]
          },
        ]
      }
      paper_arena_events: {
        Row: {
          created_at: string
          details: NonNullable<Json>
          id: string
          kind: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          details: NonNullable<Json>
          id?: string
          kind: string
          user_id: string
        }
        Update: {
          created_at?: string
          details?: NonNullable<Json>
          id?: string
          kind?: string
          user_id?: string
        }
        Relationships: []
      }
      paper_arena_settings: {
        Row: {
          arena_enabled: boolean
          assessment_interval_hours: number
          evolution_min_hours: number
          last_assessment_at: string | null
          last_cycle_at: string | null
          last_evolution_at: string | null
          max_bots: number
          paper_daily_loss_pct: number
          revision: number
          starting_balance_usd: number
          user_id: string
        }
        ComputedFields: never
        Insert: {
          arena_enabled?: boolean
          assessment_interval_hours?: number
          evolution_min_hours?: number
          last_assessment_at?: string | null
          last_cycle_at?: string | null
          last_evolution_at?: string | null
          max_bots?: number
          paper_daily_loss_pct?: number
          revision?: number
          starting_balance_usd?: number
          user_id: string
        }
        Update: {
          arena_enabled?: boolean
          assessment_interval_hours?: number
          evolution_min_hours?: number
          last_assessment_at?: string | null
          last_cycle_at?: string | null
          last_evolution_at?: string | null
          max_bots?: number
          paper_daily_loss_pct?: number
          revision?: number
          starting_balance_usd?: number
          user_id?: string
        }
        Relationships: []
      }
      paper_bot_accounts: {
        Row: {
          bot_id: string
          cash_usd: number
          equity_usd: number
          peak_equity_usd: number
          starting_balance_usd: number
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          bot_id: string
          cash_usd: number
          equity_usd: number
          peak_equity_usd: number
          starting_balance_usd: number
          updated_at?: string
          user_id: string
        }
        Update: {
          bot_id?: string
          cash_usd?: number
          equity_usd?: number
          peak_equity_usd?: number
          starting_balance_usd?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "paper_bot_accounts_bot_id_fkey"
            columns: ["bot_id"]
            isOneToOne: true
            referencedRelation: "paper_bots"
            referencedColumns: ["id"]
          },
        ]
      }
      paper_bot_assessments: {
        Row: {
          champion_ids: string[]
          comparison: string
          id: string
          metrics: NonNullable<Json>
          period_end: string
          period_start: string
          ranking: NonNullable<Json>
          user_id: string
        }
        ComputedFields: never
        Insert: {
          champion_ids?: string[]
          comparison: string
          id?: string
          metrics: NonNullable<Json>
          period_end: string
          period_start: string
          ranking: NonNullable<Json>
          user_id: string
        }
        Update: {
          champion_ids?: string[]
          comparison?: string
          id?: string
          metrics?: NonNullable<Json>
          period_end?: string
          period_start?: string
          ranking?: NonNullable<Json>
          user_id?: string
        }
        Relationships: []
      }
      paper_bot_positions: {
        Row: {
          amount_usd: number
          bot_id: string
          closed_at: string | null
          created_at: string
          entry_price_usd: number
          entry_tag: string
          exit_pending_at: string | null
          exit_reason: string | null
          fee_usd: number
          id: string
          liquidity_usd: number
          mint: string
          opened_at: string | null
          peak_price_usd: number
          price_impact_pct: number
          slippage_usd: number
          status: string
          stop_price_usd: number
          symbol: string
          tokens: number
          user_id: string
        }
        ComputedFields: never
        Insert: {
          amount_usd: number
          bot_id: string
          closed_at?: string | null
          created_at?: string
          entry_price_usd?: number
          entry_tag?: string
          exit_pending_at?: string | null
          exit_reason?: string | null
          fee_usd?: number
          id?: string
          liquidity_usd?: number
          mint: string
          opened_at?: string | null
          peak_price_usd?: number
          price_impact_pct?: number
          slippage_usd?: number
          status: string
          stop_price_usd?: number
          symbol: string
          tokens?: number
          user_id: string
        }
        Update: {
          amount_usd?: number
          bot_id?: string
          closed_at?: string | null
          created_at?: string
          entry_price_usd?: number
          entry_tag?: string
          exit_pending_at?: string | null
          exit_reason?: string | null
          fee_usd?: number
          id?: string
          liquidity_usd?: number
          mint?: string
          opened_at?: string | null
          peak_price_usd?: number
          price_impact_pct?: number
          slippage_usd?: number
          status?: string
          stop_price_usd?: number
          symbol?: string
          tokens?: number
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "paper_bot_positions_bot_id_fkey"
            columns: ["bot_id"]
            isOneToOne: false
            referencedRelation: "paper_bots"
            referencedColumns: ["id"]
          },
        ]
      }
      paper_bot_snapshots: {
        Row: {
          bot_id: string
          created_at: string
          equity_usd: number
          id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          bot_id: string
          created_at?: string
          equity_usd: number
          id?: string
          user_id: string
        }
        Update: {
          bot_id?: string
          created_at?: string
          equity_usd?: number
          id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "paper_bot_snapshots_bot_id_fkey"
            columns: ["bot_id"]
            isOneToOne: false
            referencedRelation: "paper_bots"
            referencedColumns: ["id"]
          },
        ]
      }
      paper_bot_trades: {
        Row: {
          amount_usd: number
          bot_id: string
          closed_at: string
          entry_tag: string
          exit_reason: string
          fee_usd: number
          id: string
          mint: string
          opened_at: string
          pnl_usd: number
          position_id: string
          price_impact_pct: number
          proceeds_usd: number
          slippage_usd: number
          symbol: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          amount_usd: number
          bot_id: string
          closed_at: string
          entry_tag: string
          exit_reason: string
          fee_usd: number
          id?: string
          mint: string
          opened_at: string
          pnl_usd: number
          position_id: string
          price_impact_pct: number
          proceeds_usd: number
          slippage_usd: number
          symbol: string
          user_id: string
        }
        Update: {
          amount_usd?: number
          bot_id?: string
          closed_at?: string
          entry_tag?: string
          exit_reason?: string
          fee_usd?: number
          id?: string
          mint?: string
          opened_at?: string
          pnl_usd?: number
          position_id?: string
          price_impact_pct?: number
          proceeds_usd?: number
          slippage_usd?: number
          symbol?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "paper_bot_trades_bot_id_fkey"
            columns: ["bot_id"]
            isOneToOne: false
            referencedRelation: "paper_bots"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "paper_bot_trades_position_id_fkey"
            columns: ["position_id"]
            isOneToOne: true
            referencedRelation: "paper_bot_positions"
            referencedColumns: ["id"]
          },
        ]
      }
      paper_bots: {
        Row: {
          created_at: string
          generation: number
          id: string
          name: string
          params: NonNullable<Json>
          parent_ids: string[]
          retired_at: string | null
          role: string
          status: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          generation?: number
          id?: string
          name: string
          params: NonNullable<Json>
          parent_ids?: string[]
          retired_at?: string | null
          role: string
          status?: string
          user_id: string
        }
        Update: {
          created_at?: string
          generation?: number
          id?: string
          name?: string
          params?: NonNullable<Json>
          parent_ids?: string[]
          retired_at?: string | null
          role?: string
          status?: string
          user_id?: string
        }
        Relationships: []
      }
      portfolio_decisions: {
        Row: {
          allocation_pct: number
          approved: boolean
          components: NonNullable<Json>
          created_at: string
          health_score: number | null
          id: string
          notes: NonNullable<Json>
          portfolio_mode: string
          regime: string | null
          reject_reason: string | null
          risk_pct: number
          score: number
          side: string
          signal_id: string | null
          stage: string
          strategy_id: string | null
          symbol: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          allocation_pct?: number
          approved?: boolean
          components?: NonNullable<Json>
          created_at?: string
          health_score?: number | null
          id?: string
          notes?: NonNullable<Json>
          portfolio_mode?: string
          regime?: string | null
          reject_reason?: string | null
          risk_pct?: number
          score?: number
          side: string
          signal_id?: string | null
          stage?: string
          strategy_id?: string | null
          symbol: string
          user_id: string
        }
        Update: {
          allocation_pct?: number
          approved?: boolean
          components?: NonNullable<Json>
          created_at?: string
          health_score?: number | null
          id?: string
          notes?: NonNullable<Json>
          portfolio_mode?: string
          regime?: string | null
          reject_reason?: string | null
          risk_pct?: number
          score?: number
          side?: string
          signal_id?: string | null
          stage?: string
          strategy_id?: string | null
          symbol?: string
          user_id?: string
        }
        Relationships: []
      }
      portfolio_health_snapshots: {
        Row: {
          capital_utilization: number
          correlation_score: number
          created_at: string
          detail: NonNullable<Json>
          diversification_score: number
          expected_drawdown: number
          expected_monthly_return: number
          health_score: number
          heat: number
          id: string
          portfolio_mode: string
          recovery_factor: number
          regime: string | null
          risk_concentration: number
          sector_exposure: NonNullable<Json>
          user_id: string
          volatility: number
          worst_case_projection: number
        }
        ComputedFields: never
        Insert: {
          capital_utilization?: number
          correlation_score?: number
          created_at?: string
          detail?: NonNullable<Json>
          diversification_score?: number
          expected_drawdown?: number
          expected_monthly_return?: number
          health_score?: number
          heat?: number
          id?: string
          portfolio_mode?: string
          recovery_factor?: number
          regime?: string | null
          risk_concentration?: number
          sector_exposure?: NonNullable<Json>
          user_id: string
          volatility?: number
          worst_case_projection?: number
        }
        Update: {
          capital_utilization?: number
          correlation_score?: number
          created_at?: string
          detail?: NonNullable<Json>
          diversification_score?: number
          expected_drawdown?: number
          expected_monthly_return?: number
          health_score?: number
          heat?: number
          id?: string
          portfolio_mode?: string
          recovery_factor?: number
          regime?: string | null
          risk_concentration?: number
          sector_exposure?: NonNullable<Json>
          user_id?: string
          volatility?: number
          worst_case_projection?: number
        }
        Relationships: []
      }
      positions: {
        Row: {
          account_id: string
          ai_confidence: number | null
          ai_reasoning: string | null
          ai_regime: string | null
          avg_entry: number
          break_even_moved: boolean
          broker_symbol: string | null
          closed_at: string | null
          commission: number
          connection_id: string | null
          duration_seconds: number | null
          entry_score: number | null
          exit_price: number | null
          exit_reason: string | null
          external_position_id: string | null
          filled_qty: number | null
          gross_pnl: number | null
          id: string
          opened_at: string
          original_qty: number | null
          partial_take_profit_pct: number | null
          qty: number
          realized_pnl: number | null
          side: string
          sl_tp_mode: string
          status: string
          stop_loss: number | null
          strategy_id: string | null
          swap: number
          symbol: string
          take_profit: number | null
          trade_grade: string | null
          trailing_activated_at: string | null
          trailing_high_water: number | null
          trailing_stop_pct: number | null
          used_margin: number | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          account_id: string
          ai_confidence?: number | null
          ai_reasoning?: string | null
          ai_regime?: string | null
          avg_entry: number
          break_even_moved?: boolean
          broker_symbol?: string | null
          closed_at?: string | null
          commission?: number
          connection_id?: string | null
          duration_seconds?: number | null
          entry_score?: number | null
          exit_price?: number | null
          exit_reason?: string | null
          external_position_id?: string | null
          filled_qty?: number | null
          gross_pnl?: number | null
          id?: string
          opened_at?: string
          original_qty?: number | null
          partial_take_profit_pct?: number | null
          qty: number
          realized_pnl?: number | null
          side: string
          sl_tp_mode?: string
          status?: string
          stop_loss?: number | null
          strategy_id?: string | null
          swap?: number
          symbol: string
          take_profit?: number | null
          trade_grade?: string | null
          trailing_activated_at?: string | null
          trailing_high_water?: number | null
          trailing_stop_pct?: number | null
          used_margin?: number | null
          user_id: string
        }
        Update: {
          account_id?: string
          ai_confidence?: number | null
          ai_reasoning?: string | null
          ai_regime?: string | null
          avg_entry?: number
          break_even_moved?: boolean
          broker_symbol?: string | null
          closed_at?: string | null
          commission?: number
          connection_id?: string | null
          duration_seconds?: number | null
          entry_score?: number | null
          exit_price?: number | null
          exit_reason?: string | null
          external_position_id?: string | null
          filled_qty?: number | null
          gross_pnl?: number | null
          id?: string
          opened_at?: string
          original_qty?: number | null
          partial_take_profit_pct?: number | null
          qty?: number
          realized_pnl?: number | null
          side?: string
          sl_tp_mode?: string
          status?: string
          stop_loss?: number | null
          strategy_id?: string | null
          swap?: number
          symbol?: string
          take_profit?: number | null
          trade_grade?: string | null
          trailing_activated_at?: string | null
          trailing_high_water?: number | null
          trailing_stop_pct?: number | null
          used_margin?: number | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "positions_account_id_fkey"
            columns: ["account_id"]
            isOneToOne: false
            referencedRelation: "paper_accounts"
            referencedColumns: ["id"]
          },
        ]
      }
      production_checklist_items: {
        Row: {
          id: string
          key: string
          note: string | null
          status: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          key: string
          note?: string | null
          status?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          id?: string
          key?: string
          note?: string | null
          status?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      profile_stats: {
        Row: {
          followers_count: number
          max_drawdown_pct: number
          sharpe: number
          total_return_pct: number
          trades_count: number
          updated_at: string
          user_id: string
          win_rate: number
        }
        ComputedFields: never
        Insert: {
          followers_count?: number
          max_drawdown_pct?: number
          sharpe?: number
          total_return_pct?: number
          trades_count?: number
          updated_at?: string
          user_id: string
          win_rate?: number
        }
        Update: {
          followers_count?: number
          max_drawdown_pct?: number
          sharpe?: number
          total_return_pct?: number
          trades_count?: number
          updated_at?: string
          user_id?: string
          win_rate?: number
        }
        Relationships: []
      }
      profiles: {
        Row: {
          autonomous_disclaimer_acked_at: string | null
          created_at: string
          deletion_requested_at: string | null
          display_name: string | null
          id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          autonomous_disclaimer_acked_at?: string | null
          created_at?: string
          deletion_requested_at?: string | null
          display_name?: string | null
          id: string
          updated_at?: string
        }
        Update: {
          autonomous_disclaimer_acked_at?: string | null
          created_at?: string
          deletion_requested_at?: string | null
          display_name?: string | null
          id?: string
          updated_at?: string
        }
        Relationships: []
      }
      public_profiles: {
        Row: {
          allow_copy: boolean
          avatar_url: string | null
          bio: string | null
          created_at: string
          display_name: string
          is_public: boolean
          updated_at: string
          user_id: string
          verified: boolean
        }
        ComputedFields: never
        Insert: {
          allow_copy?: boolean
          avatar_url?: string | null
          bio?: string | null
          created_at?: string
          display_name: string
          is_public?: boolean
          updated_at?: string
          user_id: string
          verified?: boolean
        }
        Update: {
          allow_copy?: boolean
          avatar_url?: string | null
          bio?: string | null
          created_at?: string
          display_name?: string
          is_public?: boolean
          updated_at?: string
          user_id?: string
          verified?: boolean
        }
        Relationships: []
      }
      readiness_snapshots: {
        Row: {
          blockers: NonNullable<Json>
          capital_tier: string
          category_scores: NonNullable<Json>
          created_at: string
          id: string
          metrics: NonNullable<Json>
          overall_score: number
          tier: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          blockers?: NonNullable<Json>
          capital_tier: string
          category_scores?: NonNullable<Json>
          created_at?: string
          id?: string
          metrics?: NonNullable<Json>
          overall_score: number
          tier: string
          user_id: string
        }
        Update: {
          blockers?: NonNullable<Json>
          capital_tier?: string
          category_scores?: NonNullable<Json>
          created_at?: string
          id?: string
          metrics?: NonNullable<Json>
          overall_score?: number
          tier?: string
          user_id?: string
        }
        Relationships: []
      }
      recommendation_audit: {
        Row: {
          action: string
          after_state: Json | null
          before_state: Json | null
          created_at: string
          id: string
          note: string | null
          recommendation_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          action: string
          after_state?: Json | null
          before_state?: Json | null
          created_at?: string
          id?: string
          note?: string | null
          recommendation_id: string
          user_id: string
        }
        Update: {
          action?: string
          after_state?: Json | null
          before_state?: Json | null
          created_at?: string
          id?: string
          note?: string | null
          recommendation_id?: string
          user_id?: string
        }
        Relationships: []
      }
      recovery_events: {
        Row: {
          created_at: string
          detail: NonNullable<Json>
          event_type: string
          id: string
          message: string
          severity: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          detail?: NonNullable<Json>
          event_type: string
          id?: string
          message: string
          severity?: string
          user_id: string
        }
        Update: {
          created_at?: string
          detail?: NonNullable<Json>
          event_type?: string
          id?: string
          message?: string
          severity?: string
          user_id?: string
        }
        Relationships: []
      }
      rejection_stage_stats: {
        Row: {
          count: number
          day: string
          stage: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          count?: number
          day?: string
          stage: string
          updated_at?: string
          user_id: string
        }
        Update: {
          count?: number
          day?: string
          stage?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      research_hypotheses: {
        Row: {
          created_at: string
          description: string | null
          dsl: NonNullable<Json>
          id: string
          interval: string
          last_metrics: Json | null
          last_run_at: string | null
          name: string
          status: string
          symbol: string
          tags: string[]
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          description?: string | null
          dsl: NonNullable<Json>
          id?: string
          interval?: string
          last_metrics?: Json | null
          last_run_at?: string | null
          name: string
          status?: string
          symbol: string
          tags?: string[]
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          description?: string | null
          dsl?: NonNullable<Json>
          id?: string
          interval?: string
          last_metrics?: Json | null
          last_run_at?: string | null
          name?: string
          status?: string
          symbol?: string
          tags?: string[]
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      risk_acknowledgments: {
        Row: {
          acknowledged_at: string
          id: string
          kind: string
          text_hash: string | null
          user_id: string
          version: string
        }
        ComputedFields: never
        Insert: {
          acknowledged_at?: string
          id?: string
          kind: string
          text_hash?: string | null
          user_id: string
          version: string
        }
        Update: {
          acknowledged_at?: string
          id?: string
          kind?: string
          text_hash?: string | null
          user_id?: string
          version?: string
        }
        Relationships: []
      }
      risk_snapshots: {
        Row: {
          captured_at: string
          cvar_95_pct: number
          equity: number
          id: string
          max_correlation: number
          open_positions: number
          portfolio_heat_pct: number
          portfolio_vol_pct: number
          risk_score: number
          user_id: string
          var_95_pct: number
        }
        ComputedFields: never
        Insert: {
          captured_at?: string
          cvar_95_pct?: number
          equity: number
          id?: string
          max_correlation?: number
          open_positions?: number
          portfolio_heat_pct?: number
          portfolio_vol_pct?: number
          risk_score?: number
          user_id: string
          var_95_pct?: number
        }
        Update: {
          captured_at?: string
          cvar_95_pct?: number
          equity?: number
          id?: string
          max_correlation?: number
          open_positions?: number
          portfolio_heat_pct?: number
          portfolio_vol_pct?: number
          risk_score?: number
          user_id?: string
          var_95_pct?: number
        }
        Relationships: []
      }
      shadow_trades: {
        Row: {
          close_price: number | null
          close_ts: string | null
          confidence: number
          created_at: string
          entry_price: number
          entry_ts: string
          exit_reason: string | null
          features: NonNullable<Json>
          id: string
          indicators: NonNullable<Json>
          latency_ms: number
          market_regime: string | null
          mode: string
          model_version: string | null
          pnl: number | null
          pnl_pct: number | null
          qty: number
          r_multiple: number | null
          side: string
          slippage: number
          spread: number
          status: string
          stop_loss: number
          strategy_id: string | null
          symbol: string
          take_profit: number
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          close_price?: number | null
          close_ts?: string | null
          confidence: number
          created_at?: string
          entry_price: number
          entry_ts?: string
          exit_reason?: string | null
          features?: NonNullable<Json>
          id?: string
          indicators?: NonNullable<Json>
          latency_ms?: number
          market_regime?: string | null
          mode?: string
          model_version?: string | null
          pnl?: number | null
          pnl_pct?: number | null
          qty: number
          r_multiple?: number | null
          side: string
          slippage?: number
          spread?: number
          status?: string
          stop_loss: number
          strategy_id?: string | null
          symbol: string
          take_profit: number
          updated_at?: string
          user_id: string
        }
        Update: {
          close_price?: number | null
          close_ts?: string | null
          confidence?: number
          created_at?: string
          entry_price?: number
          entry_ts?: string
          exit_reason?: string | null
          features?: NonNullable<Json>
          id?: string
          indicators?: NonNullable<Json>
          latency_ms?: number
          market_regime?: string | null
          mode?: string
          model_version?: string | null
          pnl?: number | null
          pnl_pct?: number | null
          qty?: number
          r_multiple?: number | null
          side?: string
          slippage?: number
          spread?: number
          status?: string
          stop_loss?: number
          strategy_id?: string | null
          symbol?: string
          take_profit?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "shadow_trades_strategy_id_fkey"
            columns: ["strategy_id"]
            isOneToOne: false
            referencedRelation: "strategies"
            referencedColumns: ["id"]
          },
        ]
      }
      signals: {
        Row: {
          confidence: number
          contributions: NonNullable<Json>
          created_at: string
          data_source: string
          entry: number
          evaluated_at: string | null
          expires_at: string | null
          id: string
          indicators: NonNullable<Json>
          is_synthetic: boolean
          market_regime: string | null
          outcome_pnl_pct: number | null
          outcome_status: string | null
          qty: number
          reasoning: string
          resolved_at: string | null
          risk_factors: NonNullable<Json>
          risk_level: string
          risk_reward: number | null
          side: string
          status: string
          stop_loss: number
          symbol: string
          take_profit: number
          time_horizon: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          confidence: number
          contributions?: NonNullable<Json>
          created_at?: string
          data_source?: string
          entry: number
          evaluated_at?: string | null
          expires_at?: string | null
          id?: string
          indicators?: NonNullable<Json>
          is_synthetic?: boolean
          market_regime?: string | null
          outcome_pnl_pct?: number | null
          outcome_status?: string | null
          qty: number
          reasoning: string
          resolved_at?: string | null
          risk_factors?: NonNullable<Json>
          risk_level?: string
          risk_reward?: number | null
          side: string
          status?: string
          stop_loss: number
          symbol: string
          take_profit: number
          time_horizon?: string
          user_id: string
        }
        Update: {
          confidence?: number
          contributions?: NonNullable<Json>
          created_at?: string
          data_source?: string
          entry?: number
          evaluated_at?: string | null
          expires_at?: string | null
          id?: string
          indicators?: NonNullable<Json>
          is_synthetic?: boolean
          market_regime?: string | null
          outcome_pnl_pct?: number | null
          outcome_status?: string | null
          qty?: number
          reasoning?: string
          resolved_at?: string | null
          risk_factors?: NonNullable<Json>
          risk_level?: string
          risk_reward?: number | null
          side?: string
          status?: string
          stop_loss?: number
          symbol?: string
          take_profit?: number
          time_horizon?: string
          user_id?: string
        }
        Relationships: []
      }
      state_snapshots: {
        Row: {
          captured_at: string
          id: string
          kind: string
          payload: NonNullable<Json>
          user_id: string
        }
        ComputedFields: never
        Insert: {
          captured_at?: string
          id?: string
          kind: string
          payload: NonNullable<Json>
          user_id: string
        }
        Update: {
          captured_at?: string
          id?: string
          kind?: string
          payload?: NonNullable<Json>
          user_id?: string
        }
        Relationships: []
      }
      strategies: {
        Row: {
          allocation_risk_pct: number
          capital_allocation_pct: number
          consecutive_losses: number
          created_at: string
          drift_at: string | null
          drift_detected: boolean
          health_notes: string | null
          health_status: string
          id: string
          interval: string
          is_active: boolean
          last_evaluated_at: string | null
          lifecycle_state: string
          model_version: string | null
          name: string
          notes: string | null
          params: NonNullable<Json>
          score: number
          state_changed_at: string
          state_reason: string | null
          strategy_type: string
          symbol: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          allocation_risk_pct?: number
          capital_allocation_pct?: number
          consecutive_losses?: number
          created_at?: string
          drift_at?: string | null
          drift_detected?: boolean
          health_notes?: string | null
          health_status?: string
          id?: string
          interval?: string
          is_active?: boolean
          last_evaluated_at?: string | null
          lifecycle_state?: string
          model_version?: string | null
          name: string
          notes?: string | null
          params?: NonNullable<Json>
          score?: number
          state_changed_at?: string
          state_reason?: string | null
          strategy_type?: string
          symbol: string
          updated_at?: string
          user_id: string
        }
        Update: {
          allocation_risk_pct?: number
          capital_allocation_pct?: number
          consecutive_losses?: number
          created_at?: string
          drift_at?: string | null
          drift_detected?: boolean
          health_notes?: string | null
          health_status?: string
          id?: string
          interval?: string
          is_active?: boolean
          last_evaluated_at?: string | null
          lifecycle_state?: string
          model_version?: string | null
          name?: string
          notes?: string | null
          params?: NonNullable<Json>
          score?: number
          state_changed_at?: string
          state_reason?: string | null
          strategy_type?: string
          symbol?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      strategy_health_scores: {
        Row: {
          classification: string
          created_at: string
          details: Json | null
          drawdown: number | null
          execution_quality: number | null
          id: string
          profitability: number | null
          recent_perf: number | null
          regime_fit: number | null
          sample_size: number | null
          score: number
          sharpe: number | null
          stability: number | null
          strategy_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          classification: string
          created_at?: string
          details?: Json | null
          drawdown?: number | null
          execution_quality?: number | null
          id?: string
          profitability?: number | null
          recent_perf?: number | null
          regime_fit?: number | null
          sample_size?: number | null
          score: number
          sharpe?: number | null
          stability?: number | null
          strategy_id: string
          user_id: string
        }
        Update: {
          classification?: string
          created_at?: string
          details?: Json | null
          drawdown?: number | null
          execution_quality?: number | null
          id?: string
          profitability?: number | null
          recent_perf?: number | null
          regime_fit?: number | null
          sample_size?: number | null
          score?: number
          sharpe?: number | null
          stability?: number | null
          strategy_id?: string
          user_id?: string
        }
        Relationships: []
      }
      strategy_lifecycle_events: {
        Row: {
          created_at: string
          from_state: string
          id: string
          metrics: NonNullable<Json>
          reason: string
          strategy_id: string | null
          to_state: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          from_state: string
          id?: string
          metrics?: NonNullable<Json>
          reason: string
          strategy_id?: string | null
          to_state: string
          user_id: string
        }
        Update: {
          created_at?: string
          from_state?: string
          id?: string
          metrics?: NonNullable<Json>
          reason?: string
          strategy_id?: string | null
          to_state?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "strategy_lifecycle_events_strategy_id_fkey"
            columns: ["strategy_id"]
            isOneToOne: false
            referencedRelation: "strategies"
            referencedColumns: ["id"]
          },
        ]
      }
      strategy_regime_stats: {
        Row: {
          created_at: string
          expectancy: number
          id: string
          profit_factor: number
          regime: string
          strategy_id: string
          trades: number
          updated_at: string
          user_id: string
          win_rate: number
          wins: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          expectancy?: number
          id?: string
          profit_factor?: number
          regime: string
          strategy_id: string
          trades?: number
          updated_at?: string
          user_id: string
          win_rate?: number
          wins?: number
        }
        Update: {
          created_at?: string
          expectancy?: number
          id?: string
          profit_factor?: number
          regime?: string
          strategy_id?: string
          trades?: number
          updated_at?: string
          user_id?: string
          win_rate?: number
          wins?: number
        }
        Relationships: [
          {
            foreignKeyName: "strategy_regime_stats_strategy_id_fkey"
            columns: ["strategy_id"]
            isOneToOne: false
            referencedRelation: "strategies"
            referencedColumns: ["id"]
          },
        ]
      }
      strategy_validation_runs: {
        Row: {
          created_at: string
          drift: NonNullable<Json>
          eligibility: NonNullable<Json>
          id: string
          regime_stats: NonNullable<Json>
          score: number
          state: string
          strategy_id: string
          user_id: string
          walk_forward: NonNullable<Json>
          windows: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          drift?: NonNullable<Json>
          eligibility?: NonNullable<Json>
          id?: string
          regime_stats?: NonNullable<Json>
          score?: number
          state: string
          strategy_id: string
          user_id: string
          walk_forward?: NonNullable<Json>
          windows?: NonNullable<Json>
        }
        Update: {
          created_at?: string
          drift?: NonNullable<Json>
          eligibility?: NonNullable<Json>
          id?: string
          regime_stats?: NonNullable<Json>
          score?: number
          state?: string
          strategy_id?: string
          user_id?: string
          walk_forward?: NonNullable<Json>
          windows?: NonNullable<Json>
        }
        Relationships: [
          {
            foreignKeyName: "strategy_validation_runs_strategy_id_fkey"
            columns: ["strategy_id"]
            isOneToOne: false
            referencedRelation: "strategies"
            referencedColumns: ["id"]
          },
        ]
      }
      strategy_weights: {
        Row: {
          created_at: string
          enabled: boolean
          expectancy: number | null
          id: string
          profit_factor: number | null
          sample_size: number
          strategy: string
          updated_at: string
          user_id: string
          weight: number
          win_rate: number | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          enabled?: boolean
          expectancy?: number | null
          id?: string
          profit_factor?: number | null
          sample_size?: number
          strategy: string
          updated_at?: string
          user_id: string
          weight?: number
          win_rate?: number | null
        }
        Update: {
          created_at?: string
          enabled?: boolean
          expectancy?: number | null
          id?: string
          profit_factor?: number | null
          sample_size?: number
          strategy?: string
          updated_at?: string
          user_id?: string
          weight?: number
          win_rate?: number | null
        }
        Relationships: []
      }
      system_heartbeats: {
        Row: {
          component: string
          detail: NonNullable<Json>
          id: string
          latency_ms: number | null
          observed_at: string
          status: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          component: string
          detail?: NonNullable<Json>
          id?: string
          latency_ms?: number | null
          observed_at?: string
          status?: string
          user_id: string
        }
        Update: {
          component?: string
          detail?: NonNullable<Json>
          id?: string
          latency_ms?: number | null
          observed_at?: string
          status?: string
          user_id?: string
        }
        Relationships: []
      }
      system_status: {
        Row: {
          degraded_since: string | null
          last_watchdog_at: string | null
          mode: string
          reason: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          degraded_since?: string | null
          last_watchdog_at?: string | null
          mode?: string
          reason?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          degraded_since?: string | null
          last_watchdog_at?: string | null
          mode?: string
          reason?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      trade_debates: {
        Row: {
          call_count: number
          committee_size: number
          created_at: string
          final_size: number
          id: string
          order_id: string | null
          position_id: string | null
          signal_id: string | null
          skip_reason: string | null
          status: string
          symbol: string
          transcripts: NonNullable<Json>
          user_id: string
          verdict: string
        }
        ComputedFields: never
        Insert: {
          call_count?: number
          committee_size: number
          created_at?: string
          final_size: number
          id?: string
          order_id?: string | null
          position_id?: string | null
          signal_id?: string | null
          skip_reason?: string | null
          status: string
          symbol: string
          transcripts?: NonNullable<Json>
          user_id: string
          verdict: string
        }
        Update: {
          call_count?: number
          committee_size?: number
          created_at?: string
          final_size?: number
          id?: string
          order_id?: string | null
          position_id?: string | null
          signal_id?: string | null
          skip_reason?: string | null
          status?: string
          symbol?: string
          transcripts?: NonNullable<Json>
          user_id?: string
          verdict?: string
        }
        Relationships: []
      }
      trade_journal: {
        Row: {
          actual_outcome: string | null
          ai_confidence: number | null
          attribution: NonNullable<Json>
          created_at: string
          duration_seconds: number | null
          entry_price: number | null
          entry_reason: string | null
          execution_latency_ms: number | null
          execution_quality_score: number | null
          exit_price: number | null
          exit_reason: string | null
          fees_total: number | null
          id: string
          indicators: Json | null
          lessons: string | null
          market_regime: string | null
          model_version: string | null
          position_id: string | null
          predicted_outcome: string | null
          qty: number | null
          realized_pnl: number | null
          side: string
          signal_id: string | null
          slippage_bps_avg: number | null
          strategy_id: string | null
          symbol: string
          user_id: string
          user_modifications: number
        }
        ComputedFields: never
        Insert: {
          actual_outcome?: string | null
          ai_confidence?: number | null
          attribution?: NonNullable<Json>
          created_at?: string
          duration_seconds?: number | null
          entry_price?: number | null
          entry_reason?: string | null
          execution_latency_ms?: number | null
          execution_quality_score?: number | null
          exit_price?: number | null
          exit_reason?: string | null
          fees_total?: number | null
          id?: string
          indicators?: Json | null
          lessons?: string | null
          market_regime?: string | null
          model_version?: string | null
          position_id?: string | null
          predicted_outcome?: string | null
          qty?: number | null
          realized_pnl?: number | null
          side: string
          signal_id?: string | null
          slippage_bps_avg?: number | null
          strategy_id?: string | null
          symbol: string
          user_id: string
          user_modifications?: number
        }
        Update: {
          actual_outcome?: string | null
          ai_confidence?: number | null
          attribution?: NonNullable<Json>
          created_at?: string
          duration_seconds?: number | null
          entry_price?: number | null
          entry_reason?: string | null
          execution_latency_ms?: number | null
          execution_quality_score?: number | null
          exit_price?: number | null
          exit_reason?: string | null
          fees_total?: number | null
          id?: string
          indicators?: Json | null
          lessons?: string | null
          market_regime?: string | null
          model_version?: string | null
          position_id?: string | null
          predicted_outcome?: string | null
          qty?: number | null
          realized_pnl?: number | null
          side?: string
          signal_id?: string | null
          slippage_bps_avg?: number | null
          strategy_id?: string | null
          symbol?: string
          user_id?: string
          user_modifications?: number
        }
        Relationships: [
          {
            foreignKeyName: "trade_journal_position_id_fkey"
            columns: ["position_id"]
            isOneToOne: false
            referencedRelation: "positions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "trade_journal_signal_id_fkey"
            columns: ["signal_id"]
            isOneToOne: false
            referencedRelation: "signals"
            referencedColumns: ["id"]
          },
        ]
      }
      trade_memory: {
        Row: {
          closed_at: string | null
          created_at: string
          decision_id: string | null
          entry_score: number | null
          entry_timing: string | null
          grade: string | null
          hold_seconds: number | null
          id: string
          indicators: NonNullable<Json>
          market_condition: NonNullable<Json>
          max_adverse_excursion: number | null
          max_favorable_excursion: number | null
          outcome: string | null
          position_id: string | null
          profit: number | null
          r_multiple: number | null
          regime: string | null
          session: string | null
          side: string
          symbol: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          closed_at?: string | null
          created_at?: string
          decision_id?: string | null
          entry_score?: number | null
          entry_timing?: string | null
          grade?: string | null
          hold_seconds?: number | null
          id?: string
          indicators?: NonNullable<Json>
          market_condition?: NonNullable<Json>
          max_adverse_excursion?: number | null
          max_favorable_excursion?: number | null
          outcome?: string | null
          position_id?: string | null
          profit?: number | null
          r_multiple?: number | null
          regime?: string | null
          session?: string | null
          side: string
          symbol: string
          user_id: string
        }
        Update: {
          closed_at?: string | null
          created_at?: string
          decision_id?: string | null
          entry_score?: number | null
          entry_timing?: string | null
          grade?: string | null
          hold_seconds?: number | null
          id?: string
          indicators?: NonNullable<Json>
          market_condition?: NonNullable<Json>
          max_adverse_excursion?: number | null
          max_favorable_excursion?: number | null
          outcome?: string | null
          position_id?: string | null
          profit?: number | null
          r_multiple?: number | null
          regime?: string | null
          session?: string | null
          side?: string
          symbol?: string
          user_id?: string
        }
        Relationships: []
      }
      trade_quality_scores: {
        Row: {
          ai_confidence: number
          created_at: string
          detail: NonNullable<Json>
          entry_timing: number
          execution_quality: number
          exit_timing: number
          grade: string
          id: string
          overall: number
          position_id: string | null
          psychology: number
          risk_quality: number
          size_quality: number
          strategy_id: string | null
          symbol: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          ai_confidence?: number
          created_at?: string
          detail?: NonNullable<Json>
          entry_timing?: number
          execution_quality?: number
          exit_timing?: number
          grade?: string
          id?: string
          overall?: number
          position_id?: string | null
          psychology?: number
          risk_quality?: number
          size_quality?: number
          strategy_id?: string | null
          symbol: string
          user_id: string
        }
        Update: {
          ai_confidence?: number
          created_at?: string
          detail?: NonNullable<Json>
          entry_timing?: number
          execution_quality?: number
          exit_timing?: number
          grade?: string
          id?: string
          overall?: number
          position_id?: string | null
          psychology?: number
          risk_quality?: number
          size_quality?: number
          strategy_id?: string | null
          symbol?: string
          user_id?: string
        }
        Relationships: []
      }
      trade_reviews: {
        Row: {
          ai_model: string | null
          confidence: number | null
          confidence_accuracy: string | null
          created_at: string
          failure_factors: string | null
          id: string
          journal_id: string | null
          lessons: string | null
          market_condition_change: string | null
          outcome: string | null
          realized_pnl: number | null
          regime: string | null
          risk_appropriateness: string | null
          strategy_id: string | null
          success_factors: string | null
          symbol: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          ai_model?: string | null
          confidence?: number | null
          confidence_accuracy?: string | null
          created_at?: string
          failure_factors?: string | null
          id?: string
          journal_id?: string | null
          lessons?: string | null
          market_condition_change?: string | null
          outcome?: string | null
          realized_pnl?: number | null
          regime?: string | null
          risk_appropriateness?: string | null
          strategy_id?: string | null
          success_factors?: string | null
          symbol?: string | null
          user_id: string
        }
        Update: {
          ai_model?: string | null
          confidence?: number | null
          confidence_accuracy?: string | null
          created_at?: string
          failure_factors?: string | null
          id?: string
          journal_id?: string | null
          lessons?: string | null
          market_condition_change?: string | null
          outcome?: string | null
          realized_pnl?: number | null
          regime?: string | null
          risk_appropriateness?: string | null
          strategy_id?: string | null
          success_factors?: string | null
          symbol?: string | null
          user_id?: string
        }
        Relationships: []
      }
      user_consents: {
        Row: {
          marketing_opt_in: boolean
          privacy_accepted_at: string | null
          privacy_version: string | null
          risk_accepted_at: string | null
          risk_version: string | null
          tos_accepted_at: string | null
          tos_version: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          marketing_opt_in?: boolean
          privacy_accepted_at?: string | null
          privacy_version?: string | null
          risk_accepted_at?: string | null
          risk_version?: string | null
          tos_accepted_at?: string | null
          tos_version?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          marketing_opt_in?: boolean
          privacy_accepted_at?: string | null
          privacy_version?: string | null
          risk_accepted_at?: string | null
          risk_version?: string | null
          tos_accepted_at?: string | null
          tos_version?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      user_roles: {
        Row: {
          created_at: string
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
      user_watchlists: {
        Row: {
          created_at: string
          enabled: boolean
          id: string
          instrument_id: string
          notes: string | null
          priority: number
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          enabled?: boolean
          id?: string
          instrument_id: string
          notes?: string | null
          priority?: number
          user_id: string
        }
        Update: {
          created_at?: string
          enabled?: boolean
          id?: string
          instrument_id?: string
          notes?: string | null
          priority?: number
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_watchlists_instrument_id_fkey"
            columns: ["instrument_id"]
            isOneToOne: false
            referencedRelation: "asset_universe"
            referencedColumns: ["id"]
          },
        ]
      }
      vault_deposits: {
        Row: {
          amount: number
          asset: string
          block_time: string | null
          confirmed_at: string
          created_at: string
          id: string
          signature: string
          slot: number | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          asset?: string
          block_time?: string | null
          confirmed_at?: string
          created_at?: string
          id?: string
          signature: string
          slot?: number | null
          user_id: string
        }
        Update: {
          amount?: number
          asset?: string
          block_time?: string | null
          confirmed_at?: string
          created_at?: string
          id?: string
          signature?: string
          slot?: number | null
          user_id?: string
        }
        Relationships: []
      }
      vault_destinations: {
        Row: {
          address: string
          created_at: string
          first_seen_at: string
          id: string
          unlocks_at: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          address: string
          created_at?: string
          first_seen_at?: string
          id?: string
          unlocks_at: string
          updated_at?: string
          user_id: string
        }
        Update: {
          address?: string
          created_at?: string
          first_seen_at?: string
          id?: string
          unlocks_at?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      vault_reservations: {
        Row: {
          amount_sol: number
          created_at: string
          expires_at: string
          id: string
          purpose: string
          reference: string | null
          released_at: string | null
          status: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          amount_sol: number
          created_at?: string
          expires_at?: string
          id?: string
          purpose?: string
          reference?: string | null
          released_at?: string | null
          status?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          amount_sol?: number
          created_at?: string
          expires_at?: string
          id?: string
          purpose?: string
          reference?: string | null
          released_at?: string | null
          status?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      vault_transactions: {
        Row: {
          amount: number
          asset: string
          created_at: string
          detail: NonNullable<Json>
          id: string
          kind: string
          signature: string | null
          status: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          asset?: string
          created_at?: string
          detail?: NonNullable<Json>
          id?: string
          kind: string
          signature?: string | null
          status?: string
          user_id: string
        }
        Update: {
          amount?: number
          asset?: string
          created_at?: string
          detail?: NonNullable<Json>
          id?: string
          kind?: string
          signature?: string | null
          status?: string
          user_id?: string
        }
        Relationships: []
      }
      vault_wallets: {
        Row: {
          created_at: string
          encrypted_secret: string
          public_key: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          encrypted_secret: string
          public_key: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          encrypted_secret?: string
          public_key?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      vault_withdrawal_policy: {
        Row: {
          created_at: string
          daily_limit_sol: number
          daily_limit_usdc: number
          new_address_cooldown_minutes: number
          pending_cooldown_minutes: number | null
          pending_daily_limit_sol: number | null
          pending_daily_limit_usdc: number | null
          pending_effective_at: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          daily_limit_sol?: number
          daily_limit_usdc?: number
          new_address_cooldown_minutes?: number
          pending_cooldown_minutes?: number | null
          pending_daily_limit_sol?: number | null
          pending_daily_limit_usdc?: number | null
          pending_effective_at?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          daily_limit_sol?: number
          daily_limit_usdc?: number
          new_address_cooldown_minutes?: number
          pending_cooldown_minutes?: number | null
          pending_daily_limit_sol?: number | null
          pending_daily_limit_usdc?: number | null
          pending_effective_at?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      vault_withdrawals: {
        Row: {
          amount: number
          asset: string
          attempts: number
          code_channel: string
          code_hash: string
          code_sent_to: string | null
          confirmed_at: string | null
          created_at: string
          destination: string
          error: string | null
          expires_at: string
          id: string
          signature: string | null
          status: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          asset?: string
          attempts?: number
          code_channel?: string
          code_hash: string
          code_sent_to?: string | null
          confirmed_at?: string | null
          created_at?: string
          destination: string
          error?: string | null
          expires_at: string
          id?: string
          signature?: string | null
          status?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          amount?: number
          asset?: string
          attempts?: number
          code_channel?: string
          code_hash?: string
          code_sent_to?: string | null
          confirmed_at?: string | null
          created_at?: string
          destination?: string
          error?: string | null
          expires_at?: string
          id?: string
          signature?: string | null
          status?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      webauthn_challenges: {
        Row: {
          challenge: string
          created_at: string
          expires_at: string
          id: string
          purpose: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          challenge: string
          created_at?: string
          expires_at?: string
          id?: string
          purpose?: string
          user_id: string
        }
        Update: {
          challenge?: string
          created_at?: string
          expires_at?: string
          id?: string
          purpose?: string
          user_id?: string
        }
        Relationships: []
      }
      webauthn_credentials: {
        Row: {
          backed_up: boolean
          counter: number
          created_at: string
          credential_id: string
          device_type: string
          id: string
          is_active: boolean
          last_used_at: string | null
          nickname: string | null
          public_key: string
          transports: string[]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          backed_up?: boolean
          counter?: number
          created_at?: string
          credential_id: string
          device_type?: string
          id?: string
          is_active?: boolean
          last_used_at?: string | null
          nickname?: string | null
          public_key: string
          transports?: string[]
          user_id: string
        }
        Update: {
          backed_up?: boolean
          counter?: number
          created_at?: string
          credential_id?: string
          device_type?: string
          id?: string
          is_active?: boolean
          last_used_at?: string | null
          nickname?: string | null
          public_key?: string
          transports?: string[]
          user_id?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      claim_allfather_live: {
        Args: {
          _amount: number
          _decision_id: string
          _father_id: string
          _mint: string
          _model_impact: number
          _params: Json
          _user_id: string
        }
        Returns: string
      }
      claim_vault_funds: {
        Args: {
          _amount: number
          _purpose?: string
          _reference?: string
          _spendable: number
          _user_id: string
        }
        Returns: {
          available: number
          granted: boolean
          id: string
          reserved: number
        }[]
      }
      commit_allfather_cycle: {
        Args: { _payload: Json; _revision: number; _user_id: string }
        Returns: boolean
      }
      commit_paper_cycle: {
        Args: { _payload: Json; _revision: number; _user_id: string }
        Returns: boolean
      }
      create_memecoin_scoring_version: {
        Args: {
          _approved_by: string
          _config: Json
          _rollback_from_version?: number
          _sample_size: number
          _suggestion_key: string
        }
        Returns: string
      }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      promote_paper_champion: {
        Args: { _bot_id: string; _user_id: string }
        Returns: undefined
      }
      release_vault_funds: {
        Args: { _reservation_id: string; _status?: string; _user_id: string }
        Returns: boolean
      }
      reset_paper_arena: { Args: { _user_id: string }; Returns: undefined }
      seed_paper_arena: { Args: { _user_id: string }; Returns: undefined }
      update_allfather_controls: {
        Args: {
          _confirmed: boolean
          _father_id: string
          _kill: boolean
          _limits: Json
          _mode: string
          _revision: number
          _user_id: string
        }
        Returns: boolean
      }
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
