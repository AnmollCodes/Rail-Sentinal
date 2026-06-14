<div align="center">
  <img src="https://upload.wikimedia.org/wikipedia/en/thumb/4/45/IRCTC_Logo.svg/1200px-IRCTC_Logo.svg.png" alt="IR Logo" width="100" />
  <h1>🛡️ RailSentinel</h1>
  <p><strong>Proactive AI-powered passenger safety and station risk management for Indian Railways.</strong></p>
  
  <p>
    <a href="#the-problem">The Problem</a> •
    <a href="#key-features">Features</a> •
    <a href="#tech-stack">Tech Stack</a> •
    <a href="#getting-started">Getting Started</a> •
    <a href="#demo-scenarios-hackathon">Demo Guide</a>
  </p>
</div>

---

## 🛑 The Problem

Indian Railways manages over 24 million passengers daily. When crises occur—be it deadly platform crowd surges (like NDLS Feb 2025), harassment requiring immediate response, or severe hygiene neglect—current systems like *Rail Madad* are inherently **reactive**. They rely on passengers filing text complaints, manual sorting, and slow dispatch, resulting in 30-45 minute SLAs that are often fatal in emergencies.

## 🚀 The RailSentinel Solution

**RailSentinel** flips the paradigm from reactive to **proactive**. Built for the *FAR AWAY Hackathon*, this system introduces an autonomous Agentic AI layer (powered by Google Genkit) that constantly analyzes station data to predict risks *before* they escalate, and bypasses manual dispatchers during emergencies to directly route tasks to the nearest available responder via GPS.

---

## ✨ Key Features

### 1. Agentic AI Risk Prediction & Auto-Escalation
- Continuously monitors live train delays, crowd density, and historical incident patterns.
- AI calculates a composite risk score (0-100) per platform.
- **Auto-Escalates** to Station Masters 22 minutes *before* a deadly crowd crush can occur.

### 2. Passenger Safety Mode (Women & Elderly Fast-Track)
- One-tap activation initiates live 25m-precision GPS tracking and shares a 6-digit secure buddy code.
- SOS instantly routes to the nearest on-duty **female RPF officer** via Haversine distance, bypassing manual dispatch and reducing response SLAs from 30 mins to under 5 mins.

### 3. Smart Accessibility Planner
- Dynamic routing for Divyang (differently-abled) passengers.
- Live integration with station lift/escalator statuses. If a lift breaks, the app automatically maps an alternative route.
- 3-Minute SLA wheelchair assistance requests.

### 4. Guardian Hub (Community Gamification)
- Rewards passengers with points for valid safety/hygiene reports.
- Automated AI validation of reports prevents spam.
- Integrated IRCTC mock-voucher redemption and anonymized station leaderboards.

### 5. Zonal Minister Strategic Analytics
- High-level dashboards comparing station KPIs (Incidents prevented, average SLA, hygiene compliance).
- **Policy Insights Widget**: Gemini AI reads 7 days of aggregate station data and drafts a professional executive brief outlining risk factors for tomorrow.

---

## 🛠️ Tech Stack

- **Frontend & Routing**: [Next.js 15 (App Router)](https://nextjs.org/)
- **UI & Styling**: [Tailwind CSS](https://tailwindcss.com/), [shadcn/ui](https://ui.shadcn.com/), Lucide Icons
- **Mapping**: Leaflet.js & OpenStreetMap
- **Data Visualisation**: Recharts
- **Agentic AI**: [Google Genkit](https://firebase.google.com/docs/genkit) & Gemini 1.5
- **Backend & Database**: Firebase Firestore, Server Actions
- **Performance**: Full PWA implementation, Service Workers, aggressive offline caching.

---

## 💻 Getting Started

### Prerequisites
- Node.js 18.x or later
- Firebase project configured

### Installation
1. Clone the repository:
   ```bash
   git clone https://github.com/AnmollCodes/Rail-Sentinal.git
   cd Rail-Sentinal
   ```
2. Install dependencies:
   ```bash
   npm install
   ```
3. Set up your environment variables:
   Create a `.env.local` file and add your Google Application Credentials and Gemini API Key:
   ```env
   GOOGLE_APPLICATION_CREDENTIALS=/path/to/your/firebase-adminsdk.json
   GEMINI_API_KEY=your_gemini_key_here
   ```
4. Run the development server:
   ```bash
   npm run dev
   ```

---

## 🎭 Demo Scenarios (Hackathon)

For presentation purposes, RailSentinel includes a hidden **Demo Control Panel** to simulate live crises. 

**To open the Demo Panel:** Press `Shift + D` anywhere in the app.

1. **Crowd Surge (NDLS PF-14)**: Spikes density to 92% and triggers the AI prediction flow to showcase a 22-minute early warning capability.
2. **Harassment SOS**: Injects a critical safety report and demonstrates the immediate GPS routing to a female responder, drastically cutting SLA times.
3. **Hygiene QR Scan**: Simulates scanning a dirty coach. The AI checks the 3-hour limit, realizes it's breached, and dispatches a cleaning task in 8 seconds.

---

<div align="center">
  <p>Built with ❤️ for the FAR AWAY Hackathon.</p>
</div>
