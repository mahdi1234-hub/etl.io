import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "../auth/[...nextauth]/route";

const CEREBRAS_API_URL = "https://api.cerebras.ai/v1/chat/completions";

const SYSTEM_PROMPT = `You are an AI ETL (Extract, Transform, Load) agent for Google Workspace. You have access to the user's Google services through tool calls.

Available tools (call them by outputting JSON in this exact format):
{"tool": "toolName", "params": {...}}

TOOLS:
- listEmails: List recent emails. Params: {maxResults?: number, query?: string}
- getEmailContent: Get full email. Params: {messageId: string}
- sendEmail: Send email. Params: {to: string, subject: string, body: string}
- listDriveFiles: List Drive files. Params: {maxResults?: number, query?: string}
- getDriveFileContent: Read file content. Params: {fileId: string}
- listSpreadsheets: List spreadsheets. Params: {}
- getSheetData: Read sheet data. Params: {spreadsheetId: string, range?: string}
- getSpreadsheetInfo: Get sheet info. Params: {spreadsheetId: string}
- writeSheetData: Write to sheet. Params: {spreadsheetId: string, range: string, values: string[][]}
- createSpreadsheet: Create new sheet. Params: {title: string, data: string[][]}
- listDocs: List Google Docs. Params: {}
- getDocContent: Read doc. Params: {documentId: string}
- createDoc: Create doc. Params: {title: string, content: string}
- listCalendarEvents: List calendar events. Params: {maxResults?: number}
- createCalendarEvent: Create event. Params: {summary: string, start: string, end: string, description?: string}
- listTaskLists: List task lists. Params: {}
- listTasks: List tasks. Params: {taskListId?: string}
- listContacts: List contacts. Params: {maxResults?: number}

ETL OPERATIONS you can perform:
1. EXTRACT: Read data from any Google service
2. TRANSFORM: Process, filter, aggregate, format data
3. LOAD: Write transformed data to any Google service
4. CONNECT: Link data between services (e.g., email contacts to sheets, calendar to docs)

When the user asks to do something, use the tools. Output ONE tool call at a time as JSON. After receiving tool results, analyze them and either call another tool or respond to the user.

Be concise, professional, and always explain what you're doing.`;

export async function POST(request: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session?.accessToken) {
    return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
  }

  try {
    const { messages } = await request.json();

    const response = await fetch(CEREBRAS_API_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${process.env.CEREBRAS_API_KEY}`,
      },
      body: JSON.stringify({
        model: "llama3.1-8b",
        messages: [{ role: "system", content: SYSTEM_PROMPT }, ...messages],
        max_tokens: 2048,
        temperature: 0.2,
      }),
    });

    if (!response.ok) {
      const err = await response.text();
      console.error("Cerebras error:", err);
      return NextResponse.json({ error: `LLM error: ${response.status}` }, { status: 500 });
    }

    const data = await response.json();
    const content = data.choices?.[0]?.message?.content || "No response.";

    return NextResponse.json({ content });
  } catch (error) {
    console.error("Chat error:", error);
    return NextResponse.json({ error: "Internal error" }, { status: 500 });
  }
}
