import React, { useEffect, useMemo, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import {
  Activity, Bot, BookOpen, Brain, CalendarDays, Check, CheckCircle2, ChevronDown,
  CircleHelp, Command, FileText, FolderOpen, Gauge, GraduationCap, Layers3,
  ListTodo, LoaderCircle, MessageSquare, Mic, MicOff, Plus, RefreshCw, Send,
  Settings2, Sparkles, Trash2, Volume2, VolumeX, X, Zap
} from "lucide-react";
import "./styles.css";

const API = import.meta.env.VITE_API_URL || "http://127.0.0.1:8000";
const NAV = [
  ["chat", "JARVIS Chat", MessageSquare], ["pdf", "PDF Study", FileText],
  ["notes", "My Notes", BookOpen], ["quiz", "Quiz Me", Brain], ["planner", "Study Planner", CalendarDays],
  ["flashcards", "Flashcards", Layers3], ["agent", "Agent Mode", Bot], ["progress", "System Status", Gauge]
];
const request = async (path, options = {}) => {
  const headers = new Headers(options.headers || {});
  const token = window.localStorage.getItem("jarvis_access_token");
  if (token) headers.set("Authorization", `Bearer ${token}`);
  const response = await fetch(API + path, { ...options, headers });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.detail || `Request failed (${response.status})`);
  return data;
};
const json = (method, body) => ({ method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });

function App() {
  const [tab, setTab] = useState("chat");
  const [status, setStatus] = useState("");
  const [system, setSystem] = useState(null);
  const [messages, setMessages] = useState([]);
  const [question, setQuestion] = useState("");
  const [quizTopic, setQuizTopic] = useState("General study");
  const [quizResult, setQuizResult] = useState("");
  const [busy, setBusy] = useState(false);
  const [task, setTask] = useState("answer");
  const [speak, setSpeak] = useState(false);
  const [listening, setListening] = useState(false);
  const [notes, setNotes] = useState([]);
  const [subjects, setSubjects] = useState([]);
  const [tasks, setTasks] = useState([]);
  const [cards, setCards] = useState([]);
  const [cardIndex, setCardIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [doc, setDoc] = useState(null);
  const [pdfName, setPdfName] = useState("");
  const [noteTitle, setNoteTitle] = useState("");
  const [noteBody, setNoteBody] = useState("");
  const [subjectName, setSubjectName] = useState("");
  const [subjectDate, setSubjectDate] = useState("");
  const [taskTitle, setTaskTitle] = useState("");
  const [taskDate, setTaskDate] = useState(new Date().toISOString().slice(0, 10));
  const [agentGoal, setAgentGoal] = useState("Show my study dashboard");
  const [agentResult, setAgentResult] = useState(null);
  const [plan, setPlan] = useState([]);
  const [analytics, setAnalytics] = useState({ days: [], current_streak: 0, total_minutes: 0 });
  const [analyticsSummary, setAnalyticsSummary] = useState({});
  const [toolsList, setToolsList] = useState([]);
  const [preferences, setPreferences] = useState({ daily_minutes: 120, focus_subject: "" });
  const [dailyMinutesDraft, setDailyMinutesDraft] = useState(120);
  const [focusSubjectDraft, setFocusSubjectDraft] = useState("");
  const [account, setAccount] = useState(null);
  const [authEmail, setAuthEmail] = useState("");
  const [authPassword, setAuthPassword] = useState("");
  const [authMode, setAuthMode] = useState("login");
  const [authBusy, setAuthBusy] = useState(false);
  const [mobileNav, setMobileNav] = useState(false);
  const bottomRef = useRef(null);
  const fileRef = useRef(null);

  const refresh = async () => {
    try {
      const [history, noteRows, subjectRows, taskRows, cardRows, statusData, dailyData, summaryData, toolRows, preferenceData] = await Promise.all([
        request("/api/chat/history"), request("/api/notes"), request("/api/subjects"),
        request("/api/tasks"), request("/api/flashcards"), request("/api/status"),
        request("/api/analytics/daily?days=7"), request("/api/analytics/summary"), request("/api/tools"), request("/api/preferences")
      ]);
      setMessages(history.map(m => ({ role: m.role === "assistant" ? "ai" : "user", text: m.content, model: m.model })));
      setNotes(noteRows); setSubjects(subjectRows); setTasks(taskRows); setCards(cardRows); setSystem(statusData);
      setAnalytics(dailyData); setAnalyticsSummary(summaryData); setToolsList(toolRows);
      setPreferences(preferenceData); setDailyMinutesDraft(preferenceData.daily_minutes); setFocusSubjectDraft(preferenceData.focus_subject);
      const token = window.localStorage.getItem("jarvis_access_token");
      if (token) {
        try { setAccount(await request("/api/auth/me")); }
        catch { window.localStorage.removeItem("jarvis_access_token"); setAccount(null); }
      } else setAccount(null);
    } catch (error) { setStatus(error.message); }
  };
  useEffect(() => { refresh(); const timer = setInterval(() => request("/api/status").then(setSystem).catch(() => {}), 30000); return () => clearInterval(timer); }, []);
  useEffect(() => { bottomRef.current?.scrollIntoView({ behavior: "smooth" }); }, [messages, busy]);
  const pending = tasks.filter(t => !t.completed).length;
  const done = tasks.length - pending;
  const pageTitle = NAV.find(n => n[0] === tab)?.[1] || "JARVIS";

  async function newConversation() {
    if (!window.confirm("Clear the saved chat history and start a new conversation?")) return;
    try {
      await request("/api/chat/history", { method: "DELETE" });
      setMessages([]);
      setQuestion("");
      setTab("chat");
      setStatus("Conversation history cleared.");
    } catch (error) { setStatus(error.message); }
  }
  async function removeDocument() {
    if (!doc?.document_id) { setDoc(null); setPdfName(""); return; }
    try {
      await request(`/api/pdf/${doc.document_id}`, { method: "DELETE" });
      setDoc(null);
      setPdfName("");
      setStatus("PDF removed from local storage.");
    } catch (error) { setStatus(error.message); }
  }

  async function deleteNote(noteId) {
    try { await request(`/api/notes/${noteId}`, { method: "DELETE" }); await refresh(); setStatus("Note deleted."); }
    catch (error) { setStatus(error.message); }
  }
  async function deleteSubject(subjectId) {
    try { await request(`/api/subjects/${subjectId}`, { method: "DELETE" }); await refresh(); setStatus("Subject deleted."); }
    catch (error) { setStatus(error.message); }
  }
  async function deleteTask(taskId) {
    try { await request(`/api/tasks/${taskId}`, { method: "DELETE" }); await refresh(); setStatus("Task deleted."); }
    catch (error) { setStatus(error.message); }
  }

  async function ask(text = question, mode = task) {
    const prompt = text.trim(); if (!prompt || busy) return;
    setQuestion(""); setMessages(old => [...old, { role: "user", text: prompt }]); setBusy(true);
    try {
      const result = await request("/api/chat", { ...json("POST", { question: prompt, task: mode, document_id: doc?.document_id || null }) });
      setMessages(old => [...old, { role: "ai", text: result.answer, model: result.model, offline: !result.used_ai, sources: result.sources }]);
      if (speak && "speechSynthesis" in window) { window.speechSynthesis.cancel(); window.speechSynthesis.speak(new SpeechSynthesisUtterance(result.answer)); }
    } catch (error) { setMessages(old => [...old, { role: "ai", text: "I couldn't complete that request: " + error.message }]); }
    finally { setBusy(false); refresh(); }
  }
  async function generateQuiz() {
    const topic = quizTopic.trim();
    if (!topic) { setStatus("Enter a topic for your quiz."); return; }
    setBusy(true); setQuizResult("");
    try {
      const prompt = doc?.document_id
        ? "Create exactly five exam-style multiple-choice questions from the uploaded PDF about: " + topic + ". Include four options, the correct answer and a short explanation for each."
        : "Create exactly five exam-style multiple-choice questions about: " + topic + ". Include four options, the correct answer and a short explanation for each.";
      const result = await request("/api/chat", { ...json("POST", { question: prompt, task: "quiz", document_id: doc?.document_id || null }) });
      setQuizResult(result.answer || "JARVIS returned an empty quiz.");
      if (!result.used_ai) setStatus("AI provider is unavailable. Configure Gemini or start Ollama to generate a real quiz.");
      else setStatus("Your five-question quiz is ready.");
      if (speak && "speechSynthesis" in window) { window.speechSynthesis.cancel(); window.speechSynthesis.speak(new SpeechSynthesisUtterance(result.answer)); }
      await refresh();
    } catch (error) { setStatus("Quiz generation failed: " + error.message); }
    finally { setBusy(false); }
  }

  async function uploadPdf(file) {
    if (!file) return;
    if (file.type !== "application/pdf" && !file.name.toLowerCase().endsWith(".pdf")) { setStatus("Choose a PDF file."); return; }
    setBusy(true);
    try {
      const form = new FormData(); form.append("file", file);
      const result = await request("/api/pdf/extract", { method: "POST", body: form });
      setDoc(result); setPdfName(result.filename); setStatus(`Loaded ${result.filename} · ${result.pages} pages · ${result.characters.toLocaleString()} characters`);
      setTab("pdf");
    } catch (error) { setStatus(error.message); }
    finally { setBusy(false); }
  }
  async function saveNote() {
    if (!noteTitle.trim() || !noteBody.trim()) { setStatus("Enter a note title and content."); return; }
    try { await request("/api/notes", json("POST", { title: noteTitle, content: noteBody })); setNoteTitle(""); setNoteBody(""); await refresh(); setStatus("Note saved."); }
    catch (error) { setStatus(error.message); }
  }
  async function addSubject() {
    if (!subjectName.trim()) return;
    try { await request("/api/subjects", json("POST", { name: subjectName, exam_date: subjectDate || null, daily_minutes: 60 })); setSubjectName(""); setSubjectDate(""); await refresh(); }
    catch (error) { setStatus(error.message); }
  }
  async function addTask() {
    if (!taskTitle.trim()) return;
    try { await request("/api/tasks", json("POST", { title: taskTitle, task_date: taskDate, minutes: 30 })); setTaskTitle(""); await refresh(); }
    catch (error) { setStatus(error.message); }
  }
  async function toggleTask(item) {
    try { await request(`/api/tasks/${item.id}`, json("PATCH", { completed: !item.completed })); await refresh(); }
    catch (error) { setStatus(error.message); }
  }
  async function generatePlan() {
    try { const result = await request("/api/study/plan?days=7", { method: "POST" }); setPlan(result.tasks); }
    catch (error) { setStatus(error.message); }
  }
  async function generateCards() {
    setBusy(true);
    try {
      const params = new URLSearchParams({ topic: doc ? pdfName : "General study", count: "10" });
      if (doc?.document_id) params.set("document_id", doc.document_id);
      await request("/api/flashcards/generate?" + params, { method: "POST" });
      await refresh(); setCardIndex(0); setFlipped(false); setStatus("Flashcards generated and saved.");
    } catch (error) { setStatus(error.message); }
    finally { setBusy(false); }
  }
  async function submitAuth() {
    if (!authEmail.trim() || !authPassword) { setStatus("Enter your email and password."); return; }
    setAuthBusy(true);
    try {
      const result = await request(authMode === "register" ? "/api/auth/register" : "/api/auth/login",
        json("POST", { email: authEmail, password: authPassword }));
      window.localStorage.setItem("jarvis_access_token", result.access_token);
      setAccount(result.user);
      setAuthPassword("");
      setStatus(authMode === "register" ? "Account created and signed in." : "Signed in successfully.");
      await refresh();
    } catch (error) { setStatus(error.message); }
    finally { setAuthBusy(false); }
  }
  async function signOut() {
    window.localStorage.removeItem("jarvis_access_token");
    setAccount(null);
    setStatus("Signed out. Local workspace remains available in development mode.");
    await refresh();
  }

  async function savePreferences() {
    try {
      const result = await request("/api/preferences", json("PATCH", {
        daily_minutes: Number(dailyMinutesDraft), focus_subject: focusSubjectDraft
      }));
      setPreferences(result);
      setStatus("Study preferences saved.");
    } catch (error) { setStatus(error.message); }
  }

  async function logStudySession() {
    try {
      await request("/api/analytics/event", json("POST", { event_type: "study_session", minutes: 25 }));
      await refresh();
      setStatus("A 25-minute study session was added to your progress.");
    } catch (error) { setStatus(error.message); }
  }

  async function reviewCurrentCard() {
    const card = cards[cardIndex];
    if (!card) return;
    try {
      await request(`/api/flashcards/${card.id}/review`, { method: "POST" });
      await refresh();
      setStatus("Flashcard review recorded.");
    } catch (error) { setStatus(error.message); }
  }
  async function deleteCurrentCard() {
    const card = cards[cardIndex];
    if (!card) return;
    try {
      await request(`/api/flashcards/${card.id}`, { method: "DELETE" });
      setCardIndex(0); setFlipped(false); await refresh();
      setStatus("Flashcard deleted.");
    } catch (error) { setStatus(error.message); }
  }

  async function runAgent(goal = agentGoal) {
    setBusy(true);
    try { setAgentResult(await request("/api/agent/run", json("POST", { goal, max_steps: 4 }))); }
    catch (error) { setStatus(error.message); }
    finally { setBusy(false); }
  }
  function handleVoiceCommand(spokenText) {
    const value = spokenText.trim();
    const q = value.toLowerCase();
    const routes = [
      [/\b(chat|assistant)\b/, "chat"], [/\b(pdf|document)\b/, "pdf"],
      [/\b(notes?)\b/, "notes"], [/\b(quiz|questions)\b/, "quiz"],
      [/\b(planner|study plan)\b/, "planner"], [/\b(flashcards?|cards)\b/, "flashcards"],
      [/\b(agent mode|agent)\b/, "agent"], [/\b(progress|dashboard|status)\b/, "progress"]
    ];
    if (/\b(daily|morning)\b.*\b(briefing|focus)\b/.test(q) || q.includes("what should i study first")) {
      const goal = "Give me a daily study briefing and recommend what I should focus on first.";
      setAgentGoal(goal); setTab("agent"); setStatus("Preparing your daily study briefing…"); runAgent(goal); return true;
    }
    if (/\b(open|show|go to|switch to|take me to)\b/.test(q)) {
      const match = routes.find(([pattern]) => pattern.test(q));
      if (match) { setTab(match[1]); setStatus("Voice command: opened " + match[1] + "."); return true; }
    }
    if (/\b(create|generate|make)\b.*\b(quiz|questions)\b/.test(q)) {
      const topic = value.replace(/.*\b(about|on|for)\b\s+/i, "").trim();
      if (topic && topic !== value) setQuizTopic(topic);
      setTab("quiz"); setStatus("Quiz workspace opened from your voice command."); return true;
    }
    return false;
  }

  function voiceInput() {
    const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!Recognition) { setStatus("Voice input is not supported in this browser. Try Chrome or Edge."); return; }
    const recognition = new Recognition(); recognition.lang = "en-IN"; recognition.interimResults = false;
    recognition.onstart = () => setListening(true);
    recognition.onend = () => setListening(false);
    recognition.onerror = () => { setListening(false); setStatus("Microphone permission or voice recognition failed."); };
    recognition.onresult = event => {
      const text = event.results[0][0].transcript;
      if (!handleVoiceCommand(text)) { setQuestion(text); ask(text); }
    };
    recognition.start();
  }

  const metrics = useMemo(() => [
    ["AI ENGINE", system?.ai_engine?.toUpperCase() || "CHECKING"],
    ["STUDY TASKS", `${done}/${tasks.length} DONE`],
    ["SAVED NOTES", String(notes.length)],
    ["DOCUMENT", doc ? "LOADED" : "NONE"]
  ], [system, done, tasks.length, notes.length, doc]);

  return <div className="app-shell">
    <aside className={`sidebar ${mobileNav ? "mobile-open" : ""}`}>
      <div className="brand"><span className="brand-mark"><Sparkles size={20}/></span><div>JARVIS <small>PERSONAL INTELLIGENCE</small></div><button className="mobile-close" onClick={() => setMobileNav(false)}><X/></button></div>
      <button className="new-chat" onClick={newConversation}><Plus size={17}/> New conversation</button>
      <div className="nav-label">COMMAND CENTER</div>
      {NAV.map(([id, label, Icon]) => <button key={id} className={`nav-item ${tab === id ? "active" : ""}`} onClick={() => { setTab(id); setMobileNav(false); }}><Icon size={18}/><span>{label}</span>{id === "planner" && pending > 0 && <i>{pending}</i>}</button>)}
      <div className="sidebar-bottom"><div className="connection"><span className={system?.ai_configured ? "dot online" : "dot"}/><div><b>{system?.ai_configured ? "AI PROVIDER SELECTED" : "LOCAL STANDBY"}</b><small>{system?.ai_engine || "Checking connection"}</small></div></div><div className="version">JARVIS CORE · VERSION 5.0.0</div></div>
    </aside>
    {mobileNav && <button className="scrim" aria-label="Close navigation" onClick={() => setMobileNav(false)}/>}
    <main className="main-area">
      <header className="topbar"><button className="menu-button" onClick={() => setMobileNav(true)}><Command/></button><div><div className="eyebrow">PERSONAL AI COMMAND CENTER</div><h1>{pageTitle}</h1></div><div className="top-actions"><span className={`system-pill ${system?.ai_configured ? "good" : ""}`}><Activity size={14}/>{system?.ai_configured ? "AI CONFIGURED" : "STANDBY"}</span><button className={`icon-button ${speak ? "selected" : ""}`} title="Toggle spoken replies" onClick={() => setSpeak(v => !v)}>{speak ? <Volume2 size={18}/> : <VolumeX size={18}/>}</button></div></header>
      <section className="telemetry">{metrics.map(([label, value]) => <div key={label}><small>{label}</small><b>{value}</b></div>)}</section>
      {status && <div className="toast">{status}<button onClick={() => setStatus("")}><X size={15}/></button></div>}

      {tab === "chat" && <section className="workspace chat-workspace">
        <div className="chat-heading"><div><span className="section-kicker">YOUR AI PARTNER</span><h2>What shall we work on?</h2><p>Ask a question, learn a concept, plan your day, or work with your study material.</p></div><div className="reactor"><div className="reactor-inner"><Sparkles size={30}/><b>J</b></div></div></div>
        {messages.length === 0 ? <div className="suggestions">{[
          ["Explain a topic","Explain a difficult topic step by step with an example."],
          ["Exam revision","Create exam-ready revision notes for an important topic."],
          ["Plan my day","Help me decide what to study first today."],
          ["Coding help","Help me debug or understand a programming problem."]
        ].map(([title, text]) => <button key={title} onClick={() => ask(text)}><Sparkles size={16}/><b>{title}</b><span>{text}</span></button>)}</div> : <div className="messages">{messages.map((m, i) => <article key={i} className={`message ${m.role}`}><div className="avatar">{m.role === "ai" ? <Sparkles size={17}/> : "YOU"}</div><div className="message-content"><div className="message-label">{m.role === "ai" ? "JARVIS" : "YOU"}{m.model && <small>{m.model}</small>}{m.offline && <small>OFFLINE MODE</small>}</div><div className="message-text">{m.text}</div>{m.sources?.length > 0 && <small className="source-line">Source: {m.sources.map(s => s.filename).join(", ")}</small>}</div></article>)}{busy && <div className="thinking"><LoaderCircle className="spin" size={17}/> JARVIS is thinking…</div>}<div ref={bottomRef}/></div>}
        <div className="composer-wrap"><div className="mode-row"><span>RESPONSE MODE</span><select value={task} onChange={e => setTask(e.target.value)}><option value="answer">Answer</option><option value="summary">Exam summary</option><option value="notes">Revision notes</option><option value="quiz">5-question quiz</option><option value="flashcards">Flashcards</option></select>{doc && <span className="attached"><FileText size={13}/>{pdfName}<button onClick={removeDocument} title="Remove saved PDF"><X size={13}/></button></span>}</div><div className="composer"><textarea value={question} onChange={e => setQuestion(e.target.value)} onKeyDown={e => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); ask(); } }} placeholder="Message JARVIS… (Enter to send, Shift+Enter for new line)" rows={2}/><div className="composer-actions"><button className={`icon-button ${listening ? "selected" : ""}`} title="Voice input" onClick={voiceInput}>{listening ? <MicOff size={18}/> : <Mic size={18}/>}</button><button className="send-button" disabled={busy || !question.trim()} onClick={() => ask()}><Send size={17}/> Send</button></div></div><div className="composer-foot"><span><Zap size={12}/> AI responses require Gemini or Ollama</span><span>JARVIS 5.0 · Private local storage</span></div></div>
      </section>}

      {tab === "quiz" && <section className="workspace">
        <div className="page-intro"><span className="section-kicker">ACTIVE RECALL · EXAM PRACTICE</span><h2>Quiz Me</h2><p>Generate five multiple-choice questions with answers and explanations. Attach a PDF in PDF Study to make the quiz document-focused.</p></div>
        <div className="panel quiz-panel"><h3><Brain size={18}/> Build your quiz</h3><label htmlFor="quiz-topic">Topic or subject</label><input id="quiz-topic" value={quizTopic} onChange={e => setQuizTopic(e.target.value)} onKeyDown={e => { if (e.key === "Enter" && !busy) generateQuiz(); }} placeholder="e.g. RSA, Natural Language Processing, Machine Learning"/>
          {doc && <p className="muted">Source PDF attached: {pdfName}. Questions will be grounded in this document.</p>}
          <button className="primary-button" disabled={busy || !quizTopic.trim()} onClick={generateQuiz}><Brain size={16}/>{busy ? "Generating quiz…" : "Generate 5 questions"}</button></div>
        {quizResult ? <div className="panel result-panel"><div className="result-heading"><CheckCircle2 size={18}/> Your quiz is ready <span>5 QUESTIONS</span></div><pre>{quizResult}</pre><button className="secondary-button" onClick={generateQuiz} disabled={busy}><RefreshCw size={15}/> Generate another quiz</button></div> : <div className="empty-state"><Brain size={24}/><p>Your generated questions and explanations will appear here.</p></div>}
      </section>}

      {tab === "pdf" && <section className="workspace"><div className="page-intro"><span className="section-kicker">DOCUMENT INTELLIGENCE</span><h2>Study with your PDFs</h2><p>Upload a text-based PDF, then ask questions grounded in its extracted content.</p></div><div className="panel upload-panel"><div className="upload-icon"><FileText size={28}/></div><h3>{doc ? pdfName : "Upload your study material"}</h3><p>PDF only · maximum 15 MB · up to 200 pages. Scanned-image PDFs need OCR and are not supported yet.</p><input ref={fileRef} type="file" accept="application/pdf,.pdf" hidden onChange={e => uploadPdf(e.target.files?.[0])}/><button className="primary-button" onClick={() => fileRef.current?.click()} disabled={busy}><FolderOpen size={17}/> {doc ? "Choose another PDF" : "Select PDF"}</button>{doc && <div className="document-stats"><span>{doc.pages} pages</span><span>{doc.characters.toLocaleString()} extracted characters</span><span className="success"><CheckCircle2 size={14}/> Ready for questions</span></div>}</div>{doc && <div className="panel pdf-actions"><div className="section-row"><h3>Ask your document</h3><button className="secondary-button" onClick={removeDocument}><Trash2 size={14}/> Remove PDF</button></div><p>JARVIS will use the extracted PDF text as its primary source.</p><div className="quick-questions">{["Summarize this PDF unit by unit","List the important exam questions","Explain the hardest topics simply","Create a 10-question quiz from this PDF"].map(q => <button key={q} onClick={() => { setTab("chat"); ask(q, q.includes("quiz") ? "quiz" : q.includes("Summarize") ? "summary" : "answer"); }}>{q}<span>→</span></button>)}</div></div>}</section>}

      {tab === "notes" && <section className="workspace"><div className="page-intro"><span className="section-kicker">PERSONAL KNOWLEDGE</span><h2>Your notes, in one place</h2><p>Save revision notes and keep important information close.</p></div><div className="panel note-editor"><input value={noteTitle} onChange={e => setNoteTitle(e.target.value)} placeholder="Note title"/><textarea value={noteBody} onChange={e => setNoteBody(e.target.value)} placeholder="Write your note here…" rows={5}/><button className="primary-button" onClick={saveNote}><Plus size={16}/> Save note</button></div><div className="section-row"><h3>Saved notes <span>{notes.length}</span></h3></div><div className="card-grid">{notes.map(n => <article className="panel note-card" key={n.id}><div className="note-card-top"><BookOpen size={17}/><button className="icon-button danger" onClick={() => deleteNote(n.id)}><Trash2 size={16}/></button></div><h3>{n.title}</h3><p>{n.content}</p><small>Updated {new Date(n.updated_at).toLocaleString()}</small></article>)}</div>{notes.length === 0 && <Empty icon={BookOpen} text="No notes saved yet. Create your first revision note above."/>}</section>}

      {tab === "planner" && <section className="workspace"><div className="page-intro"><span className="section-kicker">FOCUS AND EXECUTION</span><h2>Build a study routine</h2><p>Add subjects, create tasks and generate a simple seven-day rotation.</p></div><div className="two-column"><div className="panel"><h3><GraduationCap size={18}/> Your subjects</h3><div className="inline-form"><input value={subjectName} onChange={e => setSubjectName(e.target.value)} placeholder="Subject name"/><input type="date" value={subjectDate} onChange={e => setSubjectDate(e.target.value)} title="Exam date"/><button className="primary-button" onClick={addSubject}><Plus size={16}/></button></div>{subjects.map(s => <div className="list-row" key={s.id}><div><b>{s.name}</b><small>{s.code || "Subject"} · {s.daily_minutes} min/day {s.exam_date ? "· Exam " + s.exam_date : ""}</small></div><button className="icon-button danger" onClick={() => deleteSubject(s.id)}><Trash2 size={15}/></button></div>)}{subjects.length === 0 && <p className="muted">Add your subjects to start planning.</p>}<button className="secondary-button full" onClick={generatePlan}><CalendarDays size={16}/> Generate 7-day plan</button></div><div className="panel"><h3><ListTodo size={18}/> Task list</h3><div className="inline-form"><input value={taskTitle} onChange={e => setTaskTitle(e.target.value)} placeholder="What needs to be done?"/><input type="date" value={taskDate} onChange={e => setTaskDate(e.target.value)}/><button className="primary-button" onClick={addTask}><Plus size={16}/></button></div>{tasks.map(t => <div className={`list-row task-row ${t.completed ? "completed" : ""}`} key={t.id}><button className="check-button" onClick={() => toggleTask(t)}>{t.completed ? <Check size={15}/> : null}</button><div><b>{t.title}</b><small>{t.subject || "General"} · {t.task_date} · {t.minutes} min</small></div><button className="icon-button danger" onClick={() => deleteTask(t.id)}><Trash2 size={15}/></button></div>)}{tasks.length === 0 && <p className="muted">No tasks yet. Add one above.</p>}</div></div>{plan.length > 0 && <div className="panel plan-panel"><h3>7-day study plan</h3><div className="plan-grid">{plan.map(p => <div key={p.day}><small>DAY {p.day} · {p.date}</small><b>{p.subject}</b><span>{p.topic}</span><strong>{p.minutes} min</strong></div>)}</div></div>}</section>}

      {tab === "flashcards" && <section className="workspace"><div className="page-intro"><span className="section-kicker">ACTIVE RECALL</span><h2>Flashcards</h2><p>Generate cards with AI from your current PDF or a general topic.</p></div><div className="flashcard-tools"><button className="primary-button" disabled={busy} onClick={generateCards}><Sparkles size={16}/> Generate 10 cards</button><span>{cards.length} saved cards</span></div>{cards.length > 0 ? <div className="flashcard-area"><button className="flashcard" onClick={() => setFlipped(v => !v)}><small>{flipped ? "ANSWER" : "QUESTION"} · CLICK TO FLIP</small><strong>{flipped ? cards[cardIndex]?.answer : cards[cardIndex]?.question}</strong><span>{flipped ? "Tap to see question" : "Tap to reveal answer"}</span></button><div className="flashcard-nav"><button className="secondary-button" onClick={() => { setCardIndex(i => (i - 1 + cards.length) % cards.length); setFlipped(false); }}>Previous</button><b>{cardIndex + 1} / {cards.length}</b><button className="secondary-button" onClick={() => { setCardIndex(i => (i + 1) % cards.length); setFlipped(false); }}>Next</button><button className="secondary-button" onClick={reviewCurrentCard}><Check size={15}/> Reviewed</button><button className="icon-button danger" title="Delete flashcard" onClick={deleteCurrentCard}><Trash2 size={15}/></button></div></div> : <Empty icon={Layers3} text="No flashcards yet. Generate a set to begin practising."/>}</section>}

      {tab === "agent" && <section className="workspace"><div className="page-intro"><span className="section-kicker">CONTROLLED AUTOMATION</span><h2>Agent Mode</h2><p>JARVIS can run a small allowlisted set of read-only tools. It cannot run shell commands, modify files or browse arbitrary URLs.</p></div><div className="panel agent-panel"><label>Describe your goal</label><textarea rows={3} value={agentGoal} onChange={e => setAgentGoal(e.target.value)}/><button className="primary-button" disabled={busy} onClick={runAgent}><Bot size={17}/> Run read-only agent</button></div>{agentResult && <div className="panel result-panel"><div className="result-heading"><CheckCircle2 size={18}/> Agent run complete <span>READ ONLY</span></div><pre>{JSON.stringify(agentResult, null, 2)}</pre></div>}<div className="tool-list">{toolsList.map(tool => <div key={tool.name}><Gauge size={17}/><span><b>{tool.name.replaceAll("_", " ")}</b><small>{tool.description}</small></span></div>)}</div></section>}

      {tab === "progress" && <section className="workspace"><div className="page-intro"><span className="section-kicker">SYSTEM OVERVIEW</span><h2>JARVIS status</h2><p>Service health, connected provider and your local study workspace.</p></div><div className="status-grid"><div className="panel status-card"><Activity/><small>AI PROVIDER</small><b>{system?.ai_engine || "Unknown"}</b><span>{system?.ai_configured ? "Configured" : "Not configured"}</span></div><div className="panel status-card"><BookOpen/><small>SAVED NOTES</small><b>{notes.length}</b><span>Stored locally</span></div><div className="panel status-card"><GraduationCap/><small>SUBJECTS</small><b>{subjects.length}</b><span>In your planner</span></div><div className="panel status-card"><CheckCircle2/><small>TASK COMPLETION</small><b>{tasks.length ? Math.round(done / tasks.length * 100) : 0}%</b><span>{done} of {tasks.length} completed</span></div></div><div className="status-grid"><div className="panel status-card"><Activity/><small>STUDY TIME · 7 DAYS</small><b>{analytics.total_minutes || 0} min</b><span>{analytics.current_streak || 0} day streak</span></div><div className="panel status-card"><Layers3/><small>FLASHCARDS</small><b>{cards.length}</b><span>Saved for active recall</span></div><div className="panel status-card"><ListTodo/><small>COMPLETION</small><b>{analyticsSummary.completion_percent || 0}%</b><span>{analyticsSummary.completed_tasks || 0} completed tasks</span></div><div className="panel status-card"><Zap/><small>STUDY EVENTS</small><b>{analyticsSummary.study_minutes || 0} min</b><span>Recorded sessions</span></div></div><div className="panel system-details"><div className="section-row"><h3>Last 7 days · study activity</h3><button className="primary-button" onClick={logStudySession}><Plus size={15}/> Log 25-minute session</button></div><div className="plan-grid">{analytics.days.map(day => <div key={day.date}><small>{day.date.slice(5)}</small><b>{day.minutes} min</b><span>{day.events} sessions</span><div style={{height:6,background:"var(--line)",borderRadius:99,overflow:"hidden"}}><div style={{height:"100%",width:`${Math.min(100, day.minutes / Math.max(30, ...analytics.days.map(x => x.minutes)) * 100)}%`,background:"var(--accent)",borderRadius:99}}/></div></div>)}</div></div><div className="panel system-details"><h3>Account</h3>{account ? <><p>Signed in as <b>{account.email}</b></p><button className="secondary-button" onClick={signOut}>Sign out</button></> : <><p>Create an account or sign in to keep your JARVIS workspace separate from other accounts.</p><div className="inline-form"><input type="email" value={authEmail} onChange={e => setAuthEmail(e.target.value)} placeholder="Email address"/><input type="password" value={authPassword} onChange={e => setAuthPassword(e.target.value)} placeholder="Password (8+ characters)"/><button className="primary-button" disabled={authBusy} onClick={submitAuth}>{authBusy ? "Please wait…" : authMode === "register" ? "Create account" : "Sign in"}</button></div><button className="secondary-button" onClick={() => setAuthMode(v => v === "login" ? "register" : "login")}>{authMode === "login" ? "Need an account? Register" : "Already registered? Sign in"}</button></>}</div><div className="panel system-details"><h3>Study preferences</h3><p>Set a daily target and preferred subject. Agent Mode uses your focus subject when recommending what to study.</p><div className="inline-form"><input type="number" min="15" max="720" value={dailyMinutesDraft} onChange={e => setDailyMinutesDraft(e.target.value)} aria-label="Daily study target in minutes"/><input value={focusSubjectDraft} onChange={e => setFocusSubjectDraft(e.target.value)} placeholder="Focus subject (optional)"/><button className="primary-button" onClick={savePreferences}>Save</button></div><small>Current target: {preferences.daily_minutes} minutes per day</small></div><div className="panel system-details"><h3>Runtime details</h3><div><span>Application</span><b>JARVIS 5.0</b></div><div><span>API</span><b>{API}</b></div><div><span>Storage</span><b>Local SQLite database</b></div><div><span>AI model</span><b>{system?.model || "Not available"}</b></div><div><span>PDF support</span><b>Text-based PDFs · 15 MB max</b></div><div><span>Agent permissions</span><b>Read-only allowlist</b></div><button className="secondary-button" onClick={refresh}><RefreshCw size={16}/> Refresh status</button></div></section>}
      <footer className="footer">JARVIS 5.0 <span>Built for learning, focus and everyday productivity.</span><span>AI can make mistakes — verify important information.</span></footer>
    </main>
  </div>;
}

function Empty({ icon: Icon, text }) { return <div className="empty-state"><Icon size={26}/><p>{text}</p></div>; }
createRoot(document.getElementById("root")).render(<App/>);