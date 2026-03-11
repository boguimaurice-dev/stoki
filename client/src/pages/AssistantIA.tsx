import { useState, useRef, useCallback } from "react";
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

type Tab = "command" | "import";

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

  // Import tab state
  const [dragOver, setDragOver] = useState(false);
  const [importedFile, setImportedFile] = useState<File | null>(null);
  const [importedOps, setImportedOps] = useState<ConfirmedOp[] | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // tRPC mutations
  const analyzeCommand = trpc.ai.analyzeCommand.useMutation();
  const analyzeFile = trpc.ai.analyzeFile.useMutation();
  const applyOperations = trpc.ai.applyOperations.useMutation();
  const utils = trpc.useUtils();

  // ─── Voice input ────────────────────────────────────────────────────────────
  const toggleVoice = () => {
    if (!("webkitSpeechRecognition" in window) && !("SpeechRecognition" in window)) {
      toast.error("Reconnaissance vocale non supportée sur ce navigateur");
      return;
    }
    if (isListening) {
      recognitionRef.current?.stop();
      setIsListening(false);
      return;
    }
    const SpeechRecognitionAPI = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    const recognition = new SpeechRecognitionAPI();
    recognition.lang = language === "fr" ? "fr-FR" : "en-US";
    recognition.continuous = false;
    recognition.interimResults = false;
    recognition.onresult = (event: any) => {
      const transcript = event.results[0][0].transcript;
      setCommand((prev: string) => prev ? `${prev} ${transcript}` : transcript);
    };
    recognition.onend = () => setIsListening(false);
    recognition.onerror = () => { setIsListening(false); toast.error("Erreur de reconnaissance vocale"); };
    recognitionRef.current = recognition;
    recognition.start();
    setIsListening(true);
  };

  // ─── Analyze text command ────────────────────────────────────────────────────
  const handleAnalyzeCommand = async () => {
    if (!command.trim()) return;
    setDetectedOps(null);
    try {
      const result = await analyzeCommand.mutateAsync({ command: command.trim(), language });
      const ops: ConfirmedOp[] = result.operations.map((op: any) => ({
        ...op,
        selected: op.matched || op.isNewProduct,
      }));
      setDetectedOps(ops);
      if (ops.length === 0) toast.info(t("aiNoOperations"));
    } catch {
      toast.error(t("error"));
    }
  };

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
      if (result.createdCount > 0) parts.push(`${result.createdCount} nouveau(x) produit(s) créé(s)`);
      if (result.updatedCount > 0) parts.push(`${result.updatedCount} stock(s) mis à jour`);
      toast.success(parts.join(" · ") || t("aiApplied"));

      await utils.products.getDashboard.invalidate();
      await utils.products.list.invalidate();
      await utils.stockMovements.list.invalidate();

      if (source === "command") { setCommand(""); setDetectedOps(null); }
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
                Nouveau produit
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
                Seuil: {op.suggestedAlertThreshold}
              </span>
            )}
            {op.isNewProduct && op.suggestedPurchasePrice && (
              <span className="text-xs text-muted-foreground">
                PA: {op.suggestedPurchasePrice} FCFA
              </span>
            )}
            {!isSelectable && (
              <span className="text-xs text-muted-foreground flex items-center gap-1">
                <AlertCircle className="w-3 h-3" />
                Non reconnu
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
          <p className="text-sm text-muted-foreground">Mises à jour automatiques par IA</p>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex gap-2 mb-6 bg-muted p-1 rounded-xl">
        <button
          onClick={() => setTab("command")}
          className={`flex-1 py-2.5 rounded-lg text-sm font-medium transition-all ${
            tab === "command" ? "bg-white shadow text-foreground" : "text-muted-foreground"
          }`}
        >
          <Mic className="w-4 h-4 inline mr-1.5" />
          {t("aiTextInput")}
        </button>
        <button
          onClick={() => setTab("import")}
          className={`flex-1 py-2.5 rounded-lg text-sm font-medium transition-all ${
            tab === "import" ? "bg-white shadow text-foreground" : "text-muted-foreground"
          }`}
        >
          <FileSpreadsheet className="w-4 h-4 inline mr-1.5" />
          {t("aiImportFile")}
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
                    onClick={handleAnalyzeCommand}
                    disabled={!command.trim() || isAnalyzingCmd}
                  >
                    {isAnalyzingCmd
                      ? <><Loader2 className="w-4 h-4 mr-2 animate-spin" />{t("aiAnalyzing")}</>
                      : <><Send className="w-4 h-4 mr-2" />{t("aiAnalyze")}</>
                    }
                  </Button>
                </div>
                {isListening && (
                  <div className="flex items-center gap-2 text-sm text-red-600">
                    <span className="w-2 h-2 rounded-full bg-red-500 animate-pulse" />
                    Écoute en cours... Parlez maintenant
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Examples */}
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

            {/* Detected operations */}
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
                        <p className="text-xs text-muted-foreground pt-1">Cliquez pour sélectionner/désélectionner</p>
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

        {/* ── IMPORT TAB ── */}
        {tab === "import" && (
          <motion.div key="import" initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 20 }} className="space-y-4">
            <Card>
              <CardContent className="p-4">
                <p className="text-sm text-muted-foreground mb-4">{t("aiImportDesc")}</p>

                {/* Info banner about auto-creation */}
                <div className="flex items-start gap-2 p-3 rounded-lg bg-amber-50 border border-amber-200 mb-4">
                  <PackagePlus className="w-4 h-4 text-amber-600 mt-0.5 flex-shrink-0" />
                  <p className="text-xs text-amber-800">
                    <strong>Nouveau :</strong> Les produits absents de votre stock seront automatiquement créés lors de l'import.
                  </p>
                </div>

                {/* Drop zone */}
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
                        <X className="w-3.5 h-3.5 mr-1" /> Changer de fichier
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

            {/* Imported operations */}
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
                          {importedOps.filter(o => !o.isNewProduct && o.matched).length} mouvements
                        </Badge>
                      )}
                      {importedOps.filter(o => o.isNewProduct).length > 0 && (
                        <Badge variant="outline" className="text-xs border-amber-400 text-amber-700 bg-amber-50">
                          <PackagePlus className="w-3 h-3 mr-1" />
                          {importedOps.filter(o => o.isNewProduct).length} nouveaux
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
                        <p className="text-xs text-muted-foreground pt-1">Cliquez pour sélectionner/désélectionner</p>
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
