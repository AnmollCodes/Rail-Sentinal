import { config } from 'dotenv';
config();

import '@/ai/flows/classify-incident-report.ts';
import '@/ai/flows/predict-station-risk.ts';
import '@/ai/flows/summarize-station-status.ts';
import '@/ai/flows/auto-escalate.ts';
import '@/ai/flows/generate-station-brief.ts';
import '@/ai/flows/hygiene-monitor.ts';
import '@/ai/flows/generate-policy-brief.ts';
