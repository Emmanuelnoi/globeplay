import type { z } from "zod";
import type {
  sharedDiscoveryRowSchema,
  sharedProfileRowSchema,
  sharedQuizRowSchema,
} from "./shared-records";

// Hand-authored from Angular's repository/schema, not generated from the live DB.
type ReadTable<T> = { Row: T; Insert: never; Update: never; Relationships: [] };
export type SharedDatabase = {
  public: {
    Tables: {
      quiz_sessions: ReadTable<z.infer<typeof sharedQuizRowSchema>>;
      country_discoveries: ReadTable<z.infer<typeof sharedDiscoveryRowSchema>>;
      profiles: ReadTable<z.infer<typeof sharedProfileRowSchema>>;
    };
    Views: Record<string, never>;
    Functions: Record<string, never>;
    Enums: Record<string, never>;
    CompositeTypes: Record<string, never>;
  };
};
