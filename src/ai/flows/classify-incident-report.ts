'use server';
/**
 * @fileOverview This file defines a Genkit flow for classifying passenger incident reports using AI.
 * Enhanced to trigger auto-escalation for critical issues.
 */

import {ai} from '@/ai/genkit';
import {z} from 'genkit';
import { autoEscalate } from './auto-escalate';

const IncidentTypeSchema = z.enum([
  'CROWD',
  'SAFETY',
  'HYGIENE',
  'INFRASTRUCTURE',
  'MEDICAL',
  'INFORMATION',
  'THEFT',
  'LOST_FOUND'
]);

const ClassifyIncidentReportInputSchema = z.object({
  description: z.string().describe('A detailed description of the incident reported by the passenger.'),
  photoUrl: z
    .string()
    .optional()
    .describe(
      "An optional photo of the incident, as a data URI."
    ),
  stationId: z.string().optional().default('NDLS'),
  platformId: z.string().optional().default('NDLS_PF_14')
});
export type ClassifyIncidentReportInput = z.infer<typeof ClassifyIncidentReportInputSchema>;

const ClassifyIncidentReportOutputSchema = z.object({
  category: IncidentTypeSchema.describe('The determined classification of the incident.'),
  subtype: z.string().describe('A specific subtype for the incident (e.g., "pickpocketing", "overcrowding").'),
  severity: z.enum(['low', 'medium', 'high', 'critical']).describe('The assessed severity level.'),
  suggestedAction: z.string().describe('Recommended action for station staff or RPF.'),
  estimatedResolutionMinutes: z.number().int().describe('Estimated time to resolve this issue in minutes.'),
  requiresRPF: z.boolean().describe('Whether this incident requires RPF intervention.'),
});
export type ClassifyIncidentReportOutput = z.infer<typeof ClassifyIncidentReportOutputSchema>;

const classifyIncidentReportPrompt = ai.definePrompt({
  name: 'classifyIncidentReportPrompt',
  input: {schema: ClassifyIncidentReportInputSchema},
  output: {schema: ClassifyIncidentReportOutputSchema},
  prompt: `You are an expert railway safety dispatcher for Indian Railways. 
Analyze the following passenger report and determine the category, subtype, and severity.

Categories:
- CROWD: Overcrowding, stampede risk.
- SAFETY: Harassment (women/child safety), theft, suspicious items, accidents.
- HYGIENE: Dirty toilets, pests, water issues, garbage.
- INFRASTRUCTURE: Broken lifts, escalators, damaged platforms.
- MEDICAL: Health emergencies.
- INFORMATION: Announcement errors, confusion, PNR issues.

Description: {{{description}}}
{{#if photoUrl}}Photo: {{media url=photoUrl}}{{/if}}

Provide your assessment in strict JSON format. Ensure 'requiresRPF' is true for any 'SAFETY' category (like harassment) or 'critical' severity.`,
});

const classifyIncidentReportFlow = ai.defineFlow(
  {
    name: 'classifyIncidentReportFlow',
    inputSchema: ClassifyIncidentReportInputSchema,
    outputSchema: ClassifyIncidentReportOutputSchema,
  },
  async input => {
    const {output} = await classifyIncidentReportPrompt(input);
    if (!output) {
      throw new Error('AI failed to classify the incident report.');
    }

    // Trigger auto-escalation for critical or RPF-required issues
    if (output.requiresRPF || output.severity === 'critical') {
      autoEscalate({
        riskScore: output.severity === 'critical' ? 95 : 85,
        platformId: input.platformId!,
        stationId: input.stationId!,
        factors: [output.category, output.subtype],
        assessment: output.suggestedAction
      });
    }

    return output;
  }
);

export async function classifyIncidentReport(
  input: ClassifyIncidentReportInput
): Promise<ClassifyIncidentReportOutput> {
  return classifyIncidentReportFlow(input);
}
