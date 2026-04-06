"use client";

import { useSession, signIn, signOut } from "next-auth/react";
import { useState, useRef, useEffect, useCallback } from "react";

interface Message {
  id: string;
  role: "user" | "assistant" | "tool";
  content: string;
  toolCall?: { action: string; params: Record<string, unknown> };
  toolResult?: unknown;
  timestamp: Date;
}

const TOOL_ICONS: Record<string, string> = {
  listEmails: "Gmail",
  getEmailContent: "Gmail",
  sendEmail: "Gmail",
  listDriveFiles: "Drive",
  getDriveFileContent: "Drive",
  listSpreadsheets: "Sheets",
  getSheetData: "Sheets",
  getSpreadsheetInfo: "Sheets",
  writeSheetData: "Sheets",
  createSpreadsheet: "Sheets",
  listDocs: "Docs",
  getDocContent: "Docs",
  createDoc: "Docs",
  listCalendarEvents: "Calendar",
  createCalendarEvent: "Calendar",
  listTaskLists: "Tasks",
  listTasks: "Tasks",
  listContacts: "Contacts",
  getUserProfile: "Profile",
};

export default function Home() {
  const { data: session, status } = useSession();

  if (status === "loading") {
    return <LoadingScreen />;
  }

  if (!session) {
    return <LoginScreen />;
  }

  return <ChatScreen session={session} />;
}

function LoadingScreen() {
  return (
    <div className="min-h-screen flex items-center justify-center">
      <div className="text-center animate-fade-in">
        <div className="flex gap-1.5 justify-center mb-4">
          <div className="w-1.5 h-1.5 rounded-full bg-white/40 typing-dot" />
          <div className="w-1.5 h-1.5 rounded-full bg-white/40 typing-dot" />
          <div className="w-1.5 h-1.5 rounded-full bg-white/40 typing-dot" />
        </div>
        <p className="text-xs tracking-[0.3em] text-white/30 uppercase" style={{ fontFamily: "Syncopate, sans-serif" }}>
          Loading
        </p>
      </div>
    </div>
  );
}

function LoginScreen() {
  return (
    <div className="min-h-screen flex flex-col items-center justify-center relative px-6">
      {/* Background image */}
      <div
        className="fixed inset-0 z-0"
        style={{
          backgroundImage: "url('https://images.unsplash.com/photo-1470071459604-3b5ec3a7fe05?q=80&w=2674&auto=format&fit=crop')",
          backgroundSize: "cover",
          backgroundPosition: "center",
          filter: "brightness(0.3) contrast(1.1)",
        }}
      />

      <div className="relative z-10 text-center max-w-2xl animate-fade-in">
        {/* Logo */}
        <div className="flex items-center justify-center gap-3 mb-12">
          <div className="w-2 h-2 bg-white rounded-full" />
          <span className="text-xs tracking-[0.3em] font-bold text-white/90" style={{ fontFamily: "Syncopate, sans-serif" }}>
            ETL.IO
          </span>
        </div>

        {/* Hero text */}
        <h1
          className="text-[clamp(3rem,10vw,10rem)] leading-[0.85] font-light italic tracking-tighter text-white/90 mb-8"
          style={{ fontFamily: "Cormorant Garamond, serif" }}
        >
          <span className="block">Infinite</span>
          <span className="block ml-[15%] text-white/40">Data</span>
          <span className="block">Flow</span>
        </h1>

        <p
          className="text-xs tracking-[0.4em] text-white/40 uppercase mb-16"
          style={{ fontFamily: "Syncopate, sans-serif" }}
        >
          Extract, Transform, Load across Google Workspace
        </p>

        {/* Google Sign In */}
        <button
          onClick={() => signIn("google")}
          className="group relative inline-flex items-center gap-3 px-10 py-4 border border-white/20 rounded-full hover:border-white/40 transition-all duration-500 hover:bg-white/5"
        >
          <svg width="18" height="18" viewBox="0 0 24 24" className="text-white/70">
            <path fill="currentColor" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.1z" />
            <path fill="currentColor" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
            <path fill="currentColor" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" />
            <path fill="currentColor" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" />
          </svg>
          <span className="text-xs tracking-[0.2em] uppercase text-white/70 group-hover:text-white transition-colors" style={{ fontFamily: "Syncopate, sans-serif" }}>
            Sign in with Google
          </span>
        </button>

        {/* Services */}
        <div className="mt-16 flex flex-wrap justify-center gap-6 text-[0.6rem] tracking-[0.15em] uppercase text-white/25" style={{ fontFamily: "Syncopate, sans-serif" }}>
          {["Gmail", "Drive", "Sheets", "Docs", "Calendar", "Tasks", "Contacts"].map((s) => (
            <span key={s}>{s}</span>
          ))}
        </div>
      </div>
    </div>
  );
}

function ChatScreen({ session }: { session: NonNullable<ReturnType<typeof useSession>["data"]> }) {
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const scrollToBottom = useCallback(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, []);

  useEffect(() => { scrollToBottom(); }, [messages, scrollToBottom]);

  useEffect(() => {
    if (textareaRef.current) {
      textareaRef.current.style.height = "auto";
      textareaRef.current.style.height = Math.min(textareaRef.current.scrollHeight, 160) + "px";
    }
  }, [input]);

  async function callGoogleAPI(action: string, params: Record<string, unknown>) {
    const res = await fetch("/api/google", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action, params }),
    });
    return res.json();
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!input.trim() || isLoading) return;

    const userText = input.trim();
    setInput("");

    const userMsg: Message = {
      id: crypto.randomUUID(),
      role: "user",
      content: userText,
      timestamp: new Date(),
    };
    setMessages((prev) => [...prev, userMsg]);
    setIsLoading(true);

    try {
      // Build history
      const history = messages.slice(-12).map((m) => ({
        role: m.role === "tool" ? "assistant" as const : m.role,
        content: m.content.slice(0, 600),
      }));

      // Call LLM
      const chatRes = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messages: [...history, { role: "user", content: userText }] }),
      });
      const chatData = await chatRes.json();
      const llmContent = chatData.content || "I could not process that request.";

      // Check for tool calls in the response
      const toolMatch = llmContent.match(/\{"tool"\s*:\s*"(\w+)"\s*,\s*"params"\s*:\s*(\{[^}]*\})\}/);

      if (toolMatch) {
        const toolAction = toolMatch[1];
        let toolParams: Record<string, unknown> = {};
        try { toolParams = JSON.parse(toolMatch[2]); } catch { /* ignore */ }

        // Show the assistant thinking
        const thinkMsg: Message = {
          id: crypto.randomUUID(),
          role: "assistant",
          content: llmContent.replace(toolMatch[0], "").trim() || `Calling ${TOOL_ICONS[toolAction] || toolAction}...`,
          toolCall: { action: toolAction, params: toolParams },
          timestamp: new Date(),
        };
        setMessages((prev) => [...prev, thinkMsg]);

        // Execute tool
        const toolResult = await callGoogleAPI(toolAction, toolParams);

        // Show tool result
        const toolMsg: Message = {
          id: crypto.randomUUID(),
          role: "tool",
          content: JSON.stringify(toolResult.result || toolResult.error, null, 2).slice(0, 3000),
          toolResult: toolResult.result || toolResult.error,
          timestamp: new Date(),
        };
        setMessages((prev) => [...prev, toolMsg]);

        // Call LLM again with tool result to generate summary
        const summaryRes = await fetch("/api/chat", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            messages: [
              ...history,
              { role: "user", content: userText },
              { role: "assistant", content: `I called ${toolAction} and got this result:\n${JSON.stringify(toolResult.result || toolResult.error).slice(0, 1500)}` },
              { role: "user", content: "Please summarize the results clearly." },
            ],
          }),
        });
        const summaryData = await summaryRes.json();

        const summaryMsg: Message = {
          id: crypto.randomUUID(),
          role: "assistant",
          content: summaryData.content || "Here are the results above.",
          timestamp: new Date(),
        };
        setMessages((prev) => [...prev, summaryMsg]);
      } else {
        // No tool call, just show the response
        const assistantMsg: Message = {
          id: crypto.randomUUID(),
          role: "assistant",
          content: llmContent,
          timestamp: new Date(),
        };
        setMessages((prev) => [...prev, assistantMsg]);
      }
    } catch (err) {
      const errorMsg: Message = {
        id: crypto.randomUUID(),
        role: "assistant",
        content: "Something went wrong. Please try again.",
        timestamp: new Date(),
      };
      setMessages((prev) => [...prev, errorMsg]);
    }

    setIsLoading(false);
  }

  const syncopate = { fontFamily: "Syncopate, sans-serif" };
  const cormorant = { fontFamily: "Cormorant Garamond, serif" };

  return (
    <div className="min-h-screen flex flex-col relative z-10">
      {/* Nav */}
      <nav className="py-6 px-8 flex items-center justify-between border-b border-white/[0.06]">
        <div className="flex items-center gap-3">
          <div className="w-2 h-2 bg-white rounded-full" />
          <span className="text-xs tracking-[0.3em] font-bold text-white/90" style={syncopate}>ETL.IO</span>
        </div>
        <div className="hidden md:flex items-center gap-8">
          {["Gmail", "Drive", "Sheets", "Docs", "Calendar"].map((s) => (
            <span key={s} className="nav-link">{s}</span>
          ))}
        </div>
        <div className="flex items-center gap-4">
          <div className="flex items-center gap-2">
            {session.user?.image && (
              <img src={session.user.image} alt="" className="w-6 h-6 rounded-full opacity-70" />
            )}
            <span className="text-[0.6rem] tracking-widest text-white/40 hidden sm:inline" style={syncopate}>
              {session.user?.name?.split(" ")[0]?.toUpperCase()}
            </span>
          </div>
          <button
            onClick={() => signOut()}
            className="text-[0.6rem] tracking-widest text-white/30 hover:text-white/60 transition-colors"
            style={syncopate}
          >
            EXIT
          </button>
        </div>
      </nav>

      {/* Chat Area */}
      <div className="flex-1 overflow-y-auto px-6 md:px-12">
        <div className="max-w-4xl mx-auto py-8 space-y-6">
          {messages.length === 0 && (
            <div className="flex flex-col items-center justify-center min-h-[60vh] text-center animate-fade-in">
              <h2
                className="text-5xl md:text-7xl font-light italic tracking-tighter text-white/80 mb-6"
                style={cormorant}
              >
                What shall we<br />
                <span className="text-white/30">transform?</span>
              </h2>
              <p className="text-xs tracking-[0.4em] text-white/30 uppercase mb-12" style={syncopate}>
                ETL across your Google Workspace
              </p>

              {/* Quick actions */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3 w-full max-w-2xl">
                {[
                  { label: "List my recent emails", icon: "Gmail" },
                  { label: "Show my Drive files", icon: "Drive" },
                  { label: "Show my calendar events", icon: "Calendar" },
                  { label: "List my spreadsheets", icon: "Sheets" },
                  { label: "Read my Google Docs", icon: "Docs" },
                  { label: "Extract emails to a spreadsheet", icon: "ETL" },
                ].map((action) => (
                  <button
                    key={action.label}
                    onClick={() => { setInput(action.label); }}
                    className="text-left p-4 border border-white/[0.06] rounded-xl hover:border-white/[0.15] hover:bg-white/[0.02] transition-all duration-500 group"
                  >
                    <span className="tool-badge text-white/30 group-hover:text-white/50 transition-colors">
                      {action.icon}
                    </span>
                    <p className="text-sm text-white/60 mt-2 group-hover:text-white/80 transition-colors" style={cormorant}>
                      {action.label}
                    </p>
                  </button>
                ))}
              </div>
            </div>
          )}

          {messages.map((msg) => (
            <div
              key={msg.id}
              className={`animate-slide-up flex ${msg.role === "user" ? "justify-end" : "justify-start"}`}
            >
              <div
                className={`max-w-[85%] ${
                  msg.role === "user"
                    ? "bg-white/[0.08] border border-white/[0.1] rounded-2xl rounded-br-sm px-5 py-3"
                    : msg.role === "tool"
                    ? "bg-white/[0.03] border border-white/[0.06] rounded-xl px-4 py-3 w-full"
                    : "bg-transparent px-1 py-2"
                }`}
              >
                {/* Tool call badge */}
                {msg.toolCall && (
                  <div className="flex items-center gap-2 mb-2">
                    <span className="tool-badge px-2 py-0.5 rounded-full bg-white/[0.06] text-white/40">
                      {TOOL_ICONS[msg.toolCall.action] || msg.toolCall.action}
                    </span>
                    <span className="text-[0.55rem] text-white/20" style={syncopate}>
                      {msg.toolCall.action}
                    </span>
                  </div>
                )}

                {/* Tool result */}
                {msg.role === "tool" && (
                  <div className="mb-2">
                    <span className="tool-badge text-white/25 mb-1 block">Tool Result</span>
                    <pre className="text-xs text-white/50 overflow-x-auto max-h-60 overflow-y-auto whitespace-pre-wrap break-words" style={{ fontFamily: "monospace" }}>
                      {msg.content}
                    </pre>
                  </div>
                )}

                {/* Message content */}
                {msg.role !== "tool" && (
                  <div className="text-sm text-white/80 leading-relaxed whitespace-pre-wrap" style={cormorant}>
                    {formatContent(msg.content)}
                  </div>
                )}

                <div className={`text-[0.5rem] mt-2 tracking-widest ${msg.role === "user" ? "text-white/20" : "text-white/15"}`} style={syncopate}>
                  {msg.timestamp.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                </div>
              </div>
            </div>
          ))}

          {isLoading && (
            <div className="flex justify-start animate-slide-up">
              <div className="flex items-center gap-2 px-4 py-3">
                <div className="flex gap-1">
                  <div className="w-1.5 h-1.5 rounded-full bg-white/30 typing-dot" />
                  <div className="w-1.5 h-1.5 rounded-full bg-white/30 typing-dot" />
                  <div className="w-1.5 h-1.5 rounded-full bg-white/30 typing-dot" />
                </div>
                <span className="text-[0.55rem] tracking-widest text-white/20" style={syncopate}>Processing</span>
              </div>
            </div>
          )}

          <div ref={messagesEndRef} />
        </div>
      </div>

      {/* Input */}
      <div className="border-t border-white/[0.06] bg-[#1a1c1a]/80 backdrop-blur-sm">
        <form onSubmit={handleSubmit} className="max-w-4xl mx-auto px-6 md:px-12 py-4">
          <div className="flex items-end gap-3 border border-white/[0.08] rounded-2xl px-4 py-3 focus-within:border-white/[0.15] transition-colors">
            <textarea
              ref={textareaRef}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); handleSubmit(e); } }}
              placeholder="Ask me to extract, transform, or load data..."
              className="flex-1 bg-transparent outline-none resize-none text-sm text-white/80 placeholder:text-white/20 max-h-40"
              style={cormorant}
              rows={1}
            />
            <button
              type="submit"
              disabled={!input.trim() || isLoading}
              className="shrink-0 w-8 h-8 rounded-full border border-white/20 flex items-center justify-center hover:bg-white/10 transition-all disabled:opacity-20"
            >
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" className="text-white/70">
                <path d="M22 2L11 13M22 2l-7 20-4-9-9-4 20-7z" />
              </svg>
            </button>
          </div>
          <div className="flex items-center justify-between mt-2 px-1">
            <p className="text-[0.5rem] tracking-widest text-white/15" style={syncopate}>
              Shift+Enter for new line
            </p>
            <p className="text-[0.5rem] tracking-widest text-white/15" style={syncopate}>
              Powered by Cerebras AI
            </p>
          </div>
        </form>
      </div>
    </div>
  );
}

function formatContent(content: string): React.ReactNode {
  const lines = content.split("\n");
  return lines.map((line, i) => {
    if (line.startsWith("**") && line.endsWith("**")) {
      return <div key={i} className="font-semibold text-white/90 mb-1">{line.replace(/\*\*/g, "")}</div>;
    }
    if (line.startsWith("- ")) {
      return (
        <div key={i} className="flex items-start gap-2 ml-2">
          <span className="text-white/30 mt-1">&#8226;</span>
          <span>{line.slice(2)}</span>
        </div>
      );
    }
    if (line.trim() === "") return <div key={i} className="h-2" />;
    return <div key={i}>{line}</div>;
  });
}
