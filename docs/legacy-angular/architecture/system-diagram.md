# System Diagrams

Visual architecture diagrams showing system components, data flow, and component hierarchy.

---

## High-Level System Architecture

```mermaid
graph TB
    subgraph "Frontend (Angular 20)"
        A[Browser] --> B[App Component]
        B --> C[Globe Page]
        B --> D[Quiz Feature]
        B --> E[Bird Migration Feature]
        B --> F[Gamification Features]

        C --> G[Globe Scene Service]
        C --> H[Globe Interaction Service]
        C --> I[Country Selection Service]

        D --> J[Quiz State Service]
        D --> K[Question Generator]

        E --> L[Migration Visualization]
        E --> M[GBIF Adapter]

        F --> N[Achievements Service]
        F --> O[Leaderboard Service]
    end

    subgraph "Data Layer"
        P[IndexedDB] <--> Q[Local Storage Services]
        Q <--> R[Cloud Sync Service]
        R <--> S[Supabase Service]
    end

    subgraph "Backend (Supabase)"
        S --> T[PostgreSQL Database]
        S --> U[Authentication]
        S --> V[Row Level Security]
        S --> W[Real-time Subscriptions]
    end

    subgraph "External APIs"
        X[GBIF API] --> M
        Y[World Bank API] --> Z[Country Data Service]
        AA[REST Countries API] --> Z
    end

    T --> AB[(8 Tables)]
    AB --> AC[Profiles]
    AB --> AD[Quiz Sessions]
    AB --> AE[User Stats]
    AB --> AF[Achievements]
    AB --> AG[Leaderboards]
    AB --> AH[Country Discoveries]
```

---

## Component Hierarchy

```mermaid
graph TD
    A[App Component] --> B[Globe Component]
    A --> C[Sidebar]
    A --> D[Sign-In Modal]
    A --> E[Sign-Up Prompt Modal]
    A --> F[Profile Dropdown]

    B --> G[Country Tooltip]
    B --> H[Country Search]
    B --> I[Comparison Card]

    C --> J[Quiz Hub]
    C --> K[Migration Hub]
    C --> L[Achievements Gallery]
    C --> M[Leaderboard]

    J --> N[Quiz HUD]
    J --> O[Results Panel]
    J --> P[Stats Panel]

    K --> Q[Species Search]
    K --> R[Timeline Scrubber]
    K --> S[Playback Controls]
    K --> T[Migration Info Card]
```

---

## Data Flow Architecture

```mermaid
graph LR
    A[User Action] --> B[Local State Update]
    B --> C[IndexedDB Write]
    C --> D{User Authenticated?}
    D -->|Yes| E[Debounced Cloud Sync]
    D -->|No| F[Local Only]
    E --> G[Supabase Upload]
    G --> H[Update Sync Status]
```

---

## Service Dependencies

```mermaid
graph TD
    subgraph "Core Services"
        A[SupabaseService]
        B[LoggerService]
        C[GlobalErrorHandler]
    end

    subgraph "Feature Services"
        D[CloudSyncService] --> A
        E[UserStatsService] --> D
        F[AchievementsService] --> E
        G[LeaderboardService] --> A
    end

    subgraph "Globe Services"
        H[GlobeSceneService] --> B
        H --> C
        I[GlobeInteractionService] --> H
        J[CountrySelectionService] --> I
    end

    subgraph "Quiz Services"
        K[QuizStateService] --> E
        K --> F
        L[QuestionGeneratorService] --> K
    end
```

---

## Caching Strategy

```mermaid
graph TB
    subgraph "Cache Layers"
        A[Memory Cache<br/>Hot data, active session]
        B[IndexedDB<br/>Persistent, 7-day TTL]
        C[Service Worker<br/>Static assets]
        D[Supabase<br/>Cloud storage]
    end

    A --> B --> C --> D
```

---

## Authentication Flow

```mermaid
sequenceDiagram
    participant U as User
    participant A as App
    participant S as Supabase Auth
    participant D as Database

    U->>A: Click Sign In
    A->>S: signInWithPassword(email, password)
    S-->>A: Session token
    A->>D: Fetch user profile
    D-->>A: Profile data
    A->>A: Initialize cloud sync
    A-->>U: Logged in, sync started
```

---

**Related:** [Overview](./overview.md) | [State Management](./state-management.md) | [Services](./services.md)
