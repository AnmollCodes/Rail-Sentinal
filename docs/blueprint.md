# **App Name**: RailSentinel

## Core Features:

- Smart Incident Categorization tool: Uses Gemini 1.5 Flash to classify passenger reports into categories like medical or security and autonomously assigns severity scores. AI-generated results are identified via specific ai-purple badges.
- Predictive Risk Analytics tool: Agentic system monitors station density and train delays to predict overcrowding. It utilizes a risk score gauge that animates between severity states based on real-time data.
- Real-time Multi-Station Heatmaps: Visualizes crowd density and station status across key hubs using Leaflet.js with platform-specific status chips (Safe, Warn, Critical) and real-time Firestore listeners.
- Secure Operational Datastore: Role-based Firestore implementation managing station health, platform loads, and audit logs with strict security rules for different railway staff levels.
- Escalated Multi-Role Dashboard: High-density operational interface for RPF and Station Masters featuring dark-mode layouts, Kanban task cards with SLA timers, and Recharts analytics.
- Passenger Safety Mode: PWA feature allowing users to share location and trigger SOS alerts via a specialized button with a 2-second circular progress indicator for activation.
- Automated Response Workflow: Triggers Cloud Functions to create maintenance tasks or security alerts based on AI-evaluated report data and predefined station SLAs.

## Style Guidelines:

- Dual-palette system: Dark dashboard uses ir-navy (#0B1F3A), ir-deep (#0F2744), and ir-panel (#172D4E). Light PWA uses surface-base (#F8FAFC) and surface-card (#FFFFFF). Semantic status colors are restricted to status-safe (#22C55E), status-warn (#F59E0B), and status-crit (#EF4444).
- Headlines and metrics use 'Space Grotesk' (600/700) with a risk score numerals at 48px. Body text uses 'Inter' at 14px. Monospace data like PNRs and SLA timers use 'JetBrains Mono' at 12px.
- Tabler Icons with a 1.5 outline stroke. Specific icons include ti-shield-check (safe), ti-alert-triangle (warn), and ti-flame (critical). No drop-shadows or glow effects permitted on icons.
- Institutional high-density layout using a strict 4px base spacing unit. Staff dashboard features a 240px sidebar, while the Passenger PWA prioritizes a 55% height map view with bottom-sheet reporting tools. No glassmorphism or decorative gradients.
- Functional animations only: CSS pulse reserved exclusively for critical status chips; 800ms numeric transitions for risk scores; and 300ms cubic-bezier bottom-sheet entries.