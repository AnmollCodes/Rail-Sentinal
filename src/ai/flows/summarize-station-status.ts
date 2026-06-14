'use server';
/**
 * @fileOverview A Genkit flow for generating an executive summary of station status.
 */

import {ai} from '@/ai/genkit';
import {z} from 'genkit';

const SummarizeStationInputSchema = z.object({
  stationName: z.string(),
  activeReportsCount: z.number(),
  criticalAlertsCount: z.number(),
  platforms: z.array(z.object({
    number: z.number(),
    density: z.number(),
    risk: z.string(),
    trains: z.array(z.string())
  })),
});
export type SummarizeStationInput = z.infer<typeof SummarizeStationInputSchema>;

const SummarizeStationOutputSchema = z.object({
  summary: z.string().describe('A concise, professional executive summary for the Station Master.'),
  urgentAction: z.string().describe('The single most important action required immediately.'),
  riskOutlook: z.enum(['Improving', 'Stable', 'Deteriorating']).describe('The projected trend for the next hour.'),
});
export type SummarizeStationOutput = z.infer<typeof SummarizeStationOutputSchema>;

const summarizeStationPrompt = ai.definePrompt({
  name: 'summarizeStationPrompt',
  input: {schema: SummarizeStationInputSchema},
  output: {schema: SummarizeStationOutputSchema},
  prompt: `You are the RailSentinel AI Dispatcher for Indian Railways. 
Analyze the following real-time data for {{{stationName}}} and provide an executive intelligence briefing.

Data:
- Active Reports: {{{activeReportsCount}}}
- Critical Alerts: {{{criticalAlertsCount}}}
- Platform Status Matrix:
{{#each platforms}}
  - PF-{{this.number}}: {{this.density}}% load, Risk: {{this.risk}}. Trains: {{#each this.trains}}{{this}}, {{/each}}
{{/each}}

Identify bottlenecks, potential stampede risks, and hygiene issues. 
Provide a summary that sounds authoritative and professional.`,
});

const summarizeStationFlow = ai.defineFlow(
  {
    name: 'summarizeStationFlow',
    inputSchema: SummarizeStationInputSchema,
    outputSchema: SummarizeStationOutputSchema,
  },
  async input => {
    const {output} = await summarizeStationPrompt(input);
    if (!output) throw new Error('AI failed to generate station summary.');
    return output;
  }
);

export async function summarizeStationStatus(input: SummarizeStationInput): Promise<SummarizeStationOutput> {
  return summarizeStationFlow(input);
}
