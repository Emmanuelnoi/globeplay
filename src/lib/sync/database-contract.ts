/** Superseded receipt-ledger proposal contract; not the live shared database schema. */
export type Json =
  | null
  | boolean
  | number
  | string
  | Json[]
  | { [key: string]: Json | undefined };
export type ProgressEventRow = {
  owner_id: string;
  idempotency_key: string;
  entity: string;
  entity_id: string;
  schema_version: number;
  payload: Json;
  created_at: string;
};
export type CloudDatabase = {
  public: {
    Tables: {
      globeplay_next_progress_events: {
        Row: ProgressEventRow;
        Insert: Omit<ProgressEventRow, "created_at">;
        Update: never;
        Relationships: [];
      };
    };
    Views: Record<string, never>;
    Functions: Record<string, never>;
    Enums: Record<string, never>;
    CompositeTypes: Record<string, never>;
  };
};
