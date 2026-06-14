
'use client';

import { useState, useRef, useEffect } from "react";
import { 
  Camera, 
  Send, 
  CheckCircle2, 
  Loader2, 
  Users, 
  ShieldAlert, 
  Droplets, 
  Wrench, 
  HeartPulse, 
  Info, 
  AlertTriangle, 
  ChevronLeft,
  Mic,
  MicOff,
  X,
  MapPin,
  Search,
  PackageSearch
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { useToast } from "@/hooks/use-toast";
import { useFirestore, useUser } from "@/firebase";
import { doc, setDoc, serverTimestamp, increment, collection, addDoc, updateDoc } from "firebase/firestore";
import { cn } from "@/lib/utils";
import { classifyIncidentReport } from "@/ai/flows/classify-incident-report";

interface IncidentReportSheetProps {
  onClose: () => void;
}

const CATEGORIES = [
  { id: "CROWD", icon: Users, label: "Crowd", hindi: "भीड़", color: "bg-blue-500" },
  { id: "SAFETY", icon: ShieldAlert, label: "Safety", hindi: "सुरक्षा", color: "bg-red-600" },
  { id: "THEFT", icon: Search, label: "Theft", hindi: "चोरी", color: "bg-orange-600" },
  { id: "LOST_FOUND", icon: PackageSearch, label: "Lost/Found", hindi: "खोया/पाया", color: "bg-amber-600" },
  { id: "HYGIENE", icon: Droplets, label: "Hygiene", hindi: "स्वच्छता", color: "bg-green-600" },
  { id: "INFRASTRUCTURE", icon: Wrench, label: "Infrastructure", hindi: "बुनियादी ढांचा", color: "bg-indigo-600" },
  { id: "MEDICAL", icon: HeartPulse, label: "Medical", hindi: "चिकित्सा", color: "bg-rose-500" },
  { id: "INFORMATION", icon: Info, label: "Information", hindi: "जानकारी", color: "bg-slate-500" },
];

const SEVERITIES = [
  { id: "low", label: "LOW", color: "bg-status-safe" },
  { id: "medium", label: "MEDIUM", color: "bg-status-warn" },
  { id: "high", label: "HIGH", color: "bg-status-crit" },
  { id: "critical", label: "CRITICAL", color: "bg-[#3B0A0A]" },
];

export function IncidentReportSheet({ onClose }: IncidentReportSheetProps) {
  const db = useFirestore();
  const { user, profile } = useUser();
  const { toast } = useToast();

  const [step, setStep] = useState(1);
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
  const [severity, setSeverity] = useState("medium");
  const [description, setDescription] = useState("");
  const [pnr, setPnr] = useState("");
  const [itemDescription, setItemDescription] = useState("");
  const [lastSeenLocation, setLastSeenLocation] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [coords, setCoords] = useState<{ lat: number; lng: number } | null>(null);
  
  const [photo, setPhoto] = useState<string | null>(null);
  const [isRecording, setIsRecording] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    navigator.geolocation.getCurrentPosition(
      (pos) => setCoords({ lat: pos.coords.latitude, lng: pos.coords.longitude }),
      () => console.warn("Location denied"),
      { enableHighAccuracy: true }
    );
  }, []);

  const handlePhotoCapture = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => setPhoto(reader.result as string);
      reader.readAsDataURL(file);
    }
  };

  const simulateVoiceRecording = () => {
    setIsRecording(true);
    setTimeout(() => {
      setIsRecording(false);
      setDescription(prev => (prev ? prev + " " : "") + "Immediate assistance needed near the platform escalators. Crowd is building up rapidly.");
      toast({ title: "Voice Transcription Complete", description: "Your audio has been added to the description." });
    }, 2000);
  };

  const handleSubmit = async () => {
    if (!db || !user) return;
    setIsSubmitting(true);

    const reportId = `RPT_${Date.now()}`;
    const isWomensSafetyPriority = (selectedCategory === 'SAFETY' || selectedCategory === 'CROWD') && (profile as any)?.gender === 'female';

    try {
      const reportData = {
        reportId,
        type: selectedCategory,
        severity: severity,
        description,
        pnr: pnr || null,
        itemDescription: itemDescription || null,
        lastSeenLocation: lastSeenLocation || null,
        stationId: profile?.homeStation || "NDLS",
        platformId: "NDLS_PF_14", 
        status: "submitted",
        userId: user.uid,
        createdAt: serverTimestamp(),
        coordinates: coords,
        photoUrl: photo,
        isWomensSafetyPriority,
        timeline: [{ 
          status: 'Reported', 
          timestamp: new Date(), 
          note: isWomensSafetyPriority ? 'Women Safety Priority Escalation Active' : 'Passenger report submitted',
          actor: profile?.name || 'Passenger',
          role: 'passenger'
        }]
      };

      setSubmitted(true);
      setDoc(doc(db, 'reports', reportId), reportData);

      updateDoc(doc(db, 'users', user.uid), { 
        points: increment(10) 
      });

      // AI Classification
      const classification = await classifyIncidentReport({
        description,
        photoUrl: photo || undefined,
        stationId: profile?.homeStation || "NDLS",
        platformId: "NDLS_PF_14"
      });

      await updateDoc(doc(db, 'reports', reportId), {
        aiClassification: classification,
        status: 'classified'
      });

      // Fast-track logic for staff notifications
      if (isWomensSafetyPriority || classification.severity === 'critical') {
        await addDoc(collection(db, 'notifications'), {
          recipientRole: 'rpf_officer',
          title: isWomensSafetyPriority ? "Women Safety Alert — Priority Response" : "Critical Safety Alert",
          message: `${classification.subtype} reported at Hub Zone. SLA: 5 mins.`,
          type: 'PRIORITY_REPORT',
          reportId: reportId,
          createdAt: serverTimestamp(),
          read: false
        });
      }

      setTimeout(() => onClose(), 2500);
    } catch (e) {
      console.error(e);
      toast({ title: "Submission Failed", variant: "destructive" });
      setSubmitted(false);
    } finally {
      setIsSubmitting(false);
    }
  };

  if (submitted) {
    return (
      <div className="p-10 flex flex-col items-center justify-center text-center space-y-6 h-full bg-white">
        <div className="w-24 h-24 bg-status-safe/10 rounded-full flex items-center justify-center">
          <CheckCircle2 className="w-16 h-16 text-status-safe animate-in zoom-in duration-500" />
        </div>
        <div className="space-y-2">
          <h3 className="font-headline text-3xl font-bold text-ir-navy tracking-tight">Success!</h3>
          <p className="text-sm text-muted-foreground font-medium">Your report has been received and prioritized. Staff are tracking this incident in real-time.</p>
        </div>
        <div className="px-6 py-3 bg-ir-navy text-white rounded-full text-xs font-bold uppercase tracking-widest shadow-xl">
          +10 SAFETY POINTS EARNED
        </div>
      </div>
    );
  }

  return (
    <div className="p-6 space-y-6 flex flex-col h-full bg-white">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          {step === 2 && (
            <Button variant="ghost" size="icon" onClick={() => setStep(1)} className="rounded-full">
              <ChevronLeft className="w-5 h-5" />
            </Button>
          )}
          <h2 className="font-headline text-2xl font-bold text-ir-navy tracking-tight">
            {step === 1 ? "Report Incident" : "Details & Media"}
          </h2>
        </div>
        <Button variant="ghost" size="icon" onClick={onClose} className="rounded-full">
          <X className="w-5 h-5" />
        </Button>
      </div>

      {step === 1 && (
        <div className="flex-1 overflow-y-auto">
          <div className="grid grid-cols-2 gap-4 pb-20">
            {CATEGORIES.map((cat) => (
              <button
                key={cat.id}
                onClick={() => { setSelectedCategory(cat.id); setStep(2); }}
                className="flex flex-col items-center gap-3 p-6 bg-slate-50 border-2 border-transparent rounded-[32px] hover:border-ir-navy hover:bg-white hover:shadow-2xl transition-all active:scale-95 group"
              >
                <div className={cn("w-14 h-14 rounded-2xl flex items-center justify-center text-white shadow-xl group-hover:scale-110 transition-transform", cat.color)}>
                  <cat.icon className="w-7 h-7" />
                </div>
                <div className="text-center">
                  <p className="text-sm font-bold text-ir-navy">{cat.label}</p>
                  <p className="text-[10px] text-muted-foreground font-bold uppercase tracking-widest mt-0.5">{cat.hindi}</p>
                </div>
              </button>
            ))}
          </div>
        </div>
      )}

      {step === 2 && (
        <div className="space-y-6 pb-20 overflow-y-auto flex-1">
          <div className="space-y-3">
            <p className="text-[11px] font-bold text-muted-foreground uppercase tracking-widest">Select Severity</p>
            <div className="flex gap-2 p-1 bg-slate-100 rounded-2xl">
              {SEVERITIES.map((s) => (
                <button
                  key={s.id}
                  onClick={() => setSeverity(s.id)}
                  className={cn(
                    "flex-1 py-2 text-[10px] font-bold rounded-xl transition-all",
                    severity === s.id 
                      ? `${s.color} text-white shadow-lg scale-105` 
                      : "text-slate-400 hover:text-slate-600"
                  )}
                >
                  {s.label}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-4">
            <div className="relative">
              <Textarea 
                placeholder="Describe what's happening..."
                className="min-h-[160px] rounded-[24px] bg-slate-50 border-none focus-visible:ring-ir-navy p-5 resize-none text-sm font-medium leading-relaxed"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
              />
              <div className="absolute bottom-4 right-4 flex gap-2">
                <Button 
                  size="icon" 
                  variant={isRecording ? "destructive" : "secondary"}
                  className={cn("rounded-full w-12 h-12 shadow-xl", isRecording && "animate-pulse")}
                  onClick={simulateVoiceRecording}
                >
                  {isRecording ? <MicOff className="w-5 h-5" /> : <Mic className="w-5 h-5" />}
                </Button>
                <input 
                  type="file" 
                  accept="image/*" 
                  capture="environment" 
                  ref={fileInputRef} 
                  className="hidden" 
                  onChange={handlePhotoCapture}
                />
                <Button 
                  size="icon" 
                  variant="secondary"
                  className="rounded-full w-12 h-12 shadow-xl"
                  onClick={() => fileInputRef.current?.click()}
                >
                  <Camera className="w-5 h-5" />
                </Button>
              </div>
            </div>

            {photo && (
              <div className="relative w-28 h-28 rounded-2xl overflow-hidden border-2 border-slate-200 shadow-md">
                <img src={photo} alt="Preview" className="w-full h-full object-cover" />
                <button 
                  onClick={() => setPhoto(null)}
                  className="absolute top-1 right-1 bg-black/50 text-white rounded-full p-1"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="p-4 bg-slate-50 rounded-2xl border border-slate-100 flex items-center gap-4">
              <div className="w-10 h-10 bg-white rounded-xl flex items-center justify-center shadow-sm">
                <MapPin className="w-5 h-5 text-ir-navy" />
              </div>
              <div>
                <p className="text-[10px] text-muted-foreground font-bold uppercase tracking-widest">Location Context</p>
                <p className="text-xs font-bold text-ir-navy">{profile?.homeStation || "NDLS"} STATION ZONE</p>
              </div>
            </div>
            <div className="p-4 bg-slate-50 rounded-2xl border border-slate-100 flex items-center gap-4">
              <div className="w-10 h-10 bg-white rounded-xl flex items-center justify-center shadow-sm">
                <Info className="w-5 h-5 text-ir-navy" />
              </div>
              <Input 
                placeholder="PNR (Optional)" 
                className="h-10 bg-transparent border-none font-bold text-xs p-0 focus-visible:ring-0"
                value={pnr}
                onChange={(e) => setPnr(e.target.value)}
              />
            </div>
          </div>

          <Button 
            className="w-full h-16 bg-ir-navy text-white rounded-[24px] font-bold text-lg shadow-2xl hover:bg-ir-deep transition-all active:scale-95 flex items-center justify-center gap-4"
            onClick={handleSubmit}
            disabled={isSubmitting || !description}
          >
            {isSubmitting ? (
              <>
                <Loader2 className="animate-spin w-6 h-6" />
                Triaging...
              </>
            ) : (
              <>
                SUBMIT REPORT
                <Send className="w-5 h-5" />
              </>
            )}
          </Button>
        </div>
      )}
    </div>
  );
}
