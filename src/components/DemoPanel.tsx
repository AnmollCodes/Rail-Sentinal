'use client';
/**
 * Thin wrapper re-exported so layout.tsx can use the full DemoControlPanel
 * without a direct import that might cause SSR issues.
 */
import dynamic from 'next/dynamic';

const DemoControlPanel = dynamic(
  () => import('@/components/demo/DemoControlPanel').then(m => ({ default: m.DemoControlPanel })),
  { ssr: false }
);

export function DemoPanel() {
  return <DemoControlPanel />;
}
