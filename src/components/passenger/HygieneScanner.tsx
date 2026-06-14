'use client';

import { useState } from 'react';
import { QrCode, Loader2, CheckCircle2, Droplets, Camera } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useToast } from '@/hooks/use-toast';
import { hygieneMonitor } from '@/ai/flows/hygiene-monitor';
import { cn } from '@/lib/utils';

interface HygieneScannerProps {
  onClose: () => void;
  stationId: string;
}

export function HygieneScanner({ onClose, stationId }: HygieneScannerProps) {
  const [isScanning, setIsScanning] = useState(false);
  const [scanned, setScanned] = useState(false);
  const { toast } = useToast();

  const simulateScan = async () => {
    setIsScanning(true);
    // Simulate camera delay
    await new Promise(resolve => setTimeout(resolve, 1500));

    try {
      const result = await hygieneMonitor({
        qrData: {
          coachNumber: "B3-42",
          facilityType: "TOILET",
          stationId: stationId
        },
        lastCleaned: new Date(Date.now() - 4 * 60 * 60 * 1000).toISOString() // 4 hours ago
      });

      setScanned(true);
      if (result.taskCreated) {
        toast({
          title: "Hygiene Alert Triggered",
          description: "Staff has been dispatched to Coach B3-42. Thank you for reporting.",
          variant: "default",
        });
      }
      
      setTimeout(onClose, 2500);
    } catch (e) {
      toast({ title: "Scan Failed", variant: "destructive" });
      setIsScanning(false);
    }
  };

  return (
    <div className="p-8 flex flex-col items-center justify-center h-full space-y-8 bg-white">
      {!scanned ? (
        <>
          <div className="w-20 h-20 bg-status-safe/10 rounded-full flex items-center justify-center text-status-safe">
            <QrCode className="w-10 h-10" />
          </div>
          <div className="text-center space-y-2">
            <h2 className="text-2xl font-headline font-bold text-ir-navy">Facility QR Monitor</h2>
            <p className="text-sm text-muted-foreground px-4">Point your camera at the QR code on the coach or toilet wall to verify hygiene status.</p>
          </div>
          <div className="relative w-64 h-64 border-4 border-dashed border-slate-200 rounded-3xl flex items-center justify-center overflow-hidden">
            {isScanning ? (
              <div className="flex flex-col items-center gap-4">
                <Loader2 className="w-10 h-10 animate-spin text-ir-navy" />
                <p className="text-[10px] font-bold uppercase tracking-widest text-ir-navy">Decoding QR...</p>
              </div>
            ) : (
              <div className="absolute inset-0 bg-slate-50 flex items-center justify-center">
                 <Camera className="w-12 h-12 text-slate-200" />
              </div>
            )}
            <div className="absolute top-0 left-0 w-full h-1 bg-status-safe animate-scan-line"></div>
          </div>
          <Button 
            className="w-full h-14 bg-ir-navy text-white rounded-2xl font-bold"
            onClick={simulateScan}
            disabled={isScanning}
          >
            {isScanning ? "PROCESSING..." : "START SCANNER"}
          </Button>
        </>
      ) : (
        <div className="text-center space-y-6 animate-in zoom-in duration-500">
          <div className="w-24 h-24 bg-status-safe rounded-full flex items-center justify-center mx-auto text-white shadow-xl">
            <CheckCircle2 className="w-14 h-14" />
          </div>
          <div className="space-y-2">
            <h3 className="text-2xl font-headline font-bold text-ir-navy">Status: Actioned</h3>
            <p className="text-sm text-muted-foreground">AI has detected cleaning is overdue. A task has been assigned to the platform maintenance unit.</p>
          </div>
        </div>
      )}
    </div>
  );
}
