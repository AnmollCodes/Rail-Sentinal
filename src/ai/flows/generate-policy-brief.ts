'use server';
/**
 * @fileOverview Genkit flow for generating national policy insights for IR Officials.
 */

import { ai } from '@/ai/genkit';
import { z } from 'genkit';
import { initializeFirebase } from '@/lib/firebaseServer';
import { collection, query, getDocs, limit, orderBy } from 'firebase/firestore';

const GeneratePolicyBriefInputSchema = z.object({
  days: z.number().default(7),
});

const PolicyBriefOutputSchema = z.object({
  executiveSummary: z.string(),
  topRiskPatterns: z.array(z.string()),
  recommendedPolicyActions: z.array(z.string()),
  predictedRisk: z.string(),
});
export type PolicyBriefOutput = z.infer<typeof PolicyBriefOutputSchema>;

const policyBriefPrompt = ai.definePrompt({
  name: 'policyBriefPrompt',
  input: { schema: z.object({ reports: z.array(z.any()), tasks: z.array(z.any()) }) },
  output: { schema: PolicyBriefOutputSchema },
  prompt: `You are a strategic analyst for the Ministry of Railways, India. 
Analyze the following station safety data from the last 7 days:

Reports: {{reports.length}}
Tasks: {{tasks.length}}

Write a 200-word executive summary for the Railway Minister. 
Identify the top 3 risk patterns, suggest 2 policy actions (e.g., resource reallocation, infrastructure upgrades), and predict 1 major risk for the next 7 days.
Be specific about stations (NDLS, CSTM, MAS) and platforms where possible.`,
});

export async function generatePolicyBrief(input: { days: number }): Promise<PolicyBriefOutput> {
  return generatePolicyBriefFlow(input);
}

const generatePolicyBriefFlow = ai.defineFlow(
  {
    name: 'generatePolicyBriefFlow',
    inputSchema: GeneratePolicyBriefInputSchema,
    outputSchema: PolicyBriefOutputSchema,
  },
  async (input) => {
    const { db } = initializeFirebase();
    
    // Fetch data for the period
    const reportsSnap = await getDocs(query(collection(db, 'reports'), orderBy('createdAt', 'desc'), limit(100)));
    const tasksSnap = await getDocs(query(collection(db, 'tasks'), limit(100)));

    const reports = reportsSnap.docs.map(d => d.data());
    const tasks = tasksSnap.docs.map(d => d.data());

    const { output } = await policyBriefPrompt({ reports, tasks });
    return output!;
  }
);
