
import { useEffect, useMemo, useState } from "react";

import {
  Bot,
  LayoutDashboard,
  MessageSquare,
  FolderOpen,
  FileText,
  Settings,
  Activity,
  Cpu,
  HardDrive,
  Sun,
  Moon,
  Menu,
  Plus,
  Search,
  Bell,
  ShieldCheck,
  Zap,
  ArrowUpRight,
  Clock,
  Monitor,
  Upload,
  File,
  Trash2,
  History,
  X,
  Mic,
  Volume2,
  Check,
  Pencil,
  CalendarClock,
  Folder,
  Play,
  RefreshCw,
  AlertTriangle,
  Copy
} from "lucide-react";

import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";

import "./index.css";

const API = "http://127.0.0.1:8000";

// ==========================================
// NAVIGATION
// ==========================================

const navigation = [
  { title: "Overview", icon: LayoutDashboard },
  { title: "AI Chat", icon: MessageSquare },
  { title: "Files", icon: FolderOpen },
  { title: "Notes", icon: FileText },
  { title: "Voice Assistant", icon: Mic },
  { title: "Desktop Automation", icon: Zap },
  { title: "File Manager", icon: Folder },
  { title: "AI Daily Planner", icon: CalendarClock },
  { title: "Auto-Pilot", icon: Zap },
  { title: "System Monitor", icon: Activity },
  { title: "Settings", icon: Settings }
];

// ==========================================
// API HELPER
// ==========================================

async function api(path, options = {}) {

  const response = await fetch(`${API}${path}`, options);

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(
      data.detail || `Request failed: ${response.status}`
    );
  }

  return data;
}

function jsonRequest(method, body) {

  return {
    method,
    headers: {
      "Content-Type": "application/json"
    },
    body: JSON.stringify(body)
  };
}

// ==========================================
// MAIN APP
// ==========================================

function App() {

  // GENERAL
  const [page, setPage] = useState("Overview");

  const [theme, setTheme] = useState(
    () => localStorage.getItem("nova-theme") || "dark"
  );

  const [sidebarOpen, setSidebarOpen] = useState(false);

  const [system, setSystem] = useState(null);

  const [backend, setBackend] = useState("Checking");

  const [time, setTime] = useState(new Date());

  const [notice, setNotice] = useState("");

  // CHAT HISTORY
  const [chats, setChats] = useState([]);

  const [activeChatId, setActiveChatId] = useState(null);

  const [messages, setMessages] = useState([]);

  const [input, setInput] = useState("");

  const [sending, setSending] = useState(false);

  // PDF
  const [selectedFile, setSelectedFile] = useState(null);

  const [summary, setSummary] = useState("");

  const [summarizing, setSummarizing] = useState(false);

  const [pdfHistory, setPdfHistory] = useState([]);

  const [activeSummaryFilename, setActiveSummaryFilename] = useState("");

  const [activeSummaryId, setActiveSummaryId] = useState(null);

  const [openingSummaryId, setOpeningSummaryId] = useState(null);

  // NOTES
  const [notes, setNotes] = useState([]);

  const [noteTab, setNoteTab] = useState("notes");

  const [noteTitle, setNoteTitle] = useState("");

  const [noteContent, setNoteContent] = useState("");

  const [editingNote, setEditingNote] = useState(null);

  // TASKS
  const [tasks, setTasks] = useState([]);

  const [taskTitle, setTaskTitle] = useState("");

  const [taskDue, setTaskDue] = useState("");

  const [taskFilter, setTaskFilter] = useState("all");
  const [plannerGoal, setPlannerGoal] = useState("");
  const [plannerResponse, setPlannerResponse] = useState("");
  const [plannerLoading, setPlannerLoading] = useState(false);

  // VOICE
  const [voiceText, setVoiceText] = useState("");

  const [listening, setListening] = useState(false);

  // FILE MANAGER
  const [fileList, setFileList] = useState([]);

  const [fileQuery, setFileQuery] = useState("");

  const [workspaceUpload, setWorkspaceUpload] = useState(null);

  // NOVA AUTO-PILOT
  const [autopilotLocation, setAutopilotLocation] = useState("Downloads");
  const [autopilotFiles, setAutopilotFiles] = useState([]);
  const [autopilotScanned, setAutopilotScanned] = useState(false);
  const [autopilotLoading, setAutopilotLoading] = useState(false);
  const [autopilotApplying, setAutopilotApplying] = useState(false);
  const [autopilotHistory, setAutopilotHistory] = useState([]);
  const [duplicateGroups, setDuplicateGroups] = useState([]);
  const [duplicateSelected, setDuplicateSelected] = useState([]);
  const [duplicateScanning, setDuplicateScanning] = useState(false);
  const [duplicateDeleting, setDuplicateDeleting] = useState(false);

  // DESKTOP AUTOMATION
  const [automationActions, setAutomationActions] = useState([]);

  const [automationChoice, setAutomationChoice] = useState("");

  // ==========================================
  // THEME
  // ==========================================

  useEffect(() => {

    document.documentElement.setAttribute(
      "data-theme",
      theme
    );

    localStorage.setItem("nova-theme", theme);

  }, [theme]);

  // ==========================================
  // INITIAL DATA
  // ==========================================

  useEffect(() => {

    loadChats();
    loadNotes();
    loadTasks();
    loadPdfHistory();
    loadAutoPilotHistory();
    loadFiles("");
    loadAutomation();

    const checkSystem = async () => {

      try {

        const data = await api("/system");

        setSystem(data);

        setBackend("Online");

      } catch {

        setBackend("Offline");

      }
    };

    checkSystem();

    const systemTimer = setInterval(
      checkSystem,
      5000
    );

    const clockTimer = setInterval(
      () => setTime(new Date()),
      1000
    );

    return () => {

      clearInterval(systemTimer);

      clearInterval(clockTimer);

    };

  }, []);

  // ==========================================
  // LOAD DATA
  // ==========================================

  const loadChats = async () => {

    try {

      const data = await api("/chats");

      setChats(data);

    } catch (error) {

      console.error("Chat history:", error);

    }
  };

  const loadNotes = async () => {

    try {

      const data = await api("/notes");

      setNotes(data);

    } catch (error) {

      console.error("Notes:", error);

    }
  };

  const loadTasks = async () => {

    try {

      const data = await api("/tasks");

      setTasks(data);

    } catch (error) {

      console.error("Tasks:", error);

    }
  };

  const loadFiles = async (query = "") => {

    try {

      const data = await api(
        `/files?q=${encodeURIComponent(query)}`
      );

      setFileList(data);

    } catch (error) {

      console.error("Files:", error);

    }
  };

  const loadAutomation = async () => {

    try {

      const data = await api("/automation/actions");

      setAutomationActions(data.actions || []);

    } catch (error) {

      console.error("Automation:", error);

    }
  };

  const loadPdfHistory = async () => {

    try {

      const data = await api("/pdf-history");

      setPdfHistory(Array.isArray(data) ? data : []);

    } catch (error) {

      console.error("PDF history:", error);

    }
  };

  const openPdfSummary = async (summaryId) => {

    setOpeningSummaryId(summaryId);

    try {

      const data = await api(`/pdf-history/${summaryId}`);

      setSummary(data.summary || "");

      setActiveSummaryFilename(data.filename || "Saved PDF");
      setActiveSummaryId(data.id);

      setSelectedFile(null);

      setNotice(`Opened saved summary: ${data.filename}`);

    } catch (error) {

      setNotice(error.message);

    } finally {

      setOpeningSummaryId(null);

    }
  };

  const deletePdfSummary = async (summaryId, filename) => {

    if (!window.confirm(`Delete saved summary for "${filename}"?`)) {
      return;
    }

    try {

      await api(`/pdf-history/${summaryId}`, {
        method: "DELETE"
      });

      setPdfHistory(previous => previous.filter(item => item.id !== summaryId));

      if (summaryId === activeSummaryId) {
        setSummary("");
        setActiveSummaryFilename("");
        setActiveSummaryId(null);
      }

      setNotice("PDF summary deleted.");

    } catch (error) {

      setNotice(error.message);

    }
  };

  // ==========================================
  // CHAT HISTORY
  // ==========================================

  const newChat = async () => {

    try {

      const data = await api("/chats", {
        method: "POST"
      });

      setActiveChatId(data.id);

      setMessages([]);

      setInput("");

      setPage("AI Chat");

      setSidebarOpen(false);

      loadChats();

    } catch (error) {

      setNotice(error.message);

    }
  };

  const openChat = async (chatId) => {

    try {

      const data = await api(`/chats/${chatId}`);

      setActiveChatId(chatId);

      setMessages(data.messages || []);

      setPage("AI Chat");

      setSidebarOpen(false);

    } catch (error) {

      setNotice(error.message);

    }
  };

  const deleteChat = async (chatId) => {

    if (!window.confirm("Delete this conversation?")) {
      return;
    }

    try {

      await api(`/chats/${chatId}`, {
        method: "DELETE"
      });

      if (activeChatId === chatId) {

        setActiveChatId(null);

        setMessages([]);

      }

      loadChats();

    } catch (error) {

      setNotice(error.message);

    }
  };

  const saveMessage = async (chatId, role, text) => {

    return api(
      `/chats/${chatId}/messages`,
      jsonRequest("POST", { role, text })
    );

  };

  // ==========================================
  // AI CHAT
  // ==========================================

  const sendMessage = async () => {

    const userMessage = input.trim();

    if (!userMessage || sending) {
      return;
    }

    setInput("");

    setSending(true);

    let chatId = activeChatId;

    try {

      if (!chatId) {

        const created = await api("/chats", {
          method: "POST"
        });

        chatId = created.id;

        setActiveChatId(chatId);

      }

      setMessages(previous => [

        ...previous,

        {
          role: "user",
          text: userMessage
        },

        {
          role: "assistant",
          text: "NOVA is thinking..."
        }

      ]);

      await saveMessage(
        chatId,
        "user",
        userMessage
      );

      const response = await api(
        "/chat",
        jsonRequest("POST", {
          message: userMessage
        })
      );

      await saveMessage(
        chatId,
        "assistant",
        response.reply
      );

      setMessages(previous => {

        const updated = [...previous];

        updated[updated.length - 1] = {
          role: "assistant",
          text: response.reply
        };

        return updated;

      });

      loadChats();

    } catch (error) {

      setMessages(previous => {

        const updated = [...previous];

        updated[updated.length - 1] = {
          role: "assistant",
          text: `Sorry! ${error.message}`
        };

        return updated;

      });

    } finally {

      setSending(false);

    }
  };

  // ==========================================
  // PDF SUMMARIZER
  // ==========================================

  const handleFileSelect = (event) => {

    const file = event.target.files?.[0];

    setSelectedFile(null);

    setSummary("");

    setActiveSummaryFilename("");

    setActiveSummaryId(null);

    if (!file) {
      return;
    }

    if (
      file.type !== "application/pdf" &&
      !file.name.toLowerCase().endsWith(".pdf")
    ) {

      setNotice("Please select a valid PDF.");

      event.target.value = "";

      return;

    }

    if (file.size > 10 * 1024 * 1024) {

      setNotice("PDF must be smaller than 10 MB.");

      event.target.value = "";

      return;

    }

    setSelectedFile(file);

  };

  const summarizePDF = async () => {

    if (!selectedFile || summarizing) {
      return;
    }

    setSummarizing(true);

    setSummary("");

    const formData = new FormData();

    formData.append("file", selectedFile);

    try {

      const data = await api("/summarize", {
        method: "POST",
        body: formData
      });

      setSummary(data.summary || "");

      setActiveSummaryFilename(data.filename || selectedFile.name);

      setActiveSummaryId(data.id ?? null);

      await loadPdfHistory();

      setNotice("PDF summary generated and saved successfully.");

    } catch (error) {

      setNotice(error.message);

    } finally {

      setSummarizing(false);

    }
  };

  const resetPDF = () => {

    setSelectedFile(null);

    setSummary("");

    setActiveSummaryFilename("");

    setActiveSummaryId(null);

    const inputElement = document.getElementById(
      "nova-pdf-input"
    );

    if (inputElement) {
      inputElement.value = "";
    }

  };

  // ==========================================
  // SMART NOTES
  // ==========================================

  const saveNote = async (event) => {

    event.preventDefault();

    try {

      const body = {
        title: noteTitle,
        content: noteContent
      };

      if (editingNote) {

        await api(
          `/notes/${editingNote}`,
          jsonRequest("PUT", body)
        );

      } else {

        await api(
          "/notes",
          jsonRequest("POST", body)
        );

      }

      setNoteTitle("");

      setNoteContent("");

      setEditingNote(null);

      await loadNotes();

      setNotice("Note saved successfully.");

    } catch (error) {

      setNotice(error.message);

    }
  };

  const editNote = (note) => {

    setEditingNote(note.id);

    setNoteTitle(note.title);

    setNoteContent(note.content);

    setNoteTab("notes");

  };

  const removeNote = async (noteId) => {

    if (!window.confirm("Delete this note?")) {
      return;
    }

    try {

      await api(`/notes/${noteId}`, {
        method: "DELETE"
      });

      loadNotes();

    } catch (error) {

      setNotice(error.message);

    }
  };

  // ==========================================
  // TO-DO LIST
  // ==========================================

  const addTask = async (event) => {

    event.preventDefault();

    if (!taskTitle.trim()) {
      return;
    }

    try {

      await api(
        "/tasks",
        jsonRequest("POST", {
          title: taskTitle,
          due_date: taskDue || null,
          completed: false
        })
      );

      setTaskTitle("");

      setTaskDue("");

      loadTasks();

    } catch (error) {

      setNotice(error.message);

    }
  };

  const toggleTask = async (task) => {

    try {

      await api(
        `/tasks/${task.id}`,
        jsonRequest("PATCH", {
          completed: !Boolean(task.completed)
        })
      );

      loadTasks();

    } catch (error) {

      setNotice(error.message);

    }
  };
  const generateDailyPlan = async () => {
  setPlannerLoading(true);
  setPlannerResponse("");

  const pending = tasks
    .filter(task => !task.completed)
    .map(task => task.title);

  const prompt = `
You are NOVA, a personal AI daily planner.

Today's date: ${new Date().toLocaleDateString()}
User's goal: ${plannerGoal || "Create a balanced productive day."}

Pending tasks:
${pending.length ? pending.join("\n") : "No pending tasks"}

Create a realistic daily schedule.
Include:
1. Morning routine
2. Important tasks first
3. Study or work sessions
4. Short breaks
5. Exercise and meals
6. Evening revision
7. End-of-day review

Use simple language and clear time slots.
Do not invent fixed appointments.
`;

  try {
    const response = await api(
      "/chat",
      jsonRequest("POST", { message: prompt })
    );

    setPlannerResponse(response.reply || "No plan generated.");
  } catch (error) {
    setNotice(error.message);
  } finally {
    setPlannerLoading(false);
  }
};

  const deleteTask = async (taskId) => {

    if (!window.confirm("Delete this task?")) {
      return;
    }

    try {

      await api(`/tasks/${taskId}`, {
        method: "DELETE"
      });

      loadTasks();

    } catch (error) {

      setNotice(error.message);

    }
  };

  // ==========================================
  // TASK REMINDERS
  // ==========================================

  useEffect(() => {

    const checkReminders = () => {

      const notified = JSON.parse(
        localStorage.getItem("nova-notified-tasks") || "{}"
      );

      const now = Date.now();

      tasks.forEach(task => {

        if (
          !task.completed &&
          task.due_date &&
          new Date(task.due_date).getTime() <= now
        ) {

          const key = `${task.id}:${task.due_date}`;

          if (!notified[key]) {

            notified[key] = true;

            localStorage.setItem(
              "nova-notified-tasks",
              JSON.stringify(notified)
            );

            setNotice(`Reminder: ${task.title}`);

            if (
              "Notification" in window &&
              Notification.permission === "granted"
            ) {

              new Notification("NOVA Reminder", {
                body: task.title
              });

            }

          }

        }

      });

    };

    checkReminders();

    const timer = setInterval(
      checkReminders,
      15000
    );

    return () => clearInterval(timer);

  }, [tasks]);

  const enableReminders = async () => {

    if (!("Notification" in window)) {

      setNotice(
        "This browser does not support notifications."
      );

      return;

    }

    const permission = await Notification.requestPermission();

    if (permission === "granted") {

      setNotice("Browser reminders enabled.");

    } else {

      setNotice(
        "Permission denied. In-app reminders can still appear while NOVA is open."
      );

    }

  };

  
  // ==========================================
  // VOICE ASSISTANT
  // ==========================================

  
const startVoice = () => {
  const SpeechRecognition =
    window.SpeechRecognition ||
    window.webkitSpeechRecognition;

  if (!SpeechRecognition) {
    setNotice("Speech recognition is not supported. Try Chrome.");
    return;
  }

  const recognition = new SpeechRecognition();

  recognition.lang = "en-IN";
  recognition.interimResults = false;
  recognition.continuous = false;

  recognition.onstart = () => {
    setListening(true);
    setNotice("Listening...");
  };

  recognition.onend = () => {
    setListening(false);
  };

  recognition.onerror = (event) => {
    setListening(false);
    setNotice("Microphone error: " + event.error);
  };

  recognition.onresult = async (event) => {
    const spokenText =
      event.results[0][0].transcript.trim();

    if (!spokenText) {
      setNotice("Could not recognize your voice.");
      return;
    }

    setVoiceText("You: " + spokenText);
    setNotice("NOVA is processing your command...");

    try {
      // WINDOWS APP / FILE / FOLDER LAUNCHER
      const openMatch = spokenText.match(
        /^(?:please\s+)?open\s+(.+)$/i
      );

      if (openMatch) {
        const target = openMatch[1].trim();

        const result = await api(
          "/system/open",
          jsonRequest("POST", { target })
        );

        const answer = result.message ||
          (result.success ? "Opened successfully." : "Could not open it.");

        setVoiceText("You: " + spokenText + "\n\nNOVA: " + answer);
        setNotice(answer);

        if (result.success) {
          window.speechSynthesis.cancel();

          const speech = new SpeechSynthesisUtterance(answer);
          speech.lang = "en-IN";
          window.speechSynthesis.speak(speech);
        }

        return;
      }

      // NORMAL LOCAL AI CHAT
      const response = await api(
        "/chat",
        jsonRequest("POST", {
          message: spokenText
        })
      );

      const answer = response.reply;

      if (!answer) {
        throw new Error("AI returned an empty response.");
      }

      setVoiceText("You: " + spokenText + "\n\nNOVA: " + answer);
      setNotice("NOVA replied successfully.");

      if ("speechSynthesis" in window) {
        window.speechSynthesis.cancel();

        const speech = new SpeechSynthesisUtterance(answer);
        speech.lang = "en-IN";
        speech.rate = 1;

        window.speechSynthesis.speak(speech);
      }

    } catch (error) {
      console.error("Voice Assistant Error:", error);
      setVoiceText("Error: " + error.message);
      setNotice("Error: " + error.message);
    }
  };

  try {
    recognition.start();
  } catch (error) {
    setListening(false);
    setNotice("Could not start microphone: " + error.message);
  }
};


  const speakText = () => {
    if (!voiceText.trim()) {
      setNotice("No text available to speak.");
      return;
    }

    if (!("speechSynthesis" in window)) {
      setNotice("Text-to-speech is not supported.");
      return;
    }

    window.speechSynthesis.cancel();

    const speech =
      new SpeechSynthesisUtterance(voiceText);

    speech.lang = "en-IN";
    speech.rate = 1;

    window.speechSynthesis.speak(speech);
  };

  // ==========================================
  // FILE MANAGER
  // ==========================================

  const uploadWorkspaceFile = async () => {

    if (!workspaceUpload) {
      return;
    }

    const formData = new FormData();

    formData.append("file", workspaceUpload);

    try {

      await api("/files/upload", {
        method: "POST",
        body: formData
      });

      setWorkspaceUpload(null);

      loadFiles("");

      setNotice("File uploaded successfully.");

    } catch (error) {

      setNotice(error.message);

    }
  };

  const fileAction = async (name, action) => {

    if (
      action === "delete" &&
      !window.confirm(`Delete ${name}?`)
    ) {
      return;
    }

    let newName = null;

    if (action === "rename") {

      newName = window.prompt(
        "Enter new file name:",
        name
      );

      if (!newName || newName === name) {
        return;
      }

    }

    try {

      await api(
        "/files/action",
        jsonRequest("POST", {
          name,
          action,
          new_name: newName
        })
      );

      loadFiles();

    } catch (error) {

      setNotice(error.message);

    }
  };

  // ==========================================
  // NOVA AUTO-PILOT
  // ==========================================

  const scanAutoPilot = async () => {
    setAutopilotLoading(true);
    setAutopilotScanned(false);
    try {
      const data = await api("/autopilot/scan", jsonRequest("POST", { location: autopilotLocation }));
      setAutopilotFiles((data.files || []).map(file => ({ ...file, selected: file.move })));
      setAutopilotScanned(true);
      setNotice(`NOVA scanned ${data.count || 0} files in ${autopilotLocation}.`);
      const history = await api("/autopilot/history");
      setAutopilotHistory(history);
    } catch (error) {
      setNotice(error.message);
    } finally {
      setAutopilotLoading(false);
    }
  };

  const toggleAutoPilotFile = (name) => {
    setAutopilotFiles(previous => previous.map(file => file.name === name ? { ...file, selected: !file.selected } : file));
  };

  const applyAutoPilot = async () => {
    const moves = autopilotFiles.filter(file => file.selected && file.category !== "Other").map(file => ({ name: file.name, category: file.category }));
    if (!moves.length) { setNotice("Select at least one recognized file first."); return; }
    if (!window.confirm(`NOVA will move ${moves.length} files into category folders inside ${autopilotLocation}. Continue?`)) return;
    setAutopilotApplying(true);
    try {
      const result = await api("/autopilot/apply", jsonRequest("POST", { location: autopilotLocation, moves }));
      setNotice(`Auto-Pilot completed: ${result.moved.length} moved, ${result.skipped.length} skipped.`);
      await scanAutoPilot();
    } catch (error) {
      setNotice(error.message);
    } finally {
      setAutopilotApplying(false);
    }
  };

  const loadAutoPilotHistory = async () => {
    try { setAutopilotHistory(await api("/autopilot/history")); } catch (error) { console.error("Auto-Pilot history:", error); }
  };

  const scanDuplicates = async () => {
    setDuplicateScanning(true);
    setDuplicateGroups([]);
    setDuplicateSelected([]);
    try {
      const data = await api("/autopilot/duplicates/scan", jsonRequest("POST", { location: autopilotLocation }));
      setDuplicateGroups(data.groups || []);
      setNotice(`Duplicate scan complete: ${data.duplicate_count || 0} duplicate files found.`);
    } catch (error) {
      setNotice(error.message);
    } finally {
      setDuplicateScanning(false);
    }
  };

  const toggleDuplicateSelection = (path) => {
    setDuplicateSelected(previous => previous.includes(path)
      ? previous.filter(item => item !== path)
      : [...previous, path]);
  };

  const deleteSelectedDuplicates = async () => {
    const selectedFiles = duplicateGroups.flatMap(group => group.files.slice(1)
      .filter(file => duplicateSelected.includes(file.path))
      .map(file => ({ path: file.path, sha256: group.sha256 })));
    if (!selectedFiles.length) {
      setNotice("Select at least one duplicate copy to delete.");
      return;
    }
    const approved = window.confirm(`Permanently delete ${selectedFiles.length} selected duplicate file(s)? The first copy in each group will be kept. This cannot be undone.`);
    if (!approved) return;
    setDuplicateDeleting(true);
    try {
      const result = await api("/autopilot/duplicates/delete", jsonRequest("POST", { location: autopilotLocation, files: selectedFiles }));
      setNotice(`Deleted ${result.deleted.length} duplicate file(s); ${result.skipped.length} skipped.`);
      await scanDuplicates();
    } catch (error) {
      setNotice(error.message);
    } finally {
      setDuplicateDeleting(false);
    }
  };

  // ==========================================
  // DESKTOP AUTOMATION
  // ==========================================

  const runAutomation = async () => {

    if (!automationChoice) {
      return;
    }

    const approved = window.confirm(
      `Allow NOVA to launch ${automationChoice.replaceAll("_", " ")}?`
    );

    if (!approved) {
      return;
    }

    try {

      await api(
        "/automation/execute",
        jsonRequest("POST", {
          action: automationChoice,
          approved: true
        })
      );

      setNotice("Approved action sent to Windows.");

    } catch (error) {

      setNotice(error.message);

    }
  };

  // ==========================================
  // NAVIGATION
  // ==========================================

  const navigate = (name) => {

    setPage(name);

    setSidebarOpen(false);

    if (name === "Notes") {

      loadNotes();

      loadTasks();

    }

    if (name === "File Manager") {

      setFileQuery("");

      loadFiles("");

    }

  };

  // ==========================================
  // CALCULATED VALUES
  // ==========================================

  const cpu = Math.min(
    100,
    Math.max(0, system?.cpu_usage || 0)
  );

  const ram = Math.min(
    100,
    Math.max(0, system?.ram_usage || 0)
  );

  const pendingTasks = tasks.filter(
    task => !task.completed
  ).length;

  const visibleTasks = useMemo(() => {

    return tasks.filter(task => {

      if (taskFilter === "done") {
        return Boolean(task.completed);
      }

      if (taskFilter === "todo") {
        return !task.completed;
      }

      return true;

    });

  }, [tasks, taskFilter]);

  // ==========================================
  // USER INTERFACE
  // ==========================================

  return (

    <div className="app-shell">

      {sidebarOpen && (

        <button
          className="mobile-overlay"
          onClick={() => setSidebarOpen(false)}
          aria-label="Close menu"
        />

      )}

      {/* SIDEBAR */}

      <aside
        className={`sidebar ${
          sidebarOpen ? "sidebar-open" : ""
        }`}
      >

        <div className="brand">

          <div className="brand-logo">
            <Bot size={23} />
          </div>

          <div>
            <h2>NOVA <span>2.0</span></h2>
            <small>PERSONAL AI WORKSPACE</small>
          </div>

        </div>

        <button
          className="new-chat-button"
          onClick={newChat}
          disabled={sending}
        >
          <Plus size={17} />
          New conversation
        </button>

        <div className="nav-section">

          <p className="nav-heading">
            WORKSPACE
          </p>

          {navigation.map(item => {

            const Icon = item.icon;

            return (

              <button
                key={item.title}
                className={`nav-link ${
                  page === item.title ? "selected" : ""
                }`}
                onClick={() => navigate(item.title)}
              >

                <Icon size={18} />

                <span>{item.title}</span>

              </button>

            );

          })}

        </div>

        {/* CHAT HISTORY */}

        <div className="history-section">

          <div className="history-heading">

            <span>
              <History size={15} />
              RECENT CHATS
            </span>

            <button
              onClick={loadChats}
              title="Refresh history"
            >
              <RefreshCw size={14} />
            </button>

          </div>

          <div className="history-list">

            {chats.length === 0 && (

              <p className="history-empty">
                No conversations yet
              </p>

            )}

            {chats.map(chat => (

              <div
                className={`history-item ${
                  activeChatId === chat.id
                    ? "history-active"
                    : ""
                }`}
                key={chat.id}
              >

                <button
                  className="history-open"
                  onClick={() => openChat(chat.id)}
                  title={chat.title}
                >

                  <MessageSquare size={14} />

                  <span>{chat.title}</span>

                </button>

                <button
                  className="history-delete"
                  onClick={() => deleteChat(chat.id)}
                  title="Delete chat"
                >

                  <Trash2 size={13} />

                </button>

              </div>

            ))}

          </div>

        </div>

        <div className="sidebar-bottom">

          <div className="privacy-card">

            <ShieldCheck size={18} />

            <div>
              <b>Private workspace</b>
              <small>Local-first architecture</small>
            </div>

          </div>

          <div className="user-profile">

            <div className="user-avatar">N</div>

            <div>
              <b>NOVA User</b>
              <small>Personal account</small>
            </div>

          </div>

        </div>

      </aside>

      {/* MAIN AREA */}

      <main className="main-area">

        {/* TOPBAR */}

        <header className="topbar">

          <div className="topbar-left">

            <button
              className="icon-button mobile-menu"
              onClick={() => setSidebarOpen(true)}
            >
              <Menu size={19} />
            </button>

            <div className="breadcrumbs">

              <span>Workspace</span>

              <span>/</span>

              <b>{page}</b>

            </div>

          </div>

          <div className="topbar-actions">

            <div className="backend-status">

              <span
                className={`status-dot ${
                  backend === "Online"
                    ? "online"
                    : "offline"
                }`}
              />

              {backend}

            </div>

            <button
              className="icon-button"
              title="Notifications"
              onClick={enableReminders}
            >
              <Bell size={18} />
            </button>

            <div className="top-divider" />

            <button
              className="icon-button theme-button"
              title="Change theme"
              onClick={() =>
                setTheme(
                  theme === "light" ? "dark" : "light"
                )
              }
            >

              {theme === "light"
                ? <Moon size={18} />
                : <Sun size={18} />
              }

            </button>

          </div>

        </header>

        <div className="page-content">

          {/* NOTICE */}

          {notice && (

            <div className="notice-banner">

              <span>{notice}</span>

              <button onClick={() => setNotice("")}>
                <X size={16} />
              </button>

            </div>

          )}

          {/* ================================= */}
          {/* OVERVIEW */}
          {/* ================================= */}

          {page === "Overview" && (

            <>

              <div className="page-title-row">

                <div>
                  <h1>Overview</h1>
                  <p>
                    Welcome to your personal AI workspace.
                  </p>
                </div>

                <div className="date-label">

                  <Clock size={15} />

                  {time.toLocaleDateString(undefined, {
                    weekday: "short",
                    day: "numeric",
                    month: "short",
                    year: "numeric"
                  })}

                </div>

              </div>

              <section className="metric-grid">

                <MetricCard
                  title="CPU Usage"
                  value={system ? `${system.cpu_usage}%` : "--"}
                  detail="Live processor utilization"
                  icon={<Cpu size={18} />}
                  progress={cpu}
                />

                <MetricCard
                  title="Memory Usage"
                  value={system ? `${system.ram_usage}%` : "--"}
                  detail={
                    system
                      ? `${system.ram_total_gb} GB total RAM`
                      : "Waiting for data"
                  }
                  icon={<HardDrive size={18} />}
                  progress={ram}
                />

                <MetricCard
                  title="Backend Service"
                  value={backend}
                  detail="FastAPI · localhost:8000"
                  icon={<Activity size={18} />}
                  status={backend === "Online"}
                />

                <MetricCard
                  title="Pending Tasks"
                  value={pendingTasks}
                  detail="Saved in local database"
                  icon={<Check size={18} />}
                  status={true}
                />

              </section>

              <section className="dashboard-grid">

                <div className="dashboard-card performance-card">

                  <div className="card-heading">

                    <div>
                      <h3>System performance</h3>
                      <p>Live resource utilization</p>
                    </div>

                    <span className="live-label">
                      LIVE
                    </span>

                  </div>

                  <ProgressRow
                    label="CPU"
                    value={cpu}
                  />

                  <ProgressRow
                    label="RAM"
                    value={ram}
                  />

                  <div className="performance-note">

                    <Monitor size={15} />

                    <span>
                      Monitoring your local computer
                    </span>

                  </div>

                  <p className="muted-line">
                    GPU: {
                      system?.gpu?.available
                        ? `${system.gpu.name} · ${system.gpu.utilization}%`
                        : "Not detected. NVIDIA nvidia-smi required."
                    }
                  </p>

                </div>

                <div className="dashboard-card quick-card">

                  <div className="card-heading">

                    <div>
                      <h3>Quick actions</h3>
                      <p>Access your workspace</p>
                    </div>

                  </div>

                  <div className="quick-actions">

                    <button onClick={newChat}>
                      <MessageSquare size={18} />
                      <span>Start AI chat</span>
                      <ArrowUpRight size={15} />
                    </button>

                    <button onClick={() => navigate("Files")}>
                      <FolderOpen size={18} />
                      <span>PDF Summarizer</span>
                      <ArrowUpRight size={15} />
                    </button>

                    <button onClick={() => navigate("Notes")}>
                      <FileText size={18} />
                      <span>Smart Notes</span>
                      <ArrowUpRight size={15} />
                    </button>

                    <button onClick={() => navigate("Voice Assistant")}>
                      <Mic size={18} />
                      <span>Voice Assistant</span>
                      <ArrowUpRight size={15} />
                    </button>

                  </div>

                </div>

              </section>

              <section className="dashboard-card activity-card">

                <div className="card-heading">
                  <div>
                    <h3>NOVA modules</h3>
                    <p>Available workspace features</p>
                  </div>
                </div>

                <div className="module-grid">

                  {navigation.slice(1).map(item => {

                    const Icon = item.icon;

                    return (

                      <button
                        className="module-tile"
                        key={item.title}
                        onClick={() => navigate(item.title)}
                      >

                        <Icon size={20} />

                        <b>{item.title}</b>

                        <span>Open module →</span>

                      </button>

                    );

                  })}

                </div>

              </section>

            </>

          )}

          {/* ================================= */}
          {/* AI CHAT */}
          {/* ================================= */}

          {page === "AI Chat" && (

            <section className="dashboard-card chat-page">

              <div className="card-heading">

                <div>
                  <h3>NOVA Assistant</h3>
                  <p>
                    {activeChatId
                      ? "Saved conversation"
                      : "Your personal AI companion"
                    }
                  </p>
                </div>

                <span className="local-label">
                  <ShieldCheck size={13} />
                  LOCAL AI
                </span>

              </div>

              <div className="chat-messages">

                {messages.length === 0 ? (

                  <div className="chat-empty">

                    <Bot size={34} />

                    <h2>How can I help you today?</h2>

                    <p>Start a conversation with NOVA.</p>

                  </div>

                ) : (

                  messages.map((message, index) => (

                    <div
                      className={`chat-message ${message.role}`}
                      key={index}
                    >

                      <div className="chat-avatar">

                        {message.role === "assistant"
                          ? <Bot size={18} />
                          : "U"
                        }

                      </div>

                      <div className="chat-message-content">

                        <b>
                          {message.role === "assistant"
                            ? "NOVA"
                            : "You"
                          }
                        </b>

                        <div className="markdown-content">

                          <ReactMarkdown
                            remarkPlugins={[remarkGfm]}
                          >
                            {message.text}
                          </ReactMarkdown>

                        </div>

                      </div>

                    </div>

                  ))

                )}

              </div>

              <div className="chat-composer">

                <input
                  value={input}
                  onChange={e => setInput(e.target.value)}
                  onKeyDown={e => {

                    if (
                      e.key === "Enter" &&
                      !e.shiftKey
                    ) {

                      e.preventDefault();

                      sendMessage();

                    }

                  }}
                  placeholder={
                    sending
                      ? "NOVA is thinking..."
                      : "Message NOVA..."
                  }
                  disabled={sending}
                />

                <button
                  onClick={sendMessage}
                  disabled={!input.trim() || sending}
                  title="Send message"
                >

                  {sending
                    ? "..."
                    : <ArrowUpRight size={18} />
                  }

                </button>

              </div>

              <p className="chat-disclaimer">
                Powered by local Ollama AI · Qwen 3.5 4B
              </p>

            </section>

          )}

          {/* ================================= */}
          {/* PDF SUMMARIZER */}
          {/* ================================= */}

          {page === "Files" && (

            <section className="dashboard-card files-page">

              <PageTitle
                title="PDF Summarizer"
                description="Upload and summarize documents using NOVA AI."
              />

              <div className="dashboard-card pdf-card">

                <div className="card-heading">

                  <div>
                    <h3>Document Summarizer</h3>
                    <p>
                      Understand long documents in simple language.
                    </p>
                  </div>

                  <FileText size={23} />

                </div>

                <div className="pdf-upload-area">

                  <Upload size={40} />

                  <h2>Upload your PDF</h2>

                  <p>Select a document to generate an AI summary.</p>

                  <p className="pdf-limit">
                    PDF only · Maximum file size 10 MB
                  </p>

                  <input
                    id="nova-pdf-input"
                    type="file"
                    accept=".pdf,application/pdf"
                    onChange={handleFileSelect}
                    disabled={summarizing}
                  />

                  {selectedFile && (

                    <div className="selected-pdf">

                      <File size={20} />

                      <div>
                        <b>{selectedFile.name}</b>

                        <small>
                          {(selectedFile.size / (1024 * 1024)).toFixed(2)} MB
                        </small>
                      </div>

                    </div>

                  )}

                  <div className="pdf-actions">

                    <button
                      className="pdf-summarize-button"
                      onClick={summarizePDF}
                      disabled={!selectedFile || summarizing}
                    >

                      {summarizing
                        ? "Generating summary..."
                        : "Summarize PDF"
                      }

                    </button>

                    <button
                      className="pdf-reset-button"
                      onClick={resetPDF}
                      disabled={summarizing}
                    >
                      Reset
                    </button>

                  </div>

                </div>

                {summarizing && (

                  <div className="pdf-loading">

                    <div className="loading-spinner" />

                    <b>NOVA is reading your document...</b>

                    <p>
                      Your local AI is generating the summary.
                    </p>

                  </div>

                )}

                {summary && (

                  <div className="pdf-summary">

                    <div className="card-heading">
                      <div>
                        <h3>Document Summary</h3>
                        <p>{activeSummaryFilename || selectedFile?.name || "Saved PDF"}</p>
                      </div>

                      <span className="local-label">
                        COMPLETED
                      </span>
                    </div>

                    <div className="markdown-content">

                      <ReactMarkdown
                        remarkPlugins={[remarkGfm]}
                      >
                        {summary}
                      </ReactMarkdown>

                    </div>

                  </div>

                )}

                <div className="pdf-history-section">
                  <div className="card-heading">
                    <div>
                      <h3>Saved PDF History</h3>
                      <p>Your summaries remain available after restarting NOVA.</p>
                    </div>
                    <button
                      className="secondary-button"
                      onClick={loadPdfHistory}
                      title="Refresh PDF history"
                    >
                      <RefreshCw size={15} />
                      Refresh
                    </button>
                  </div>

                  {pdfHistory.length > 0 ? (
                    <div className="file-list">
                      {pdfHistory.map(item => (
                        <div className="file-row" key={item.id}>
                          <FileText size={18} />
                          <div>
                            <b>{item.filename}</b>
                            <small>
                              {item.pages} pages · {new Date(item.created_at).toLocaleString()}
                            </small>
                          </div>
                          <button
                            className="secondary-button"
                            onClick={() => openPdfSummary(item.id)}
                            disabled={openingSummaryId === item.id}
                          >
                            {openingSummaryId === item.id ? "Opening..." : "Open"}
                          </button>
                          <button
                            className="danger-icon"
                            onClick={() => deletePdfSummary(item.id, item.filename)}
                            title="Delete saved summary"
                          >
                            <Trash2 size={15} />
                          </button>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <EmptyState text="No saved PDF summaries yet. Summarize a PDF to add it here." />
                  )}
                </div>

              </div>

              <p className="chat-disclaimer">
                Documents are processed through your NOVA backend and Ollama.
              </p>

            </section>

          )}

          {/* ================================= */}
          {/* SMART NOTES AND TO-DO */}
          {/* ================================= */}

          {page === "Notes" && (

            <section className="dashboard-card padded">

              <PageTitle
                title="Smart Notes & To-Do"
                description="Create notes, manage tasks and set reminders."
              />

              <div className="tabs">

                <button
                  className={noteTab === "notes" ? "active" : ""}
                  onClick={() => setNoteTab("notes")}
                >
                  Smart Notes ({notes.length})
                </button>

                <button
                  className={noteTab === "tasks" ? "active" : ""}
                  onClick={() => setNoteTab("tasks")}
                >
                  To-Do List ({pendingTasks} pending)
                </button>

              </div>

              {noteTab === "notes" ? (

                <div className="notes-layout">

                  <form
                    className="editor-card"
                    onSubmit={saveNote}
                  >

                    <h3>
                      {editingNote
                        ? "Edit note"
                        : "Create a note"
                      }
                    </h3>

                    <input
                      required
                      value={noteTitle}
                      onChange={e => setNoteTitle(e.target.value)}
                      placeholder="Note title"
                    />

                    <textarea
                      rows="8"
                      value={noteContent}
                      onChange={e => setNoteContent(e.target.value)}
                      placeholder="Write your notes here..."
                    />

                    <div className="button-row">

                      <button
                        className="primary-button"
                        type="submit"
                      >
                        {editingNote
                          ? "Update note"
                          : "Save note"
                        }
                      </button>

                      {editingNote && (

                        <button
                          className="secondary-button"
                          type="button"
                          onClick={() => {

                            setEditingNote(null);

                            setNoteTitle("");

                            setNoteContent("");

                          }}
                        >
                          Cancel
                        </button>

                      )}

                    </div>

                  </form>

                  <div className="note-grid">

                    {notes.map(note => (

                      <article
                        className="note-card"
                        key={note.id}
                      >

                        <h3>{note.title}</h3>

                        <p>
                          {note.content || "No content"}
                        </p>

                        <small>
                          Updated: {
                            new Date(note.updated_at).toLocaleString()
                          }
                        </small>

                        <div className="button-row">

                          <button
                            className="secondary-button"
                            onClick={() => editNote(note)}
                          >
                            <Pencil size={14} />
                            Edit
                          </button>

                          <button
                            className="danger-button"
                            onClick={() => removeNote(note.id)}
                          >
                            <Trash2 size={14} />
                            Delete
                          </button>

                        </div>

                      </article>

                    ))}

                    {notes.length === 0 && (
                      <EmptyState text="No notes yet. Create your first note." />
                    )}

                  </div>

                </div>

              ) : (

                <>

                  <div className="reminder-row">

                    <div>
                      <b>Task reminders</b>

                      <p>
                        Notifications work while NOVA is open.
                      </p>
                    </div>

                    <button
                      className="secondary-button"
                      onClick={enableReminders}
                    >
                      <Bell size={15} />
                      Enable reminders
                    </button>

                  </div>

                  <form
                    className="task-form"
                    onSubmit={addTask}
                  >

                    <input
                      required
                      value={taskTitle}
                      onChange={e => setTaskTitle(e.target.value)}
                      placeholder="What do you need to do?"
                    />

                    <input
                      type="datetime-local"
                      value={taskDue}
                      onChange={e => setTaskDue(e.target.value)}
                    />

                    <button
                      className="primary-button"
                      type="submit"
                    >
                      <Plus size={16} />
                      Add task
                    </button>

                  </form>

                  <div className="filter-row">

                    <button
                      className={taskFilter === "all" ? "active" : ""}
                      onClick={() => setTaskFilter("all")}
                    >
                      All
                    </button>

                    <button
                      className={taskFilter === "todo" ? "active" : ""}
                      onClick={() => setTaskFilter("todo")}
                    >
                      Pending
                    </button>

                    <button
                      className={taskFilter === "done" ? "active" : ""}
                      onClick={() => setTaskFilter("done")}
                    >
                      Completed
                    </button>

                  </div>

                  <div className="task-list">

                    {visibleTasks.map(task => {

                      const overdue =
                        !task.completed &&
                        task.due_date &&
                        new Date(task.due_date) < new Date();

                      return (

                        <div
                          className={`task-item ${
                            task.completed ? "task-completed" : ""
                          }`}
                          key={task.id}
                        >

                          <button
                            className="check-task"
                            onClick={() => toggleTask(task)}
                            title="Complete task"
                          >
                            {task.completed && <Check size={15} />}
                          </button>

                          <div className="task-copy">

                            <b>{task.title}</b>

                            {task.due_date && (

                              <small className={overdue ? "overdue" : ""}>

                                <CalendarClock size={13} />

                                {new Date(
                                  task.due_date
                                ).toLocaleString()}

                                {overdue ? " · Overdue" : ""}

                              </small>

                            )}

                          </div>

                          <button
                            className="danger-icon"
                            onClick={() => deleteTask(task.id)}
                            title="Delete task"
                          >
                            <Trash2 size={15} />
                          </button>

                        </div>

                      );

                    })}

                    {visibleTasks.length === 0 && (
                      <EmptyState text="No tasks in this view." />
                    )}

                  </div>

                </>

              )}

            </section>

          )}

          {/* ================================= */}
          {/* AI DAILY PLANNER */}
          {/* ================================= */}

          {page === "AI Daily Planner" && (

            <section className="dashboard-card padded">

              <PageTitle
                title="AI Daily Planner"
                description="Let NOVA organize your day using your goals and pending tasks."
              />

              <div className="editor-card">

                <h3>What is your goal for today?</h3>

                <textarea
                  rows="4"
                  value={plannerGoal}
                  onChange={e => setPlannerGoal(e.target.value)}
                  placeholder="Example: Complete my cybersecurity study, practice Python and finish my project..."
                />

                <div className="button-row">

                  <button
                    className="primary-button"
                    onClick={generateDailyPlan}
                    disabled={plannerLoading}
                  >
                    <CalendarClock size={16} />
                    {plannerLoading
                      ? "Creating your plan..."
                      : "Generate My Daily Plan"
                    }
                  </button>

                </div>

              </div>

              <div className="dashboard-card">

                <div className="card-heading">
                  <div>
                    <h3>Today's Pending Tasks</h3>
                    <p>{pendingTasks} tasks remaining</p>
                  </div>
                  <Check size={20} />
                </div>

                {tasks.filter(task => !task.completed).length > 0 ? (

                  <div className="task-list">

                    {tasks
                      .filter(task => !task.completed)
                      .map(task => (

                        <div className="task-item" key={task.id}>
                          <Clock size={16} />
                          <b>{task.title}</b>
                        </div>

                      ))}

                  </div>

                ) : (

                  <EmptyState text="No pending tasks. Add tasks in Smart Notes & To-Do." />

                )}

              </div>

              {plannerLoading && (
                <div className="pdf-loading">
                  <div className="loading-spinner" />
                  <b>NOVA is planning your day...</b>
                  <p>Your local AI is preparing your schedule.</p>
                </div>
              )}

              {plannerResponse && (

                <div className="dashboard-card">

                  <div className="card-heading">
                    <div>
                      <h3>Your AI Daily Schedule</h3>
                      <p>Generated by NOVA · Local AI</p>
                    </div>
                    <CalendarClock size={22} />
                  </div>

                  <div className="markdown-content">
                    <ReactMarkdown remarkPlugins={[remarkGfm]}>
                      {plannerResponse}
                    </ReactMarkdown>
                  </div>

                </div>

              )}

              <p className="chat-disclaimer">
                Powered by Ollama · Qwen 3.5 4B · No paid API
              </p>

            </section>

          )}


          {/* ================================= */}
          {/* VOICE ASSISTANT */}
          {/* ================================= */}

          {page === "Voice Assistant" && (

            <section className="dashboard-card padded">

              <PageTitle
                title="Voice Assistant"
                description="Speak to NOVA and listen to text responses."
              />

              <div className="voice-panel">

                <div className="voice-actions">

                  <button
                    className="primary-button"
                    onClick={startVoice}
                  >
                    <Mic size={17} />

                    {listening
                      ? "Listening..."
                      : "Start speaking"
                    }

                  </button>

                  <button
                    className="secondary-button"
                    onClick={speakText}
                  >
                    <Volume2 size={17} />
                    Read text aloud
                  </button>

                  <button
                    className="secondary-button"
                    onClick={() => {

                      setVoiceText("");

                      window.speechSynthesis?.cancel();

                    }}
                  >
                    Clear
                  </button>

                </div>

                <textarea
                  rows="9"
                  value={voiceText}
                  onChange={e => setVoiceText(e.target.value)}
                  placeholder="Your recognized speech will appear here. You can also type text."
                />

              </div>

              <p className="muted-line">
                Chrome is recommended. Allow microphone permission
                when your browser asks.
              </p>

            </section>

          )}

          {/* ================================= */}
          {/* NOVA AUTO-PILOT */}
          {/* ================================= */}

          {page === "Auto-Pilot" && (
            <section className="dashboard-card padded">
              <PageTitle title="NOVA Auto-Pilot" description="Organize files on your Windows PC with local, approval-based automation." />
              <div className="automation-warning">
                <ShieldCheck size={18} />
                NOVA only scans Downloads, Desktop or Documents. It never deletes files. Review the plan before moving anything.
              </div>
              <div className="file-toolbar">
                <select value={autopilotLocation} onChange={e => { setAutopilotLocation(e.target.value); setAutopilotFiles([]); setAutopilotScanned(false); setDuplicateGroups([]); setDuplicateSelected([]); }}>
                  <option value="Downloads">Downloads</option>
                  <option value="Desktop">Desktop</option>
                  <option value="Documents">Documents</option>
                </select>
                <button className="primary-button" onClick={scanAutoPilot} disabled={autopilotLoading}>
                  <Search size={15} /> {autopilotLoading ? "Scanning..." : "Scan folder"}
                </button>
              </div>
              {autopilotScanned && (
                <>
                  <div className="card-heading">
                    <div><h3>Organization preview</h3><p>Select the files you want NOVA to organize. Files are grouped by type.</p></div>
                    <span className="local-label">PREVIEW ONLY</span>
                  </div>
                  <div className="file-list">
                    {autopilotFiles.map(file => (
                      <div className="file-row" key={file.name}>
                        <input type="checkbox" checked={Boolean(file.selected)} onChange={() => toggleAutoPilotFile(file.name)} disabled={file.category === "Other"} />
                        <File size={18} />
                        <div><b>{file.name}</b><small>{(file.size / 1024).toFixed(1)} KB · Move to: {file.category}</small></div>
                      </div>
                    ))}
                    {autopilotFiles.length === 0 && <EmptyState text="No files found in this folder." />}
                  </div>
                  <button className="primary-button" onClick={applyAutoPilot} disabled={autopilotApplying || !autopilotFiles.some(file => file.selected && file.category !== "Other")}>
                    <FolderOpen size={16} /> {autopilotApplying ? "Organizing..." : `Approve & organize ${autopilotFiles.filter(file => file.selected && file.category !== "Other").length} files`}
                  </button>
                </>
              )}
              <div className="dashboard-card" style={{ marginTop: 20, padding: 18 }}>
                <div className="card-heading">
                  <div><h3><Copy size={17} style={{ display: "inline", marginRight: 8 }} />Duplicate File Finder</h3><p>Find exact duplicate files by SHA-256 content hash. The first copy in each group is kept.</p></div>
                  <button className="primary-button" onClick={scanDuplicates} disabled={duplicateScanning || duplicateDeleting}>
                    <Search size={15} /> {duplicateScanning ? "Scanning duplicates..." : "Scan duplicates"}
                  </button>
                </div>
                {duplicateGroups.length > 0 && (
                  <>
                    <p className="muted-line">Found {duplicateGroups.reduce((sum, group) => sum + group.duplicate_count, 0)} duplicate copy/copies · Potential space to recover: {(duplicateGroups.reduce((sum, group) => sum + group.wasted_bytes, 0) / (1024 * 1024)).toFixed(2)} MB</p>
                    <div className="button-row" style={{ marginBottom: 12 }}>
                      <button
                        className="secondary-button"
                        onClick={() => setDuplicateSelected(duplicateGroups.flatMap(group => group.files.slice(1).map(file => file.path)))}
                        disabled={duplicateDeleting}
                      >
                        Select all duplicate copies
                      </button>
                      <button
                        className="secondary-button"
                        onClick={() => setDuplicateSelected([])}
                        disabled={duplicateDeleting || duplicateSelected.length === 0}
                      >
                        Clear selection
                      </button>
                      <span className="muted-line">{duplicateSelected.length} selected</span>
                    </div>
                    <div className="file-list">
                      {duplicateGroups.map((group, groupIndex) => (
                        <div key={group.sha256} style={{ padding: "12px 0", borderBottom: "1px solid var(--border, #333)" }}>
                          <b>Duplicate group {groupIndex + 1} · {(group.size / 1024).toFixed(1)} KB each</b>
                          {group.files.map((file, fileIndex) => (
                            <div className="file-row" key={file.path}>
                              {fileIndex === 0 ? <ShieldCheck size={17} /> : <input type="checkbox" checked={duplicateSelected.includes(file.path)} onChange={() => toggleDuplicateSelection(file.path)} />}
                              <div><b>{file.name}</b><small>{file.path} · {fileIndex === 0 ? "KEEP — original copy" : "Duplicate copy — selectable for deletion"}</small></div>
                            </div>
                          ))}
                        </div>
                      ))}
                    </div>
                    <button className="danger-button" onClick={deleteSelectedDuplicates} disabled={duplicateDeleting || duplicateSelected.length === 0}>
                      <Trash2 size={15} /> {duplicateDeleting ? "Deleting..." : `Delete selected duplicates (${duplicateSelected.length})`}
                    </button>
                  </>
                )}
                {duplicateGroups.length === 0 && !duplicateScanning && <EmptyState text="No duplicate scan results yet, or no duplicate files were found. Click Scan duplicates." />}
              </div>
              <div className="dashboard-card" style={{ marginTop: 20 }}>
                <div className="card-heading"><div><h3>Recent Auto-Pilot activity</h3><p>Previously moved files</p></div><button className="secondary-button" onClick={loadAutoPilotHistory}><RefreshCw size={14} /> Refresh</button></div>
                <div className="file-list">
                  {autopilotHistory.slice(0, 10).map(item => <div className="file-row" key={item.id}><Check size={16} /><div><b>{item.filename}</b><small>{item.location} → {item.destination} · {new Date(item.created_at).toLocaleString()}</small></div></div>)}
                  {autopilotHistory.length === 0 && <EmptyState text="No Auto-Pilot activity yet." />}
                </div>
              </div>
            </section>
          )}

          {/* ================================= */}
          {/* DESKTOP AUTOMATION */}
          {/* ================================= */}

          {page === "Desktop Automation" && (

            <section className="dashboard-card padded">

              <PageTitle
                title="Desktop Automation"
                description="Launch approved Windows applications."
              />

              <div className="automation-warning">

                <AlertTriangle size={18} />

                Every action requires your confirmation.
                Only allowlisted applications can be launched.

              </div>

              <div className="automation-list">

                {automationActions.map(action => (

                  <button
                    className={`automation-choice ${
                      automationChoice === action.id
                        ? "chosen"
                        : ""
                    }`}
                    key={action.id}
                    onClick={() => setAutomationChoice(action.id)}
                  >

                    <Monitor size={20} />

                    <span>
                      <b>{action.description}</b>
                      <small>{action.id}</small>
                    </span>

                    <span>
                      {automationChoice === action.id
                        ? "Selected"
                        : "Select"
                      }
                    </span>

                  </button>

                ))}

                {automationActions.length === 0 && (
                  <EmptyState text="No automation actions available." />
                )}

              </div>

              <button
                className="primary-button"
                disabled={!automationChoice}
                onClick={runAutomation}
              >
                <Play size={16} />
                Review & launch selected app
              </button>

            </section>

          )}

          {/* ================================= */}
          {/* FILE MANAGER */}
          {/* ================================= */}

          {page === "File Manager" && (

            <section className="dashboard-card padded">

              <PageTitle
                title="File Manager"
                description="Manage files inside NOVA's workspace folder."
              />

              <div className="file-toolbar">

                <div className="search-box">

                  <Search size={16} />

                  <input
                    value={fileQuery}
                    onChange={e => setFileQuery(e.target.value)}
                    onKeyDown={e => {

                      if (e.key === "Enter") {
                        loadFiles();
                      }

                    }}
                    placeholder="Search files..."
                  />

                </div>

                <button
                  className="secondary-button"
                  onClick={() => loadFiles()}
                >
                  <RefreshCw size={15} />
                  Search
                </button>

              </div>

              <div className="upload-row">

                <input
                  type="file"
                  onChange={e =>
                    setWorkspaceUpload(e.target.files?.[0] || null)
                  }
                />

                <button
                  className="primary-button"
                  disabled={!workspaceUpload}
                  onClick={uploadWorkspaceFile}
                >
                  <Upload size={15} />
                  Upload
                </button>

              </div>

              <div className="file-list">

                {fileList.map(file => (

                  <div
                    className="file-row"
                    key={file.name}
                  >

                    <File size={18} />

                    <div>
                      <b>{file.name}</b>

                      <small>
                        {(file.size / 1024).toFixed(1)} KB
                        {" · "}
                        {new Date(file.modified).toLocaleString()}
                      </small>
                    </div>

                    <button
                      className="secondary-button"
                      onClick={() => fileAction(file.name, "rename")}
                    >
                      <Pencil size={14} />
                      Rename
                    </button>

                    <button
                      className="danger-icon"
                      onClick={() => fileAction(file.name, "delete")}
                    >
                      <Trash2 size={15} />
                    </button>

                  </div>

                ))}

                {fileList.length === 0 && (
                  <EmptyState text="Workspace is empty. Upload a file to get started." />
                )}

              </div>

            </section>

          )}

          {/* ================================= */}
          {/* SYSTEM MONITOR */}
          {/* ================================= */}

          {page === "System Monitor" && (

            <section className="dashboard-card padded">

              <PageTitle
                title="System Monitor"
                description="Live CPU, RAM and GPU information."
              />

              <section className="metric-grid">

                <MetricCard
                  title="CPU Usage"
                  value={`${system?.cpu_usage ?? "--"}%`}
                  detail="Processor utilization"
                  icon={<Cpu size={18} />}
                  progress={cpu}
                />

                <MetricCard
                  title="RAM Usage"
                  value={`${system?.ram_usage ?? "--"}%`}
                  detail={
                    system
                      ? `${system.ram_used_gb} / ${system.ram_total_gb} GB used`
                      : "Waiting for data"
                  }
                  icon={<HardDrive size={18} />}
                  progress={ram}
                />

                <MetricCard
                  title="GPU Usage"
                  value={
                    system?.gpu?.available
                      ? `${system.gpu.utilization}%`
                      : "N/A"
                  }
                  detail={
                    system?.gpu?.name || "NVIDIA GPU not detected"
                  }
                  icon={<Zap size={18} />}
                />

                <MetricCard
                  title="GPU Memory"
                  value={
                    system?.gpu?.available
                      ? `${system.gpu.memory_used_mb} MB`
                      : "N/A"
                  }
                  detail={
                    system?.gpu?.available
                      ? `${system.gpu.memory_total_mb} MB total`
                      : "Requires nvidia-smi"
                  }
                  icon={<Monitor size={18} />}
                />

              </section>

              <p className="muted-line">
                GPU information requires NVIDIA drivers and nvidia-smi.
                CPU and RAM use psutil.
              </p>

              <button
                className="secondary-button"
                onClick={async () => {

                  try {

                    setSystem(await api("/system"));

                  } catch (error) {

                    setNotice(error.message);

                  }

                }}
              >
                <RefreshCw size={15} />
                Refresh now
              </button>

            </section>

          )}

          {/* ================================= */}
          {/* SETTINGS */}
          {/* ================================= */}

          {page === "Settings" && (

            <section className="dashboard-card padded">

              <PageTitle
                title="Settings"
                description="NOVA local configuration."
              />

              <div className="settings-row">

                <div>
                  <b>AI Engine</b>
                  <p>Ollama · qwen3.5:4b</p>
                </div>

                <span className="table-status good">
                  Local
                </span>

              </div>

              <div className="settings-row">

                <div>
                  <b>Database</b>
                  <p>SQLite · data/nova.db</p>
                </div>

                <span className="table-status good">
                  Enabled
                </span>

              </div>

              <div className="settings-row">

                <div>
                  <b>Theme</b>
                  <p>Change NOVA appearance.</p>
                </div>

                <button
                  className="secondary-button"
                  onClick={() =>
                    setTheme(
                      theme === "dark" ? "light" : "dark"
                    )
                  }
                >
                  {theme === "dark"
                    ? "Light mode"
                    : "Dark mode"
                  }
                </button>

              </div>

            </section>

          )}

          {/* FOOTER */}

          <footer className="app-footer">

            <span>NOVA 2.0</span>

            <span>
              <ShieldCheck size={13} />
              Private local workspace
            </span>

          </footer>

        </div>

      </main>

    </div>

  );

}

// ==========================================
// REUSABLE COMPONENTS
// ==========================================

function MetricCard({
  title,
  value,
  detail,
  icon,
  progress,
  status
}) {

  return (

    <div className="metric-card">

      <div className="metric-top">

        <span>{title}</span>

        <div className="metric-icon">
          {icon}
        </div>

      </div>

      <h2>{value}</h2>

      {progress !== undefined ? (

        <>

          <div className="metric-progress">

            <div
              style={{
                width: `${progress}%`
              }}
            />

          </div>

          <small>{detail}</small>

        </>

      ) : (

        <div className="metric-status-line">

          <span
            className={`status-dot ${
              status ? "online" : "pending-dot"
            }`}
          />

          {detail}

        </div>

      )}

    </div>

  );

}


function ProgressRow({ label, value }) {

  return (

    <div className="performance-row">

      <div className="performance-label">

        <span>{label}</span>

        <b>{value.toFixed(1)}%</b>

      </div>

      <div className="wide-progress">

        <div
          style={{
            width: `${value}%`
          }}
        />

      </div>

    </div>

  );

}


function PageTitle({ title, description }) {

  return (

    <div className="page-title-row">

      <div>
        <h1>{title}</h1>
        <p>{description}</p>
      </div>

    </div>

  );

}


function EmptyState({ text }) {

  return (

    <div className="empty-state">
      {text}
    </div>

  );

}

export default App;
