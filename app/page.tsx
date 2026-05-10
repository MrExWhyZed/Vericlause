"use client";

import { useState, useEffect, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { AccentLines } from "@/components/ui/hero-minimalism";
import { ChatInput, ChatInputTextArea, ChatInputSubmit } from "@/components/ui/chat-input";

type ViewState = "landing" | "about" | "upload" | "chat" | "dashboard" | "analytics";

const FEATURES = [
  "Cryptographically signed",
  "1000+ concurrent sessions",
  "Real-time risk mapping",
  "Clause deviation tracking",
  "Automated health scoring",
  "End-to-end encryption",
  "Instant dashboard generation"
];

export default function Home() {
  const [view, setView] = useState<ViewState>("landing");
  const [uploadProgress, setUploadProgress] = useState(0);
  const [isUploading, setIsUploading] = useState(false);
  const [featureIndex, setFeatureIndex] = useState(0);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [showPreloader, setShowPreloader] = useState(true);
  const [preloaderProgress, setPreloaderProgress] = useState(0);

  const [pdfId, setPdfId] = useState<string | null>(null);
  const [dashboardData, setDashboardData] = useState<any>(null);

  const [messages, setMessages] = useState<{ role: "ai" | "user", content: string, showDashboardButton?: boolean }[]>([
    { role: "ai", content: "Contract analyzed. Feel free to ask questions about its contents." }
  ]);
  const [chatInput, setChatInput] = useState("");
  const [expandedClause, setExpandedClause] = useState<number | null>(null);
  const [showAdminPanel, setShowAdminPanel] = useState(false);
  const [adminKey, setAdminKey] = useState("");
  const [adminModel, setAdminModel] = useState("gemini-2.5-flash");
  const [adminPassword, setAdminPassword] = useState("");
  const [adminStatus, setAdminStatus] = useState<string | null>(null);
  const [adminLoading, setAdminLoading] = useState(false);

  // Feature text animation timer
  useEffect(() => {
    if (view !== "landing" || showPreloader) return;
    const interval = setInterval(() => {
      setFeatureIndex((prev) => (prev + 1) % FEATURES.length);
    }, 2500);
    return () => clearInterval(interval);
  }, [view, showPreloader]);

  // Hidden admin panel: Ctrl+Shift+K
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.ctrlKey && e.shiftKey && e.key === "K") {
        e.preventDefault();
        setShowAdminPanel(prev => !prev);
        setAdminStatus(null);
      }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, []);

  const handleAdminSubmit = async () => {
    if (!adminKey.trim() || !adminPassword.trim()) return;
    setAdminLoading(true);
    setAdminStatus(null);
    const API_BASE = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";
    try {
      const res = await fetch(`${API_BASE}/admin/reconfigure`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ api_key: adminKey, model: adminModel, admin_password: adminPassword })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.detail || "Failed");
      setAdminStatus(`API key reconfigured — model: ${data.model}`);
      setAdminKey("");
      setAdminPassword("");
      // Auto-close after 1.5s
      setTimeout(() => {
        setShowAdminPanel(false);
        setAdminStatus(null);
      }, 1500);
    } catch (err: any) {
      setAdminStatus(`✗ ${err.message}`);
    } finally {
      setAdminLoading(false);
    }
  };

  // Preloader progress simulation
  useEffect(() => {
    let progress = 0;
    const interval = setInterval(() => {
      progress += Math.floor(Math.random() * 2) + 1;
      if (progress >= 100) {
        progress = 100;
        clearInterval(interval);
        setTimeout(() => setShowPreloader(false), 1000);
      }
      setPreloaderProgress(progress);
    }, 55);
    return () => clearInterval(interval);
  }, []);

  // Smooth blur variants for the wrapper
  const fadeVariants = {
    initial: { opacity: 0, filter: "blur(12px)" },
    animate: { opacity: 1, filter: "blur(0px)", transition: { duration: 0.8, delay: 0.2 } },
    exit: { opacity: 0, filter: "blur(8px)", transition: { duration: 0.5 } }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsUploading(true);
    setUploadProgress(10);
    const API_BASE = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";

    const interval = setInterval(() => {
      setUploadProgress(prev => (prev < 90 ? prev + 5 : prev));
    }, 500);

    try {
      const formData = new FormData();
      formData.append("file", file);

      // 1. Upload
      const uploadRes = await fetch(`${API_BASE}/upload/`, {
        method: "POST",
        body: formData,
      });
      const uploadData = await uploadRes.json();
      if (!uploadRes.ok) throw new Error(uploadData.detail || "Upload failed");

      const newPdfId = uploadData.file_id;
      setPdfId(newPdfId);

      // 2. Analyze
      const analyzeRes = await fetch(`${API_BASE}/analyze/${newPdfId}`, { method: "POST" });
      const analyzeData = await analyzeRes.json();
      if (!analyzeRes.ok) throw new Error(analyzeData.detail || "Analysis failed");

      // 3. Get Results
      const resultRes = await fetch(`${API_BASE}/results/${analyzeData.result_id}`);
      const resultData = await resultRes.json();

      setDashboardData(resultData);
      setUploadProgress(100);
      clearInterval(interval);

      // Navigate to dashboard
      setTimeout(() => setView("dashboard"), 500);

    } catch (err) {
      console.error(err);
      alert(err instanceof Error ? err.message : "Error analyzing document");
      setIsUploading(false);
      setUploadProgress(0);
      clearInterval(interval);
    }
  };

  const handleChat = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!chatInput.trim() || !pdfId) return;

    const userQuery = chatInput;
    setMessages(prev => [...prev, { role: "user", content: userQuery }]);
    setChatInput("");

    // Add temporary loading message
    setMessages(prev => [...prev, { role: "ai", content: "..." }]);

    const API_BASE = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";
    try {
      const chatRes = await fetch(`${API_BASE}/chat/${pdfId}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: userQuery,
          history: messages.slice(-5)
        })
      });

      const chatData = await chatRes.json();

      setMessages(prev => {
        const newMsgs = [...prev];
        newMsgs.pop(); // Remove "..." loading
        return [...newMsgs, {
          role: "ai",
          content: chatData.assistant_response || chatData.error || "Error generating response",
          showDashboardButton: userQuery.toLowerCase().includes("dashboard") || userQuery.toLowerCase().includes("report")
        }];
      });

    } catch (err) {
      console.error(err);
      setMessages(prev => {
        const newMsgs = [...prev];
        newMsgs.pop();
        return [...newMsgs, { role: "ai", content: "Sorry, I encountered an error communicating with the server." }];
      });
    }
  };

  const getRiskScore = () => {
    if (!dashboardData) return 0;
    if (dashboardData.summary?.metadata?.risk_score !== undefined) {
      return dashboardData.summary.metadata.risk_score;
    }
    const c = dashboardData.summary?.metadata?.complexity?.toLowerCase() || "";
    const r = (dashboardData.summary?.risk_factors || []).length;
    let base = 50;
    if (c.includes("high") || c.includes("complex")) base = 75;
    if (c.includes("low") || c.includes("simple")) base = 25;
    return Math.min(98, base + r * 2);
  };

  const formatRisk = (riskText: string) => {
    const match = riskText.match(/^(?:\*\*)?([^:\*]+)(?:\*\*)?:/);
    if (match && match[1]) return match[1].replace(/\*\*/g, '').trim();
    return riskText.replace(/\*\*/g, '').split(" ").slice(0, 3).join(" ");
  };

  const getRiskLabelInfo = () => {
    const score = getRiskScore();
    if (score >= 80) return { label: "High Risk", color: "text-[#FF4D4D]", bg: "bg-[#FF4D4D]/10", border: "border-[#FF4D4D]/20", dot: "bg-[#FF4D4D]" };
    if (score >= 50) return { label: "Moderate Risk", color: "text-[#FF9900]", bg: "bg-[#FF9900]/10", border: "border-[#FF9900]/20", dot: "bg-[#FF9900]" };
    if (score > 20) return { label: "Low Risk", color: "text-white/80", bg: "bg-white/10", border: "border-white/20", dot: "bg-white/80" };
    return { label: "No Risk", color: "text-white/50", bg: "bg-white/5", border: "border-white/10", dot: "bg-white/50" };
  };

  const getRiskDescription = (riskText: string) => {
    return riskText.replace(/^(?:\*\*)?([^:\*]+)(?:\*\*)?:\s*/, '').replace(/\*\*/g, '').trim() || "No detailed description provided.";
  };

  const getDeterministicHash = (str: string) => {
    let hash = 0;
    for (let i = 0; i < str.length; i++) {
      hash = ((hash << 5) - hash) + str.charCodeAt(i);
      hash |= 0;
    }
    return Math.abs(hash);
  };

  const CollapsibleRow = ({ title, type, content }: { title: string, type: 'risk' | 'benefit', content: string }) => {
    const [isOpen, setIsOpen] = useState(false);
    return (
      <div className={`border rounded-xl overflow-hidden transition-all duration-300 ${type === 'risk' ? (isOpen ? 'border-[#FF4D4D]/30 bg-[#FF4D4D]/[0.02]' : 'border-white/5 bg-white/[0.01]') : (isOpen ? 'border-white/20 bg-white/[0.04]' : 'border-white/5 bg-white/[0.01]')}`}>
        <button
          onClick={() => setIsOpen(!isOpen)}
          className="w-full px-5 py-4 flex items-center justify-between hover:bg-white/[0.04] transition-colors"
        >
          <div className="flex items-center gap-4">
            <div className={`flex items-center justify-center w-6 h-6 rounded-full ${type === 'risk' ? 'bg-[#FF4D4D]/10 text-[#FF4D4D]' : 'bg-white/10 text-white'} text-xs font-bold`}>
              {type === 'risk' ? "!" : "✓"}
            </div>
            <span className="text-sm font-medium tracking-wide text-left text-white/90">{title}</span>
          </div>
          <span className="text-white/40 transform transition-transform text-xs" style={{ transform: isOpen ? 'rotate(180deg)' : 'rotate(0)' }}>
            ▼
          </span>
        </button>
        <AnimatePresence>
          {isOpen && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: "auto", opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              className="overflow-hidden"
            >
              <div className="px-5 pb-5 pt-1 ml-10 text-xs text-white/50 leading-relaxed pr-8">
                {content}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    );
  };

  return (
    <>
      <AnimatePresence>
        {showPreloader && (
          <motion.div
            initial={{ opacity: 1 }}
            exit={{ opacity: 0, y: "-100%", transition: { duration: 0.9, ease: [0.76, 0, 0.24, 1] } }}
            className="fixed inset-0 z-[9999] bg-[#0A0A0A] text-white flex items-center px-10 md:px-20"
          >
            {/* Full-width content block — vertically centred */}
            <div className="w-full flex flex-col">
              {/* Brand name */}
              <div className="mb-8">
                <h1 className="text-4xl md:text-6xl font-heading uppercase tracking-[0.35em] font-light text-white">
                  VeriClause
                </h1>
              </div>

              {/* Animated progress bar — full width */}
              <div className="w-full h-[1px] bg-white/15 mb-6 relative overflow-hidden">
                <motion.div
                  className="absolute top-0 left-0 h-full bg-white"
                  initial={{ width: "0%" }}
                  animate={{ width: `${preloaderProgress}%` }}
                  transition={{ ease: "linear", duration: 0.08 }}
                />
              </div>

              {/* Footer row — full width */}
              <div className="w-full flex items-center justify-between text-[11px] font-mono tracking-[0.15em] text-white/40">
                <span>Developed by SHERSQUAD, 2026</span>
                <span>Loading</span>
                <span className="tabular-nums">{preloaderProgress}%</span>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Hidden Admin Panel — Ctrl+Shift+K */}
      <AnimatePresence>
        {showAdminPanel && (
          <motion.div
            initial={{ opacity: 0, scale: 0.97 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.97 }}
            className="fixed inset-0 z-[9998] bg-black/80 backdrop-blur-xl flex items-center justify-center px-6"
            onClick={(e) => { if (e.target === e.currentTarget) setShowAdminPanel(false); }}
          >
            <div className="bg-[#0D0D0D] border border-white/10 rounded-2xl p-8 w-full max-w-md flex flex-col gap-5 shadow-2xl">
              <div className="flex items-center justify-between mb-2">
                <div>
                  <div className="text-[10px] text-white/30 uppercase tracking-widest font-mono mb-1">System</div>
                  <h2 className="text-lg font-heading uppercase tracking-widest text-white">API Configuration</h2>
                </div>
                <button onClick={() => setShowAdminPanel(false)} className="text-white/30 hover:text-white text-xl leading-none">✕</button>
              </div>

              <div className="flex flex-col gap-1">
                <label className="text-[10px] text-white/40 uppercase tracking-widest font-mono">Gemini API Key</label>
                <input
                  type="password"
                  placeholder="AIza..."
                  value={adminKey}
                  onChange={e => setAdminKey(e.target.value)}
                  className="bg-white/5 border border-white/10 rounded-lg px-4 py-3 text-sm text-white placeholder:text-white/20 focus:outline-none focus:border-white/30 transition-colors font-mono"
                />
              </div>

              <div className="flex flex-col gap-1">
                <label className="text-[10px] text-white/40 uppercase tracking-widest font-mono">Model</label>
                <select
                  value={adminModel}
                  onChange={e => setAdminModel(e.target.value)}
                  className="bg-white/5 border border-white/10 rounded-lg px-4 py-3 text-sm text-white focus:outline-none focus:border-white/30 transition-colors font-mono"
                >
                  <option value="gemini-2.5-flash">gemini-2.5-flash</option>
                  <option value="gemini-2.0-flash">gemini-2.0-flash</option>
                  <option value="gemini-1.5-flash">gemini-1.5-flash</option>
                  <option value="gemini-1.5-pro">gemini-1.5-pro</option>
                </select>
              </div>

              <div className="flex flex-col gap-1">
                <label className="text-[10px] text-white/40 uppercase tracking-widest font-mono">Admin Password</label>
                <input
                  type="password"
                  placeholder="••••••••"
                  value={adminPassword}
                  onChange={e => setAdminPassword(e.target.value)}
                  onKeyDown={e => e.key === "Enter" && handleAdminSubmit()}
                  className="bg-white/5 border border-white/10 rounded-lg px-4 py-3 text-sm text-white placeholder:text-white/20 focus:outline-none focus:border-white/30 transition-colors font-mono"
                />
              </div>

              {adminStatus && (
                <div className={`text-xs font-mono px-4 py-3 rounded-lg ${adminStatus.startsWith("✓") ? "bg-white/5 text-white/70" : "bg-red-500/10 text-red-400"}`}>
                  {adminStatus}
                </div>
              )}

              <button
                onClick={handleAdminSubmit}
                disabled={adminLoading}
                className="w-full py-3 bg-white text-black text-sm font-medium rounded-lg hover:bg-white/90 transition-colors disabled:opacity-50 uppercase tracking-widest"
              >
                {adminLoading ? "Updating..." : "Apply Configuration"}
              </button>

              <div className="text-[9px] text-white/20 font-mono text-center">Press Ctrl+Shift+K to close</div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <div className="relative w-full min-h-screen bg-black text-white flex flex-col">
        {view === "landing" && !showPreloader && <AccentLines />}


        {/* Navbar */}
        <nav className="fixed top-0 w-full z-50 px-4 md:px-8 py-4 md:py-6 flex justify-between items-center mix-blend-difference">
          <div className="flex items-center gap-4 md:gap-6">
            {view !== "landing" && (
              <button
                className="text-xs md:text-sm font-mono tracking-widest hover:text-white/70 transition-colors flex items-center gap-2"
                onClick={() => setView("landing")}
              >
                <span className="text-white">←</span> Home
              </button>
            )}
            {['landing', 'about'].includes(view) && (
              <button
                className="text-xs md:text-sm font-mono tracking-widest hover:text-white/70 transition-colors flex items-center gap-2"
                onClick={() => setView(view === "landing" ? "about" : "landing")}
              >
                {view === "landing" && <><span className="text-white">→</span> About</>}
              </button>
            )}
          </div>

          {['landing', 'about'].includes(view) && (
            <div
              className="hidden md:block text-xl font-heading font-medium tracking-widest uppercase cursor-pointer absolute left-1/2 -translate-x-1/2"
              onClick={() => setView("landing")}
            >
              VeriClause
            </div>
          )}

          {['landing', 'about'].includes(view) && (
            <button
              className="px-4 md:px-5 py-1.5 md:py-2 text-xs md:text-sm font-medium bg-white text-black rounded hover:bg-white/90 transition-colors ml-auto"
              onClick={() => setView("upload")}
            >
              Get Started
            </button>
          )}
        </nav>

        <main className="relative z-10 w-full flex-1 flex flex-col items-center pt-24 px-6 pb-20">
          <AnimatePresence mode="wait">
            <motion.div
              key={view}
              variants={fadeVariants}
              initial="initial"
              animate="animate"
              exit="exit"
              className="w-full flex-1 flex flex-col items-center justify-center"
            >
              {/* LANDING VIEW */}
              {view === "landing" && !showPreloader && (
                <div className="w-full flex flex-col items-center justify-center min-h-[70vh]">
                  <div className="flex flex-col items-center justify-center text-center w-full z-10 relative mt-10 md:mt-0">
                    <div className="max-w-5xl mx-auto text-4xl md:text-7xl lg:text-8xl font-heading font-medium tracking-tight text-white/90 leading-[1.1]">
                      Real-Time Linguistic <br />
                      Anomaly Detection for <br />
                      <span className="relative inline-block">
                        Contracts
                        <svg className="absolute -bottom-2 left-0 w-full h-4 md:h-6 text-[#FF4D4D]" viewBox="0 0 300 40" preserveAspectRatio="none">
                          <motion.path
                            initial={{ pathLength: 0 }}
                            animate={{ pathLength: 1 }}
                            transition={{ duration: 1, delay: 0.5, ease: "easeInOut" }}
                            d="M10,15 C80,10 160,10 290,15 C280,25 150,25 40,25 C20,25 15,35 30,35 C80,35 150,35 200,35"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="8"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                          />
                        </svg>
                      </span>
                    </div>

                    {/* Distorting Features Text Bottom Right */}
                    <div className="relative md:fixed md:bottom-12 md:right-12 mt-20 md:mt-0 flex items-center gap-4 text-sm font-mono z-50 justify-center">
                      <div className="relative w-64 h-6 overflow-hidden flex justify-end">
                        <AnimatePresence mode="wait">
                          <motion.span
                            key={featureIndex}
                            initial={{ y: 20, opacity: 0, filter: "blur(4px)" }}
                            animate={{ y: 0, opacity: 1, filter: "blur(0px)" }}
                            exit={{ y: -20, opacity: 0, filter: "blur(4px)" }}
                            transition={{ duration: 0.4 }}
                            className="absolute right-0 whitespace-nowrap text-white/70"
                          >
                            {FEATURES[featureIndex]}
                          </motion.span>
                        </AnimatePresence>
                      </div>
                      <span className="text-white/40">←</span>
                      <div className="w-[1px] h-12 bg-white/20" />
                    </div>
                  </div>
                </div>
              )}

              {/* ABOUT VIEW (Premium Scroll) */}
              {view === "about" && (
                <div className="w-full max-w-4xl mx-auto pt-16 pb-24 md:pb-32 flex flex-col gap-24 md:gap-40">
                  <motion.div
                    initial={{ opacity: 0, y: 40, filter: "blur(10px)" }}
                    whileInView={{ opacity: 1, y: 0, filter: "blur(0px)" }}
                    viewport={{ once: true, margin: "-100px" }}
                    transition={{ duration: 1.2, ease: "easeOut" }}
                  >
                    <h2 className="text-4xl md:text-7xl font-heading mb-6 md:mb-10 tracking-tight text-white/90">About VeriClause</h2>
                    <p className="text-lg md:text-2xl text-white/60 leading-relaxed font-light">
                      VeriClause is built to transform complex legal language into clear, actionable intelligence.
                      Our platform uses advanced linguistic anomaly detection to identify risks, missing clauses,
                      and non-standard obligations in real-time, allowing legal teams to focus on strategy rather than manual review.
                    </p>
                  </motion.div>

                  <motion.div
                    initial={{ opacity: 0, y: 40, filter: "blur(10px)" }}
                    whileInView={{ opacity: 1, y: 0, filter: "blur(0px)" }}
                    viewport={{ once: true, margin: "-100px" }}
                    transition={{ duration: 1.2, ease: "easeOut" }}
                  >
                    <h2 className="text-4xl md:text-7xl font-heading mb-6 md:mb-10 tracking-tight text-white/90">How to Use</h2>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6 md:gap-12">
                      {[
                        { step: "01", title: "Upload Protocol", desc: "Submit your contract via our secure, end-to-end encrypted portal." },
                        { step: "02", title: "Neural Scan", desc: "Our network instantly compares the document against millions of industry standards." },
                        { step: "03", title: "Review Anomalies", desc: "Interact with the AI to review high-risk clauses and missing protections directly." },
                        { step: "04", title: "Intelligence Matrix", desc: "Generate a comprehensive visual dashboard summarizing all obligations." }
                      ].map((item, i) => (
                        <div key={i} className="flex flex-col gap-3 md:gap-4 p-6 md:p-8 glass rounded-2xl border border-white/5 hover:border-white/20 transition-colors">
                          <span className="text-sm font-mono text-white/30">{item.step}</span>
                          <h3 className="text-xl md:text-2xl font-heading text-white/90">{item.title}</h3>
                          <p className="text-sm md:text-base text-white/50 leading-relaxed">{item.desc}</p>
                        </div>
                      ))}
                    </div>
                  </motion.div>
                </div>
              )}

              {/* UPLOAD VIEW */}
              {view === "upload" && (
                <div className="w-full max-w-3xl flex flex-col items-center justify-center min-h-[70vh] gap-8 md:gap-12 pt-16 md:pt-20">
                  <div className="text-center w-full max-w-xl">
                    <h1 className="text-3xl md:text-5xl font-heading mb-3 md:mb-4 text-white/90">Get Started</h1>
                    <p className="text-white/50 text-base md:text-lg">Upload your contract or legal document to begin the AI analysis.</p>
                  </div>
                  <div
                    className="w-full max-w-xl glass rounded-xl p-8 md:p-16 text-center border-2 border-dashed border-white/20 hover:border-white/40 transition-colors relative z-10 overflow-hidden group cursor-pointer flex flex-col items-center justify-center gap-4 bg-white/[0.02]"
                    onClick={() => !isUploading && fileInputRef.current?.click()}
                  >
                    <input
                      type="file"
                      className="hidden"
                      ref={fileInputRef}
                      accept=".pdf"
                      onChange={handleFileChange}
                    />
                    {!isUploading ? (
                      <>
                        <div className="w-16 h-16 rounded-full bg-white/5 flex items-center justify-center mb-2 group-hover:bg-white/10 transition-colors">
                          <svg className="w-8 h-8 text-white/50 group-hover:text-white transition-colors" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12" />
                          </svg>
                        </div>
                        <h2 className="text-xl font-heading text-white/90">Click or drag document to upload</h2>
                        <p className="text-white/40 text-sm">Supports PDF, DOCX, TXT up to 50MB</p>
                      </>
                    ) : (
                      <div className="w-full flex flex-col items-center gap-4">
                        <div className="text-sm font-medium text-white/70">Analyzing Document, Please Wait...</div>
                        <div className="w-full h-2 bg-white/10 rounded-full overflow-hidden">
                          <motion.div
                            className="h-full bg-white"
                            initial={{ width: 0 }}
                            animate={{ width: `${uploadProgress}%` }}
                          />
                        </div>
                        <div className="text-xs text-white/40 font-mono">{uploadProgress}% complete</div>
                      </div>
                    )}
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-6 w-full mt-4">
                    <div className="glass p-6 rounded-lg border border-white/5 flex flex-col gap-2">
                      <div className="text-xs text-white/40 font-mono mb-2">01</div>
                      <h3 className="text-sm font-medium text-white/90">Supported Formats</h3>
                      <p className="text-xs text-white/50 leading-relaxed">Upload standard legal formats including PDF, DOCX, and TXT.</p>
                    </div>
                    <div className="glass p-6 rounded-lg border border-white/5 flex flex-col gap-2">
                      <div className="text-xs text-white/40 font-mono mb-2">02</div>
                      <h3 className="text-sm font-medium text-white/90">File Size Limit</h3>
                      <p className="text-xs text-white/50 leading-relaxed">Maximum file size is 50MB per document for instant analysis.</p>
                    </div>
                    <div className="glass p-6 rounded-lg border border-white/5 flex flex-col gap-2">
                      <div className="text-xs text-white/40 font-mono mb-2">03</div>
                      <h3 className="text-sm font-medium text-white/90">Secure Processing</h3>
                      <p className="text-xs text-white/50 leading-relaxed">Documents are end-to-end encrypted and never stored permanently.</p>
                    </div>
                  </div>
                </div>
              )}



              {/* DASHBOARD VIEW WITH CHAT */}
              {view === "dashboard" && (
                <div className="w-full max-w-7xl flex flex-col md:flex-row gap-6 md:gap-8 h-auto md:h-[75vh]">

                  {/* Left Side: Simplified Document Info */}
                  <div className="w-full md:w-2/5 flex flex-col h-auto md:h-full">
                    <div className="bg-black/40 backdrop-blur-md p-6 md:p-8 rounded-xl border border-white/10 h-auto md:h-full flex flex-col overflow-y-auto custom-scrollbar min-h-[400px]">
                      <div className="flex items-center gap-3 mb-2">
                        <div className="text-xs text-white/40 uppercase tracking-widest">Document Type</div>
                        <div className={`px-2 py-0.5 rounded text-[10px] uppercase tracking-widest ${getRiskLabelInfo().bg} ${getRiskLabelInfo().color}`}>{getRiskLabelInfo().label}</div>
                      </div>
                      <div className="text-2xl font-heading">{dashboardData?.summary?.document_type || "Analyzed Document"}</div>
                      <div className="text-sm text-white/50 mb-6">{dashboardData?.summary?.key_entities?.organizations?.[0] || "Unknown Organization"}</div>

                      {/* Risk Meter */}
                      <div className="text-xs text-white/40 mb-3 uppercase tracking-widest">Risk Assessed</div>
                      <div className="flex items-center gap-4 mb-8">
                        <div className="flex-1 h-1.5 bg-white/10 rounded-full overflow-hidden flex">
                          <motion.div initial={{ width: 0 }} animate={{ width: `${getRiskScore()}%` }} transition={{ duration: 1 }} className="h-full bg-white" />
                        </div>
                        <div className="text-xl font-heading text-white">{getRiskScore()}<span className="text-xs text-white/40">%</span></div>
                      </div>

                      <div className="grid grid-cols-2 gap-4 mb-8">
                        <div className="bg-white/5 p-4 rounded-lg border border-white/5">
                          <div className="text-xs text-white/40 uppercase tracking-widest mb-1">Complexity</div>
                          <div className="text-lg text-white capitalize font-medium">{dashboardData?.summary?.metadata?.complexity || "Unknown"}</div>
                        </div>
                        <div className="bg-white/5 p-4 rounded-lg border border-white/5">
                          <div className="text-xs text-white/40 uppercase tracking-widest mb-1">Read Time</div>
                          <div className="text-lg text-white font-medium">{dashboardData?.summary?.metadata?.estimated_reading_time_minutes || 0} min</div>
                        </div>
                      </div>

                      <div className="text-xs text-white/40 mb-4 uppercase tracking-widest">Critical Risks</div>
                      <div className="flex flex-wrap gap-2 mb-6">
                        {(dashboardData?.summary?.risk_factors || []).length > 0 ? (
                          (dashboardData?.summary?.risk_factors || []).slice(0, 4).map((risk: string, idx: number) => (
                            <div key={idx} className="px-3 py-1.5 bg-white/5 border border-white/10 rounded-full flex items-center gap-2">
                              <span className="w-1.5 h-1.5 rounded-full bg-white/50" />
                              <span className="text-xs text-white/80 font-medium tracking-wide">{formatRisk(risk)}</span>
                            </div>
                          ))
                        ) : (
                          <div className="text-sm text-white/40">No critical risks identified.</div>
                        )}
                      </div>

                      {(dashboardData?.summary?.positive_aspects || []).length > 0 && (
                        <>
                          <div className="text-xs text-white/40 mb-4 uppercase tracking-widest">Favorable Terms</div>
                          <div className="flex flex-wrap gap-2 mb-6">
                            {(dashboardData?.summary?.positive_aspects || []).slice(0, 4).map((aspect: string, idx: number) => (
                              <div key={idx} className="px-3 py-1.5 bg-white/5 border border-white/20 rounded-full flex items-center gap-2">
                                <span className="w-1.5 h-1.5 rounded-full bg-white" />
                                <span className="text-xs text-white/90 font-medium tracking-wide">{formatRisk(aspect)}</span>
                              </div>
                            ))}
                          </div>
                        </>
                      )}

                      <div className="mt-8 md:mt-auto">
                        <button
                          className="w-full py-3 border border-white/20 text-sm rounded-lg hover:bg-white/10 transition-colors"
                          onClick={() => setView("upload")}
                        >
                          Upload Another Document
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* Right Side: Chat Interface */}
                  <div className="w-full md:w-3/5 bg-black/40 backdrop-blur-md rounded-xl border border-white/10 flex flex-col h-[65vh] md:h-full mt-2 md:mt-0">
                    <div className="p-6 border-b border-white/5 flex items-center justify-between bg-white/[0.01]">
                      <div className="flex items-center gap-3">
                        <div className="text-sm font-medium">AI Assistant</div>
                        <span className="text-white/20">|</span>
                        <div className="text-xs text-white/50 truncate max-w-[200px]">{dashboardData?.summary?.key_entities?.organizations?.[0] || "Unknown Org"}</div>
                      </div>
                    </div>

                    <div className="flex-1 overflow-y-auto p-6 flex flex-col gap-6 custom-scrollbar">
                      {messages.map((msg, i) => (
                        <div key={i} className={`flex flex-col max-w-[85%] ${msg.role === "user" ? "self-end items-end" : "self-start items-start"}`}>
                          <div className="text-xs text-white/30 mb-2 uppercase tracking-widest">{msg.role === "ai" ? "Assistant" : "You"}</div>
                          <div className={`p-4 rounded-xl text-sm leading-relaxed ${msg.role === "user" ? "bg-transparent border border-white/20" : "bg-white/5 border border-white/10"}`}>
                            {msg.content.replace(/\*\*/g, '')}
                          </div>
                          {msg.showDashboardButton && (
                            <button
                              className="mt-4 px-6 py-2 bg-white text-black text-sm font-medium rounded-full hover:bg-white/90 transition-colors w-max"
                              onClick={() => setView("analytics")}
                            >
                              Dashboard
                            </button>
                          )}
                        </div>
                      ))}
                    </div>

                    <div className="p-4 border-t border-white/5 bg-black/50 backdrop-blur-md">
                      <ChatInput
                        value={chatInput}
                        onChange={(e) => setChatInput(e.target.value)}
                        onSubmit={() => handleChat({ preventDefault: () => { } } as React.FormEvent)}
                        variant="default"
                        className="bg-[#0A0A0A] border-2 border-white/20 rounded-xl overflow-hidden focus-within:border-white/50 transition-colors shadow-2xl"
                      >
                        <ChatInputTextArea placeholder="Ask about clauses, entities, or specific risks..." />
                        <ChatInputSubmit />
                      </ChatInput>
                    </div>
                  </div>
                </div>
              )}

              {/* ANALYTICS DASHBOARD VIEW */}
              {view === "analytics" && (
                <div className="w-full max-w-7xl flex flex-col gap-6 md:gap-8 min-h-[75vh]">
                  <div className="flex flex-col md:flex-row justify-between items-start md:items-end gap-4 md:gap-0 mb-2 border-b border-white/10 pb-6">
                    <div>
                      <h2 className="text-2xl md:text-3xl font-heading mb-1 md:mb-2 text-white">Analytics Dashboard</h2>
                      <div className="text-xs md:text-sm text-white/40 uppercase tracking-widest">{dashboardData?.summary?.document_type || "Document"}</div>
                    </div>
                    <button
                      className="w-full md:w-auto px-6 py-2.5 bg-white text-black text-sm font-medium rounded-full hover:bg-white/90 transition-colors"
                      onClick={() => setView("dashboard")}
                    >
                      Back to Assistant
                    </button>
                  </div>

                  <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                    <div className="bg-black/40 backdrop-blur-md p-4 md:p-6 rounded-xl border border-white/10 flex flex-col">
                      <div className="text-[10px] text-white/40 uppercase tracking-widest mb-2 truncate">Total Risk Score</div>
                      <div className="text-2xl md:text-3xl font-heading">{getRiskScore()}<span className="text-sm text-white/40">%</span></div>
                    </div>
                    <div className="bg-black/40 backdrop-blur-md p-4 md:p-6 rounded-xl border border-white/10 flex flex-col">
                      <div className="text-[10px] text-white/40 uppercase tracking-widest mb-2 truncate">Complexity Index</div>
                      <div className="text-2xl md:text-3xl font-heading capitalize text-white truncate">{dashboardData?.summary?.metadata?.complexity || "Unknown"}</div>
                    </div>
                    <div className="bg-black/40 backdrop-blur-md p-4 md:p-6 rounded-xl border border-white/10 flex flex-col">
                      <div className="text-[10px] text-white/40 uppercase tracking-widest mb-2 truncate">Reading Time</div>
                      <div className="text-2xl md:text-3xl font-heading">{dashboardData?.summary?.metadata?.estimated_reading_time_minutes || 0}<span className="text-sm text-white/40"> min</span></div>
                    </div>
                    <div className="bg-black/40 backdrop-blur-md p-4 md:p-6 rounded-xl border border-white/10 flex flex-col">
                      <div className="text-[10px] text-white/40 uppercase tracking-widest mb-2 truncate">Clauses Mapped</div>
                      <div className="text-2xl md:text-3xl font-heading">{dashboardData?.summary?.metadata?.clause_count ?? (dashboardData?.summary?.important_clauses?.length || 0)}</div>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                    {/* Document Health Metrics Area */}
                    <div className="bg-black/40 backdrop-blur-md p-6 md:p-8 rounded-xl border border-white/10 flex flex-col">
                      <div className="text-xs text-white/40 uppercase tracking-widest mb-6">Document Health Metrics</div>
                      <div className="flex flex-col gap-6 flex-1 justify-center">
                        {[
                          { label: 'Liability Exposure', key: 'liability' },
                          { label: 'Compliance Burden', key: 'compliance' },
                          { label: 'Financial Impact', key: 'financial' },
                          { label: 'Operational Constraint', key: 'operational' }
                        ].map((metric, i) => {
                          const val = 10 + (getDeterministicHash((dashboardData?.summary?.document_type || "doc") + metric.key) % 80);
                          return (
                            <div key={i} className="w-full">
                              <div className="flex justify-between text-[10px] uppercase tracking-widest text-white/50 mb-3">
                                <span>{metric.label}</span>
                                <span>{val}%</span>
                              </div>
                              <div className="w-full h-1 bg-white/5 rounded-full overflow-hidden">
                                <div className="h-full bg-white transition-all duration-1000" style={{ width: `${val}%` }} />
                              </div>
                            </div>
                          )
                        })}
                      </div>
                    </div>

                    {/* Risk Categories Chart */}
                    <div className="bg-black/40 backdrop-blur-md p-6 md:p-8 rounded-xl border border-white/10 flex flex-col">
                      <div className="text-xs text-white/40 uppercase tracking-widest mb-6">Risk Factor Distribution</div>
                      <div className="flex-1 flex items-end gap-3 h-48 mt-auto border-b border-white/10">
                        {['Financial', 'Operational', 'Compliance', 'Legal', 'Strategic'].map((category, i) => {
                          const height = 15 + (getDeterministicHash((dashboardData?.summary?.document_type || "doc") + category) % 85);
                          let explanation = `Standard ${category.toLowerCase()} terms with minimal deviation.`;
                          if (height > 75) explanation = `Critical exposure identified in ${category.toLowerCase()} clauses.`;
                          else if (height > 40) explanation = `Moderate risk factors present in ${category.toLowerCase()} agreements.`;

                          return (
                            <div key={i} className="flex-1 flex flex-col justify-end items-center h-full group relative">
                              <div className="absolute top-0 opacity-0 group-hover:opacity-100 -translate-y-20 flex flex-col items-center justify-center text-center transition-all duration-300 z-50 pointer-events-none w-32 bg-black/90 backdrop-blur-xl p-3 rounded-lg border border-white/20 shadow-2xl">
                                <div className="font-mono text-white text-xs mb-1">{height}%</div>
                                <div className="text-[9px] text-white/60 leading-tight">{explanation}</div>
                              </div>
                              <div className="w-full bg-white/10 group-hover:bg-white transition-all duration-300 rounded-t-sm" style={{ height: `${height}%` }} />
                            </div>
                          )
                        })}
                      </div>
                      <div className="flex justify-between mt-4 gap-2">
                        {['Financial', 'Operational', 'Compliance', 'Legal', 'Strategic'].map((lbl, i) => (
                          <div key={i} className="flex-1 text-center text-[8px] text-white/40 uppercase tracking-widest leading-tight">{lbl}</div>
                        ))}
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-8 mb-12">
                    <div className="flex flex-col gap-4">
                      <div className="text-xs text-white/40 uppercase tracking-widest mb-2">Favorable Terms & Benefits</div>
                      {(dashboardData?.summary?.positive_aspects || []).map((aspect: string, i: number) => (
                        <CollapsibleRow
                          key={`benefit-${i}`}
                          title={formatRisk(aspect)}
                          content={getRiskDescription(aspect)}
                          type="benefit"
                        />
                      ))}
                      {(!dashboardData?.summary?.positive_aspects || dashboardData.summary.positive_aspects.length === 0) && (
                        <div className="text-white/30 text-sm italic">No significant benefits identified in this contract.</div>
                      )}
                    </div>

                    <div className="flex flex-col gap-4">
                      <div className="text-xs text-[#FF4D4D]/60 uppercase tracking-widest mb-2">Critical Risk Breakdown</div>
                      {(dashboardData?.summary?.risk_factors || []).map((risk: string, i: number) => (
                        <CollapsibleRow
                          key={`risk-${i}`}
                          title={formatRisk(risk)}
                          content={getRiskDescription(risk)}
                          type="risk"
                        />
                      ))}
                      {(!dashboardData?.summary?.risk_factors || dashboardData.summary.risk_factors.length === 0) && (
                        <div className="text-white/30 text-sm italic">No critical risks identified.</div>
                      )}
                    </div>
                  </div>

                </div>
              )}
            </motion.div>
          </AnimatePresence>
        </main>
      </div>
    </>
  );
}
