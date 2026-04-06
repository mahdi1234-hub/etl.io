import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "../auth/[...nextauth]/route";
import * as gapi from "@/lib/google";

export async function POST(request: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session?.accessToken) {
    return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
  }

  const token = session.accessToken;
  const { action, params } = await request.json();

  try {
    let result: unknown;

    switch (action) {
      // Gmail
      case "listEmails":
        result = await gapi.listEmails(token, params?.maxResults, params?.query);
        break;
      case "getEmailContent":
        result = await gapi.getEmailContent(token, params.messageId);
        break;
      case "sendEmail":
        result = await gapi.sendEmail(token, params.to, params.subject, params.body);
        break;

      // Drive
      case "listDriveFiles":
        result = await gapi.listDriveFiles(token, params?.maxResults, params?.query);
        break;
      case "getDriveFileContent":
        result = await gapi.getDriveFileContent(token, params.fileId);
        break;

      // Sheets
      case "listSpreadsheets":
        result = await gapi.listSpreadsheets(token);
        break;
      case "getSheetData":
        result = await gapi.getSheetData(token, params.spreadsheetId, params.range);
        break;
      case "getSpreadsheetInfo":
        result = await gapi.getSpreadsheetInfo(token, params.spreadsheetId);
        break;
      case "writeSheetData":
        result = await gapi.writeSheetData(token, params.spreadsheetId, params.range, params.values);
        break;
      case "createSpreadsheet":
        result = await gapi.createSpreadsheet(token, params.title, params.data);
        break;

      // Docs
      case "listDocs":
        result = await gapi.listDocs(token);
        break;
      case "getDocContent":
        result = await gapi.getDocContent(token, params.documentId);
        break;
      case "createDoc":
        result = await gapi.createDoc(token, params.title, params.content);
        break;

      // Calendar
      case "listCalendarEvents":
        result = await gapi.listCalendarEvents(token, params?.maxResults);
        break;
      case "createCalendarEvent":
        result = await gapi.createCalendarEvent(token, params.summary, params.start, params.end, params.description);
        break;

      // Tasks
      case "listTaskLists":
        result = await gapi.listTaskLists(token);
        break;
      case "listTasks":
        result = await gapi.listTasks(token, params?.taskListId);
        break;

      // Contacts
      case "listContacts":
        result = await gapi.listContacts(token, params?.maxResults);
        break;

      // Profile
      case "getUserProfile":
        result = await gapi.getUserProfile(token);
        break;

      default:
        return NextResponse.json({ error: `Unknown action: ${action}` }, { status: 400 });
    }

    return NextResponse.json({ result });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : String(error);
    console.error(`Google API error (${action}):`, message);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
