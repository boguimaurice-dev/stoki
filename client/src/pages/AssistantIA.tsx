import { useState, useRef, useCallback, useEffect } from "react";
import { useLanguage } from "@/contexts/LanguageContext";
import { trpc } from "@/lib/trpc";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import { motion, AnimatePresence } from "framer-motion";
import {
  Mic,
  MicOff,
  Send,
  Upload,
  FileSpreadsheet,
  CheckCircle2,
  ArrowRight,
  Sparkles,
  Loader2,
  TrendingUp,
  TrendingDown,
  AlertCircle,
  X,
  PackagePlus,
  Camera,
  ImagePlus,
  RefreshCw,
  ZoomIn,
} from "lucide-react";
import * as XLSX from "xlsx";

// ─── Types ────────────────────────────────────────────────────────────────────

type ConfirmedOp = {
  productId: number | null;
  productName: string;
  type: "IN" | "OUT";
  quantity: number;
  matched: boolean;
  source?: string;
  isNewProduct?: boolean;
  suggestedPurchasePrice?: number | null;
  suggestedSalePrice?: number | null;
  suggestedAlertThreshold?: number;
  selected: boolean;
};

type Tab = "command" | "photo" | "import";

// ─── Component ────────────────────────────────────────────────────────────────

export default function AssistantIA() {
  const { t, language } = useLanguage();
  const [tab, setTab] = useState<Tab>("command");

  // Command tab state
  const [command, setCommand] = useState("");
  const [isListening, setIsListening] = useState(false);
  const [detectedOps, setDetectedOps] = useState<ConfirmedOp[] | null>(null);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const recognitionRef = useRef<any>(null);

  // Photo tab state
  const [photoMode, setPhotoMode] = useState<"idle" | "camera" | "preview">("idle");
  const [capturedImage, setCapturedImage] = useState<string | null>(null); // base64 data URL
  const [photoOps, setPhotoOps] = useState<ConfirmedOp[] | null>(null);
  const [cameraStream, setCameraStream] = useState<MediaStream | null>(null);
  const [facingMode, setFacingMode] = useState<"environment" | "user">("environment");
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const photoFileInputRef = useRef<HTMLInputElement>(null);

  // Import tab state
  const [dragOver, setDragOver] = useState(false);
  const [importedFile, setImportedFile] = useState<File | null>(null);
  const [importedOps, setImportedOps] = useState<ConfirmedOp[] | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // tRPC mutations
  const analyzeCommand = trpc.ai.analyzeCommand.useMutation();
  const analyzeFile = trpc.ai.analyzeFile.useMutation();
  const analyzeImage = trpc.ai.analyzeImage.useMutation();
  const transcribeAndAnalyze = trpc.ai.transcribeAndAnalyze.useMutation();
  const applyOperations = trpc.ai.applyOperations.useMutation();
  const utils = trpc.useUtils();

  // Voice recording state (MediaRecorder fallback)
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const [voiceMode, setVoiceMode] = useState<"idle" | "recording" | "transcribing">("idle");

  // ─── Cleanup camera on unmount or tab change ────────────────────────────────
  useEffect(() => {
    return () => {
      if (cameraStream) {
        cameraStream.getTracks().forEach(t => t.stop());
      }
    };
  }, [cameraStream]);

  useEffect(() => {
    if (tab !== "photo" && cameraStream) {
      cameraStream.getTracks().forEach(t => t.stop());
      setCameraStream(null);
      setPhotoMode("idle");
    }
  }, [tab, cameraStream]);

  // ─── Camera helpers ─────────────────────────────────────────────────────────
  const startCamera = async (facing: "environment" | "user" = facingMode) => {
    try {
      if (cameraStream) {
        cameraStream.getTracks().forEach(t => t.stop());
      }
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: facing, width: { ideal: 1280 }, height: { ideal: 720 } },
      });
      setCameraStream(stream);
      setPhotoMode("camera");
      // Attach stream to video element after next render
      setTimeout(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          videoRef.current.play().catch(() => {});
        }
      }, 100);
    } catch {
      toast.error(language === "fr"
        ? "Impossible d'accéder à la caméra. Vérifiez les permissions."
        : "Cannot access camera. Check permissions.");
    }
  };

  const flipCamera = async () => {
    const newFacing = facingMode === "environment" ? "user" : "environment";
    setFacingMode(newFacing);
    await startCamera(newFacing);
  };

  const capturePhoto = () => {
    if (!videoRef.current || !canvasRef.current) return;
    const video = videoRef.current;
    const canvas = canvasRef.current;
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.drawImage(video, 0, 0);
    const dataUrl = canvas.toDataURL("image/jpeg", 0.85);
    setCapturedImage(dataUrl);
    setPhotoMode("preview");
    // Stop camera stream
    if (cameraStream) {
      cameraStream.getTracks().forEach(t => t.stop());
      setCameraStream(null);
    }
  };

  const retakePhoto = () => {
    setCapturedImage(null);
    setPhotoOps(null);
    startCamera();
  };

  const stopCamera = () => {
    if (cameraStream) {
      cameraStream.getTracks().forEach(t => t.stop());
      setCameraStream(null);
    }
    setPhotoMode("idle");
    setCapturedImage(null);
    setPhotoOps(null);
  };

  // ─── Analyze captured/uploaded photo ────────────────────────────────────────
  const handleAnalyzePhoto = async (imageBase64: string) => {
    setPhotoOps(null);
    try {
      const result = await analyzeImage.mutateAsync({ imageBase64, language });
      const ops: ConfirmedOp[] = result.operations.map((op: any) => ({
        ...op,
        selected: op.matched || op.isNewProduct,
      }));
      setPhotoOps(ops);
      const newCount = ops.filter(o => o.isNewProduct).length;
      const existingCount = ops.filter(o => !o.isNewProduct && o.matched).length;
      const parts: string[] = [];
      if (existingCount > 0) parts.push(`${existingCount} ${language === "fr" ? "mouvement(s) détecté(s)" : "movement(s) detected"}`);
      if (newCount > 0) parts.push(`${newCount} ${language === "fr" ? "nouveau(x) produit(s)" : "new product(s)"}`);
      if (parts.length > 0) toast.success(parts.join(" · "));
      else toast.info(language === "fr" ? "Aucune opération détectée dans cette image" : "No operations detected in this image");
    } catch {
      toast.error(t("error"));
    }
  };

  const handlePhotoFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      toast.error(language === "fr" ? "Veuillez sélectionner une image" : "Please select an image");
      return;
    }
    const reader = new FileReader();
    reader.onload = async (ev) => {
      const dataUrl = ev.target?.result as string;
      setCapturedImage(dataUrl);
      setPhotoMode("preview");
      await handleAnalyzePhoto(dataUrl);
    };
    reader.readAsDataURL(file);
  };

  // ─── Voice input (MediaRecorder + Whisper fallback) ────────────────────────
  const toggleVoice = useCallback(async () => {
    // Stop recording if already active
    if (voiceMode === "recording") {
      mediaRecorderRef.current?.stop();
      return;
    }
    if (voiceMode === "transcribing") return; // busy

    // Try Web Speech API first (works on Chrome desktop)
    const hasSpeechAPI = ("webkitSpeechRecognition" in window) || ("SpeechRecognition" in window);
    if (hasSpeechAPI) {
      try {
        const SpeechRecognitionAPI = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
        const recognition = new SpeechRecognitionAPI();
        recognition.lang = language === "fr" ? "fr-FR" : "en-US";
        recognition.continuous = false;
        recognition.interimResults = false;
        let gotResult = false;
        recognition.onresult = (event: any) => {
          gotResult = true;
          const transcript = event.results[0][0].transcript;
          setCommand((prev: string) => prev ? `${prev} ${transcript}` : transcript);
          // Auto-submit after voice recognition
          setTimeout(() => {
            if (transcript.trim()) {
              handleAnalyzeCommandRef.current?.(transcript.trim());
            }
          }, 300);
        };
        recognition.onend = () => {
          setIsListening(false);
          setVoiceMode("idle");
          // If no result from Web Speech, fallback is not needed (user can retry)
        };
        recognition.onerror = async (e: any) => {
          setIsListening(false);
          setVoiceMode("idle");
          // Fallback to MediaRecorder + Whisper on permission or network errors
          if (!gotResult) {
            await startMediaRecorder();
          }
        };
        recognitionRef.current = recognition;
        recognition.start();
        setIsListening(true);
        setVoiceMode("recording");
        return;
      } catch {
        // Fall through to MediaRecorder
      }
    }

    // MediaRecorder + Whisper fallback
    await startMediaRecorder();
  }, [voiceMode, language]);

  const startMediaRecorder = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      audioChunksRef.current = [];
      const mimeType = MediaRecorder.isTypeSupported("audio/webm;codecs=opus")
        ? "audio/webm;codecs=opus"
        : MediaRecorder.isTypeSupported("audio/webm")
        ? "audio/webm"
        : "audio/mp4";
      const recorder = new MediaRecorder(stream, { mimeType });
      mediaRecorderRef.current = recorder;

      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) audioChunksRef.current.push(e.data);
      };

      recorder.onstop = async () => {
        stream.getTracks().forEach(t => t.stop());
        setVoiceMode("transcribing");
        setIsListening(false);
        try {
          const blob = new Blob(audioChunksRef.current, { type: mimeType.split(";")[0] });
          const arrayBuffer = await blob.arrayBuffer();
          const uint8 = new Uint8Array(arrayBuffer);
          let binary = "";
          for (let i = 0; i < uint8.length; i++) binary += String.fromCharCode(uint8[i]);
          const base64 = btoa(binary);
          const result = await transcribeAndAnalyze.mutateAsync({
            audioBase64: base64,
            mimeType: mimeType.split(";")[0],
            language: language as "fr" | "en",
          });
          if (result.transcript) {
            setCommand(result.transcript);
            const ops: ConfirmedOp[] = result.operations.map((op: any) => ({
              ...op,
              selected: op.matched || op.isNewProduct,
            }));
            setDetectedOps(ops);
            if (ops.length === 0) toast.info(t("aiNoOperations"));
          } else {
            toast.info(language === "fr" ? "Aucune parole détectée. Réessayez." : "No speech detected. Try again.");
          }
        } catch {
          toast.error(language === "fr" ? "Erreur de transcription vocale." : "Voice transcription error.");
        } finally {
          setVoiceMode("idle");
        }
      };

      recorder.start();
      setVoiceMode("recording");
      setIsListening(true);
    } catch {
      toast.error(language === "fr"
        ? "Impossible d'accéder au microphone. Vérifiez les permissions."
        : "Cannot access microphone. Check permissions.");
      setVoiceMode("idle");
    }
  };

  // Ref to handleAnalyzeCommand to avoid stale closure in toggleVoice
  const handleAnalyzeCommandRef = useRef<((cmd?: string) => void) | null>(null);

  // ─── Analyze text command ────────────────────────────────────────────────────
  const handleAnalyzeCommand = useCallback(async (overrideCmd?: string) => {
    const cmd = (overrideCmd ?? command).trim();
    if (!cmd) return;
    setDetectedOps(null);
    try {
      const result = await analyzeCommand.mutateAsync({ command: cmd, language });
      const ops: ConfirmedOp[] = result.operations.map((op: any) => ({
        ...op,
        selected: op.matched || op.isNewProduct,
      }));
      setDetectedOps(ops);
      if (ops.length === 0) toast.info(t("aiNoOperations"));
    } catch {
      toast.error(t("error"));
    }
  }, [command, language, analyzeCommand, t]);

  // Keep ref in sync so toggleVoice can call it without stale closure
  useEffect(() => {
    handleAnalyzeCommandRef.current = handleAnalyzeCommand;
  }, [handleAnalyzeCommand]);

  // ─── Apply confirmed operations ──────────────────────────────────────────────
  const handleApply = async (ops: ConfirmedOp[], source: "command" | "file") => {
    const toApply = ops.filter((op) => op.selected && (op.matched || op.isNewProduct));
    if (toApply.length === 0) {
      toast.error("Aucune opération valide sélectionnée");
      return;
    }
    try {
      const result = await applyOperations.mutateAsync({
        operations: toApply.map((op) => ({
          productId: op.productId,
          productName: op.productName,
          type: op.type,
          quantity: op.quantity,
          isNewProduct: op.isNewProduct ?? false,
          suggestedPurchasePrice: op.suggestedPurchasePrice ?? null,
          suggestedSalePrice: op.suggestedSalePrice ?? null,
          suggestedAlertThreshold: op.suggestedAlertThreshold ?? 5,
        })),
        source,
      });

      const parts: string[] = [];
      if (result.createdCount > 0) parts.push(`${result.createdCount} ${language === "fr" ? "nouveau(x) produit(s) créé(s)" : "new product(s) created"}`);
      if (result.updatedCount > 0) parts.push(`${result.updatedCount} ${language === "fr" ? "stock(s) mis à jour" : "stock(s) updated"}`);
      toast.success(parts.join(" · ") || t("aiApplied"));

      await utils.products.getDashboard.invalidate();
      await utils.products.list.invalidate();
      await utils.stockMovements.list.invalidate();

      if (source === "command") { setCommand(""); setDetectedOps(null); }
      else if (tab === "photo") { setCapturedImage(null); setPhotoOps(null); setPhotoMode("idle"); }
      else { setImportedFile(null); setImportedOps(null); }
    } catch {
      toast.error(t("error"));
    }
  };

  // ─── File import ─────────────────────────────────────────────────────────────
  const processFile = useCallback(async (file: File) => {
    setImportedFile(file);
    setImportedOps(null);
    const ext = file.name.split(".").pop()?.toLowerCase();
    let fileContent = "";
    try {
      if (ext === "csv") {
        fileContent = await file.text();
      } else if (ext === "xlsx" || ext === "xls") {
        const buffer = await file.arrayBuffer();
        const wb = XLSX.read(buffer, { type: "array" });
        const ws = wb.Sheets[wb.SheetNames[0]];
        fileContent = XLSX.utils.sheet_to_csv(ws);
      } else {
        toast.error("Format non supporté. Utilisez .xlsx, .xls ou .csv");
        setImportedFile(null);
        return;
      }
      const result = await analyzeFile.mutateAsync({ fileContent, fileName: file.name, language });
      const ops: ConfirmedOp[] = result.operations.map((op: any) => ({
        ...op,
        selected: op.matched || op.isNewProduct,
      }));
      setImportedOps(ops);
      const newCount = ops.filter(o => o.isNewProduct).length;
      const existingCount = ops.filter(o => !o.isNewProduct && o.matched).length;
      const parts: string[] = [];
      if (existingCount > 0) parts.push(`${existingCount} mouvement(s) détecté(s)`);
      if (newCount > 0) parts.push(`${newCount} nouveau(x) produit(s) à créer`);
      if (parts.length > 0) toast.success(parts.join(" · "));
      else toast.info("Aucune opération détectée dans ce fichier");
    } catch {
      toast.error(t("error"));
      setImportedFile(null);
    }
  }, [analyzeFile, language, t]);

  const handleFileDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragOver(false);
    const file = e.dataTransfer.files[0];
    if (file) processFile(file);
  };

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) processFile(file);
  };

  // ─── Toggle selection ─────────────────────────────────────────────────────
  const toggleOp = (ops: ConfirmedOp[], setOps: (ops: ConfirmedOp[]) => void, idx: number) => {
    setOps(ops.map((op, i) => i === idx ? { ...op, selected: !op.selected } : op));
  };

  // ─── Render operation card ────────────────────────────────────────────────
  const renderOpCard = (
    op: ConfirmedOp,
    idx: number,
    ops: ConfirmedOp[],
    setOps: (ops: ConfirmedOp[]) => void
  ) => {
    const isSelectable = op.matched || op.isNewProduct;
    return (
      <motion.div
        key={idx}
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: idx * 0.04 }}
        onClick={() => isSelectable && toggleOp(ops, setOps, idx)}
        className={`flex items-center gap-3 p-3 rounded-xl border-2 transition-all cursor-pointer ${
          !isSelectable
            ? "border-dashed border-muted-foreground/30 bg-muted/30 opacity-50"
            : op.selected
            ? op.isNewProduct
              ? "border-amber-400 bg-amber-50"
              : "border-primary bg-primary/5"
            : "border-border bg-background"
        }`}
      >
        {/* Icon */}
        <div className={`flex-shrink-0 w-10 h-10 rounded-full flex items-center justify-center ${
          op.isNewProduct
            ? "bg-amber-100 text-amber-700"
            : op.type === "IN"
            ? "bg-green-100 text-green-700"
            : "bg-red-100 text-red-700"
        }`}>
          {op.isNewProduct
            ? <PackagePlus className="w-5 h-5" />
            : op.type === "IN"
            ? <TrendingUp className="w-5 h-5" />
            : <TrendingDown className="w-5 h-5" />
          }
        </div>

        {/* Info */}
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <p className="font-semibold text-sm truncate">{op.productName}</p>
            {op.isNewProduct && (
              <Badge variant="outline" className="text-xs border-amber-400 text-amber-700 bg-amber-50">
                {language === "fr" ? "Nouveau produit" : "New product"}
              </Badge>
            )}
          </div>
          <div className="flex items-center gap-2 mt-0.5 flex-wrap">
            <Badge
              variant={op.type === "IN" ? "default" : "destructive"}
              className="text-xs"
            >
              {op.type === "IN" ? t("aiProductIn") : t("aiProductOut")} {op.quantity}
            </Badge>
            {op.isNewProduct && op.suggestedAlertThreshold !== undefined && (
              <span className="text-xs text-muted-foreground">
                {language === "fr" ? "Seuil" : "Threshold"}: {op.suggestedAlertThreshold}
              </span>
            )}
            {op.isNewProduct && op.suggestedPurchasePrice && (
              <span className="text-xs text-muted-foreground">
                PA: {op.suggestedPurchasePrice} FCFA
              </span>
            )}
            {!op.matched && !op.isNewProduct && (
              <span className="text-xs text-muted-foreground flex items-center gap-1">
                <AlertCircle className="w-3 h-3" />
                {language === "fr" ? "Non reconnu" : "Not recognized"}
              </span>
            )}
            {op.source && (
              <span className="text-xs text-muted-foreground truncate max-w-[150px]">{op.source}</span>
            )}
          </div>
        </div>

        {/* Checkbox */}
        {isSelectable && (
          <div className={`w-6 h-6 rounded-full border-2 flex items-center justify-center flex-shrink-0 ${
            op.selected
              ? op.isNewProduct ? "bg-amber-400 border-amber-400" : "bg-primary border-primary"
              : "border-muted-foreground/40"
          }`}>
            {op.selected && <CheckCircle2 className="w-4 h-4 text-white" />}
          </div>
        )}
      </motion.div>
    );
  };

  const isAnalyzingCmd = analyzeCommand.isPending;
  const isAnalyzingFile = analyzeFile.isPending;
  const isAnalyzingImg = analyzeImage.isPending;
  const isApplying = applyOperations.isPending;

  // ─── Render ───────────────────────────────────────────────────────────────
  return (
    <div className="container py-6 max-w-2xl pb-28">
      {/* Header */}
      <div className="flex items-center gap-3 mb-6">
        <div className="w-10 h-10 rounded-xl bg-primary flex items-center justify-center">
          <Sparkles className="w-5 h-5 text-white" />
        </div>
        <div>
          <h1 className="text-2xl font-bold">{t("aiAssistant")}</h1>
          <p className="text-sm text-muted-foreground">
            {language === "fr" ? "Mises à jour automatiques par IA" : "Automatic AI-powered updates"}
          </p>
        </div>
      </div>

      {/* Tabs — 3 onglets */}
      <div className="flex gap-1.5 mb-6 bg-muted p-1 rounded-xl">
        <button
          onClick={() => setTab("command")}
          className={`flex-1 py-2.5 rounded-lg text-xs font-medium transition-all ${
            tab === "command" ? "bg-white shadow text-foreground" : "text-muted-foreground"
          }`}
        >
          <Mic className="w-3.5 h-3.5 inline mr-1" />
          {language === "fr" ? "Texte/Voix" : "Text/Voice"}
        </button>
        <button
          onClick={() => setTab("photo")}
          className={`flex-1 py-2.5 rounded-lg text-xs font-medium transition-all ${
            tab === "photo" ? "bg-white shadow text-foreground" : "text-muted-foreground"
          }`}
        >
          <Camera className="w-3.5 h-3.5 inline mr-1" />
          {language === "fr" ? "Photo" : "Photo"}
        </button>
        <button
          onClick={() => setTab("import")}
          className={`flex-1 py-2.5 rounded-lg text-xs font-medium transition-all ${
            tab === "import" ? "bg-white shadow text-foreground" : "text-muted-foreground"
          }`}
        >
          <FileSpreadsheet className="w-3.5 h-3.5 inline mr-1" />
          {language === "fr" ? "Fichier" : "File"}
        </button>
      </div>

      <AnimatePresence mode="wait">

        {/* ── COMMAND TAB ── */}
        {tab === "command" && (
          <motion.div key="command" initial={{ opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }} className="space-y-4">
            <Card>
              <CardContent className="p-4 space-y-3">
                <Textarea
                  value={command}
                  onChange={(e) => setCommand(e.target.value)}
                  placeholder={t("aiCommandPlaceholder")}
                  className="min-h-[100px] text-base resize-none border-0 p-0 focus-visible:ring-0 shadow-none"
                  onKeyDown={(e) => { if (e.key === "Enter" && e.ctrlKey) handleAnalyzeCommand(); }}
                />
                <div className="flex items-center gap-2">
                  <Button
                    variant={isListening ? "destructive" : "outline"}
                    size="icon"
                    className="h-11 w-11 rounded-xl flex-shrink-0"
                    onClick={toggleVoice}
                  >
                    {isListening ? <MicOff className="w-5 h-5" /> : <Mic className="w-5 h-5" />}
                  </Button>
                  {command && (
                    <Button variant="ghost" size="icon" className="h-11 w-11 rounded-xl" onClick={() => { setCommand(""); setDetectedOps(null); }}>
                      <X className="w-4 h-4" />
                    </Button>
                  )}
                  <Button
                    className="flex-1 h-11 rounded-xl font-semibold"
                    onClick={() => handleAnalyzeCommand()}
                    disabled={!command.trim() || isAnalyzingCmd || voiceMode === "transcribing"}
                  >
                    {isAnalyzingCmd
                      ? <><Loader2 className="w-4 h-4 mr-2 animate-spin" />{t("aiAnalyzing")}</>
                      : <><Send className="w-4 h-4 mr-2" />{t("aiAnalyze")}</>
                    }
                  </Button>
                </div>
                {voiceMode === "recording" && (
                  <div className="flex items-center gap-2 text-sm text-red-600">
                    <span className="w-2 h-2 rounded-full bg-red-500 animate-pulse" />
                    {language === "fr" ? "Écoute en cours... Parlez, puis cliquez ⇧ pour arrêter" : "Listening... Speak, then click ⇧ to stop"}
                  </div>
                )}
                {voiceMode === "transcribing" && (
                  <div className="flex items-center gap-2 text-sm text-blue-600">
                    <Loader2 className="w-4 h-4 animate-spin" />
                    {language === "fr" ? "Transcription en cours..." : "Transcribing..."}
                  </div>
                )}
              </CardContent>
            </Card>

            {!detectedOps && (
              <Card className="border-dashed">
                <CardHeader className="pb-2 pt-4 px-4">
                  <CardTitle className="text-sm text-muted-foreground">{t("aiExamples")}</CardTitle>
                </CardHeader>
                <CardContent className="px-4 pb-4 space-y-2">
                  {[t("aiExample1"), t("aiExample2"), t("aiExample3")].map((ex, i) => (
                    <button key={i} onClick={() => setCommand(ex)} className="w-full text-left text-sm p-2.5 rounded-lg bg-muted hover:bg-muted/80 transition-colors flex items-center gap-2">
                      <ArrowRight className="w-3.5 h-3.5 text-primary flex-shrink-0" />
                      {ex}
                    </button>
                  ))}
                </CardContent>
              </Card>
            )}

            {detectedOps && (
              <Card>
                <CardHeader className="pb-2 pt-4 px-4">
                  <CardTitle className="text-base flex items-center gap-2">
                    <Sparkles className="w-4 h-4 text-primary" />
                    {t("aiDetectedOperations")} ({detectedOps.filter(o => o.matched || o.isNewProduct).length})
                  </CardTitle>
                </CardHeader>
                <CardContent className="px-4 pb-4 space-y-2">
                  {detectedOps.length === 0
                    ? <p className="text-sm text-muted-foreground text-center py-4">{t("aiNoOperations")}</p>
                    : <>
                        {detectedOps.map((op, idx) => renderOpCard(op, idx, detectedOps, setDetectedOps))}
                        <p className="text-xs text-muted-foreground pt-1">
                          {language === "fr" ? "Cliquez pour sélectionner/désélectionner" : "Click to select/deselect"}
                        </p>
                        <Button
                          className="w-full h-12 mt-2 font-semibold"
                          onClick={() => handleApply(detectedOps, "command")}
                          disabled={isApplying || !detectedOps.some(o => o.selected && (o.matched || o.isNewProduct))}
                        >
                          {isApplying
                            ? <><Loader2 className="w-4 h-4 mr-2 animate-spin" />{t("aiApplying")}</>
                            : <><CheckCircle2 className="w-4 h-4 mr-2" />{t("aiConfirmApply")}</>
                          }
                        </Button>
                      </>
                  }
                </CardContent>
              </Card>
            )}
          </motion.div>
        )}

        {/* ── PHOTO TAB ── */}
        {tab === "photo" && (
          <motion.div key="photo" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 10 }} className="space-y-4">

            {/* Hidden canvas for capture */}
            <canvas ref={canvasRef} className="hidden" />
            {/* Hidden file input for gallery */}
            <input
              ref={photoFileInputRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={handlePhotoFileSelect}
            />

            {/* Info banner */}
            <div className="flex items-start gap-2 p-3 rounded-xl bg-blue-50 border border-blue-200">
              <ZoomIn className="w-4 h-4 text-blue-600 mt-0.5 flex-shrink-0" />
              <p className="text-xs text-blue-800">
                {language === "fr"
                  ? "Photographiez une facture, un bon de livraison ou un tableau manuscrit. L'IA détectera automatiquement les produits et quantités."
                  : "Take a photo of an invoice, delivery note, or handwritten table. AI will automatically detect products and quantities."}
              </p>
            </div>

            {/* IDLE state: choose camera or gallery */}
            {photoMode === "idle" && (
              <div className="grid grid-cols-2 gap-3">
                <button
                  onClick={() => startCamera()}
                  className="flex flex-col items-center gap-3 p-6 rounded-2xl border-2 border-dashed border-primary/40 bg-primary/5 hover:bg-primary/10 transition-all active:scale-95"
                >
                  <div className="w-14 h-14 rounded-full bg-primary flex items-center justify-center">
                    <Camera className="w-7 h-7 text-white" />
                  </div>
                  <div className="text-center">
                    <p className="font-semibold text-sm">{language === "fr" ? "Prendre une photo" : "Take a photo"}</p>
                    <p className="text-xs text-muted-foreground mt-0.5">{language === "fr" ? "Caméra en direct" : "Live camera"}</p>
                  </div>
                </button>

                <button
                  onClick={() => photoFileInputRef.current?.click()}
                  className="flex flex-col items-center gap-3 p-6 rounded-2xl border-2 border-dashed border-muted-foreground/30 hover:border-primary/50 hover:bg-muted/30 transition-all active:scale-95"
                >
                  <div className="w-14 h-14 rounded-full bg-muted flex items-center justify-center">
                    <ImagePlus className="w-7 h-7 text-muted-foreground" />
                  </div>
                  <div className="text-center">
                    <p className="font-semibold text-sm">{language === "fr" ? "Depuis la galerie" : "From gallery"}</p>
                    <p className="text-xs text-muted-foreground mt-0.5">{language === "fr" ? "Choisir une image" : "Choose an image"}</p>
                  </div>
                </button>
              </div>
            )}

            {/* CAMERA state: live viewfinder */}
            {photoMode === "camera" && (
              <Card className="overflow-hidden">
                <div className="relative bg-black rounded-xl overflow-hidden" style={{ aspectRatio: "4/3" }}>
                  <video
                    ref={videoRef}
                    autoPlay
                    playsInline
                    muted
                    className="w-full h-full object-cover"
                  />
                  {/* Overlay guide */}
                  <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                    <div className="border-2 border-white/60 rounded-xl w-4/5 h-3/4 flex items-center justify-center">
                      <p className="text-white/70 text-xs text-center px-4">
                        {language === "fr" ? "Centrez le document dans le cadre" : "Center the document in the frame"}
                      </p>
                    </div>
                  </div>
                  {/* Camera controls overlay */}
                  <div className="absolute bottom-4 left-0 right-0 flex items-center justify-center gap-6">
                    <button
                      onClick={stopCamera}
                      className="w-12 h-12 rounded-full bg-black/50 border-2 border-white/50 flex items-center justify-center"
                    >
                      <X className="w-5 h-5 text-white" />
                    </button>
                    <button
                      onClick={capturePhoto}
                      className="w-16 h-16 rounded-full bg-white border-4 border-white/80 shadow-lg flex items-center justify-center active:scale-95 transition-transform"
                    >
                      <div className="w-12 h-12 rounded-full bg-white border-2 border-gray-300" />
                    </button>
                    <button
                      onClick={flipCamera}
                      className="w-12 h-12 rounded-full bg-black/50 border-2 border-white/50 flex items-center justify-center"
                    >
                      <RefreshCw className="w-5 h-5 text-white" />
                    </button>
                  </div>
                </div>
              </Card>
            )}

            {/* PREVIEW state: show captured image + analyze */}
            {photoMode === "preview" && capturedImage && (
              <div className="space-y-4">
                <Card className="overflow-hidden">
                  <div className="relative">
                    <img
                      src={capturedImage}
                      alt="Captured"
                      className="w-full rounded-xl object-contain max-h-64"
                    />
                    <div className="absolute top-2 right-2 flex gap-2">
                      <button
                        onClick={retakePhoto}
                        className="bg-black/60 text-white rounded-lg px-3 py-1.5 text-xs flex items-center gap-1.5"
                      >
                        <RefreshCw className="w-3.5 h-3.5" />
                        {language === "fr" ? "Reprendre" : "Retake"}
                      </button>
                      <button
                        onClick={stopCamera}
                        className="bg-black/60 text-white rounded-lg px-3 py-1.5 text-xs flex items-center gap-1.5"
                      >
                        <X className="w-3.5 h-3.5" />
                        {language === "fr" ? "Annuler" : "Cancel"}
                      </button>
                    </div>
                  </div>
                </Card>

                {/* Analyze button (if not already analyzing) */}
                {!photoOps && !isAnalyzingImg && (
                  <Button
                    className="w-full h-12 font-semibold"
                    onClick={() => capturedImage && handleAnalyzePhoto(capturedImage)}
                  >
                    <Sparkles className="w-4 h-4 mr-2" />
                    {language === "fr" ? "Analyser avec l'IA" : "Analyze with AI"}
                  </Button>
                )}

                {isAnalyzingImg && (
                  <div className="flex flex-col items-center gap-3 py-6">
                    <Loader2 className="w-10 h-10 text-primary animate-spin" />
                    <p className="text-sm font-medium text-muted-foreground">
                      {language === "fr" ? "L'IA analyse votre image..." : "AI is analyzing your image..."}
                    </p>
                  </div>
                )}

                {/* Detected operations from photo */}
                {photoOps && (
                  <Card>
                    <CardHeader className="pb-2 pt-4 px-4">
                      <div className="flex items-center justify-between flex-wrap gap-2">
                        <CardTitle className="text-base flex items-center gap-2">
                          <Sparkles className="w-4 h-4 text-primary" />
                          {t("aiDetectedOperations")}
                        </CardTitle>
                        <div className="flex gap-2">
                          {photoOps.filter(o => !o.isNewProduct && o.matched).length > 0 && (
                            <Badge variant="secondary" className="text-xs">
                              {photoOps.filter(o => !o.isNewProduct && o.matched).length} {language === "fr" ? "mouvements" : "movements"}
                            </Badge>
                          )}
                          {photoOps.filter(o => o.isNewProduct).length > 0 && (
                            <Badge variant="outline" className="text-xs border-amber-400 text-amber-700 bg-amber-50">
                              <PackagePlus className="w-3 h-3 mr-1" />
                              {photoOps.filter(o => o.isNewProduct).length} {language === "fr" ? "nouveaux" : "new"}
                            </Badge>
                          )}
                        </div>
                      </div>
                    </CardHeader>
                    <CardContent className="px-4 pb-4 space-y-2">
                      {photoOps.length === 0
                        ? <p className="text-sm text-muted-foreground text-center py-4">{t("aiNoOperations")}</p>
                        : <>
                            {photoOps.map((op, idx) => renderOpCard(op, idx, photoOps, setPhotoOps))}
                            <p className="text-xs text-muted-foreground pt-1">
                              {language === "fr" ? "Cliquez pour sélectionner/désélectionner" : "Click to select/deselect"}
                            </p>
                            <Button
                              className="w-full h-12 mt-2 font-semibold"
                              onClick={() => handleApply(photoOps, "file")}
                              disabled={isApplying || !photoOps.some(o => o.selected && (o.matched || o.isNewProduct))}
                            >
                              {isApplying
                                ? <><Loader2 className="w-4 h-4 mr-2 animate-spin" />{t("aiApplying")}</>
                                : <><CheckCircle2 className="w-4 h-4 mr-2" />{t("aiConfirmApply")} ({photoOps.filter(o => o.selected && (o.matched || o.isNewProduct)).length})</>
                              }
                            </Button>
                          </>
                      }
                    </CardContent>
                  </Card>
                )}
              </div>
            )}
          </motion.div>
        )}

        {/* ── IMPORT TAB ── */}
        {tab === "import" && (
          <motion.div key="import" initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 20 }} className="space-y-4">
            <Card>
              <CardContent className="p-4">
                <p className="text-sm text-muted-foreground mb-4">{t("aiImportDesc")}</p>

                <div className="flex items-start gap-2 p-3 rounded-lg bg-amber-50 border border-amber-200 mb-4">
                  <PackagePlus className="w-4 h-4 text-amber-600 mt-0.5 flex-shrink-0" />
                  <p className="text-xs text-amber-800">
                    <strong>{language === "fr" ? "Nouveau :" : "New:"}</strong>{" "}
                    {language === "fr"
                      ? "Les produits absents de votre stock seront automatiquement créés lors de l'import."
                      : "Products missing from your stock will be automatically created during import."}
                  </p>
                </div>

                <div
                  onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
                  onDragLeave={() => setDragOver(false)}
                  onDrop={handleFileDrop}
                  onClick={() => fileInputRef.current?.click()}
                  className={`border-2 border-dashed rounded-xl p-8 text-center cursor-pointer transition-all ${
                    dragOver ? "border-primary bg-primary/5 scale-[1.01]" : "border-muted-foreground/30 hover:border-primary/50 hover:bg-muted/30"
                  }`}
                >
                  <input ref={fileInputRef} type="file" accept=".xlsx,.xls,.csv" className="hidden" onChange={handleFileSelect} />
                  {isAnalyzingFile ? (
                    <div className="flex flex-col items-center gap-3">
                      <Loader2 className="w-10 h-10 text-primary animate-spin" />
                      <p className="text-sm font-medium">{t("aiAnalyzing")}</p>
                    </div>
                  ) : importedFile ? (
                    <div className="flex flex-col items-center gap-2">
                      <FileSpreadsheet className="w-10 h-10 text-green-600" />
                      <p className="font-medium text-sm">{importedFile.name}</p>
                      <p className="text-xs text-muted-foreground">{(importedFile.size / 1024).toFixed(1)} KB</p>
                      <Button variant="outline" size="sm" onClick={(e) => { e.stopPropagation(); setImportedFile(null); setImportedOps(null); }}>
                        <X className="w-3.5 h-3.5 mr-1" /> {language === "fr" ? "Changer de fichier" : "Change file"}
                      </Button>
                    </div>
                  ) : (
                    <div className="flex flex-col items-center gap-3">
                      <Upload className="w-10 h-10 text-muted-foreground/50" />
                      <p className="text-sm font-medium">{t("aiDragDrop")}</p>
                      <p className="text-xs text-muted-foreground">{t("aiSupportedFormats")}</p>
                    </div>
                  )}
                </div>
              </CardContent>
            </Card>

            {importedOps && (
              <Card>
                <CardHeader className="pb-2 pt-4 px-4">
                  <div className="flex items-center justify-between flex-wrap gap-2">
                    <CardTitle className="text-base flex items-center gap-2">
                      <Sparkles className="w-4 h-4 text-primary" />
                      {t("aiDetectedOperations")}
                    </CardTitle>
                    <div className="flex gap-2">
                      {importedOps.filter(o => !o.isNewProduct && o.matched).length > 0 && (
                        <Badge variant="secondary" className="text-xs">
                          {importedOps.filter(o => !o.isNewProduct && o.matched).length} {language === "fr" ? "mouvements" : "movements"}
                        </Badge>
                      )}
                      {importedOps.filter(o => o.isNewProduct).length > 0 && (
                        <Badge variant="outline" className="text-xs border-amber-400 text-amber-700 bg-amber-50">
                          <PackagePlus className="w-3 h-3 mr-1" />
                          {importedOps.filter(o => o.isNewProduct).length} {language === "fr" ? "nouveaux" : "new"}
                        </Badge>
                      )}
                    </div>
                  </div>
                </CardHeader>
                <CardContent className="px-4 pb-4 space-y-2">
                  {importedOps.length === 0
                    ? <p className="text-sm text-muted-foreground text-center py-4">{t("aiNoOperations")}</p>
                    : <>
                        {importedOps.map((op, idx) => renderOpCard(op, idx, importedOps, setImportedOps))}
                        <p className="text-xs text-muted-foreground pt-1">
                          {language === "fr" ? "Cliquez pour sélectionner/désélectionner" : "Click to select/deselect"}
                        </p>
                        <Button
                          className="w-full h-12 mt-2 font-semibold"
                          onClick={() => handleApply(importedOps, "file")}
                          disabled={isApplying || !importedOps.some(o => o.selected && (o.matched || o.isNewProduct))}
                        >
                          {isApplying
                            ? <><Loader2 className="w-4 h-4 mr-2 animate-spin" />{t("aiApplying")}</>
                            : <><CheckCircle2 className="w-4 h-4 mr-2" />{t("aiConfirmApply")} ({importedOps.filter(o => o.selected && (o.matched || o.isNewProduct)).length})</>
                          }
                        </Button>
                      </>
                  }
                </CardContent>
              </Card>
            )}
          </motion.div>
        )}

      </AnimatePresence>
    </div>
  );
}
