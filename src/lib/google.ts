import { google } from "googleapis";

function getAuth(accessToken: string) {
  const auth = new google.auth.OAuth2();
  auth.setCredentials({ access_token: accessToken });
  return auth;
}

// ============ GMAIL ============
export async function listEmails(accessToken: string, maxResults = 10, query = "") {
  const auth = getAuth(accessToken);
  const gmail = google.gmail({ version: "v1", auth });
  const res = await gmail.users.messages.list({
    userId: "me",
    maxResults,
    q: query || undefined,
  });
  const messages = res.data.messages || [];
  const details = await Promise.all(
    messages.slice(0, maxResults).map(async (msg) => {
      const detail = await gmail.users.messages.get({
        userId: "me",
        id: msg.id!,
        format: "metadata",
        metadataHeaders: ["Subject", "From", "To", "Date"],
      });
      const headers = detail.data.payload?.headers || [];
      return {
        id: msg.id,
        subject: headers.find((h) => h.name === "Subject")?.value || "(no subject)",
        from: headers.find((h) => h.name === "From")?.value || "",
        to: headers.find((h) => h.name === "To")?.value || "",
        date: headers.find((h) => h.name === "Date")?.value || "",
        snippet: detail.data.snippet || "",
      };
    })
  );
  return details;
}

export async function getEmailContent(accessToken: string, messageId: string) {
  const auth = getAuth(accessToken);
  const gmail = google.gmail({ version: "v1", auth });
  const res = await gmail.users.messages.get({
    userId: "me",
    id: messageId,
    format: "full",
  });
  const payload = res.data.payload;
  let body = "";
  if (payload?.body?.data) {
    body = Buffer.from(payload.body.data, "base64").toString("utf-8");
  } else if (payload?.parts) {
    const textPart = payload.parts.find((p) => p.mimeType === "text/plain");
    if (textPart?.body?.data) {
      body = Buffer.from(textPart.body.data, "base64").toString("utf-8");
    }
  }
  return { ...res.data, bodyText: body };
}

export async function sendEmail(accessToken: string, to: string, subject: string, body: string) {
  const auth = getAuth(accessToken);
  const gmail = google.gmail({ version: "v1", auth });
  const message = [
    `To: ${to}`,
    `Subject: ${subject}`,
    "Content-Type: text/plain; charset=utf-8",
    "",
    body,
  ].join("\n");
  const encoded = Buffer.from(message).toString("base64url");
  const res = await gmail.users.messages.send({
    userId: "me",
    requestBody: { raw: encoded },
  });
  return res.data;
}

// ============ GOOGLE DRIVE ============
export async function listDriveFiles(accessToken: string, maxResults = 20, query = "") {
  const auth = getAuth(accessToken);
  const drive = google.drive({ version: "v3", auth });
  const res = await drive.files.list({
    pageSize: maxResults,
    q: query || undefined,
    fields: "files(id, name, mimeType, modifiedTime, size, webViewLink, owners)",
    orderBy: "modifiedTime desc",
  });
  return res.data.files || [];
}

export async function getDriveFileContent(accessToken: string, fileId: string) {
  const auth = getAuth(accessToken);
  const drive = google.drive({ version: "v3", auth });
  const meta = await drive.files.get({ fileId, fields: "id,name,mimeType" });
  const mimeType = meta.data.mimeType || "";

  // For Google Docs/Sheets/Slides, export as text
  if (mimeType.includes("google-apps.document")) {
    const res = await drive.files.export({ fileId, mimeType: "text/plain" }, { responseType: "text" });
    return { ...meta.data, content: res.data as string };
  }
  if (mimeType.includes("google-apps.spreadsheet")) {
    const res = await drive.files.export({ fileId, mimeType: "text/csv" }, { responseType: "text" });
    return { ...meta.data, content: res.data as string };
  }
  if (mimeType.includes("google-apps.presentation")) {
    const res = await drive.files.export({ fileId, mimeType: "text/plain" }, { responseType: "text" });
    return { ...meta.data, content: res.data as string };
  }

  // For other files, try to download text content
  try {
    const res = await drive.files.get({ fileId, alt: "media" }, { responseType: "text" });
    return { ...meta.data, content: res.data as string };
  } catch {
    return { ...meta.data, content: "[Binary file - cannot display content]" };
  }
}

// ============ GOOGLE SHEETS ============
export async function listSpreadsheets(accessToken: string) {
  return listDriveFiles(accessToken, 20, "mimeType='application/vnd.google-apps.spreadsheet'");
}

export async function getSheetData(accessToken: string, spreadsheetId: string, range = "Sheet1") {
  const auth = getAuth(accessToken);
  const sheets = google.sheets({ version: "v4", auth });
  const res = await sheets.spreadsheets.values.get({
    spreadsheetId,
    range,
  });
  return { values: res.data.values || [], range: res.data.range };
}

export async function getSpreadsheetInfo(accessToken: string, spreadsheetId: string) {
  const auth = getAuth(accessToken);
  const sheets = google.sheets({ version: "v4", auth });
  const res = await sheets.spreadsheets.get({ spreadsheetId });
  return {
    title: res.data.properties?.title,
    sheets: res.data.sheets?.map((s) => ({
      title: s.properties?.title,
      rowCount: s.properties?.gridProperties?.rowCount,
      columnCount: s.properties?.gridProperties?.columnCount,
    })),
  };
}

export async function writeSheetData(
  accessToken: string,
  spreadsheetId: string,
  range: string,
  values: string[][]
) {
  const auth = getAuth(accessToken);
  const sheets = google.sheets({ version: "v4", auth });
  const res = await sheets.spreadsheets.values.update({
    spreadsheetId,
    range,
    valueInputOption: "USER_ENTERED",
    requestBody: { values },
  });
  return res.data;
}

export async function createSpreadsheet(accessToken: string, title: string, data: string[][]) {
  const auth = getAuth(accessToken);
  const sheets = google.sheets({ version: "v4", auth });
  const res = await sheets.spreadsheets.create({
    requestBody: {
      properties: { title },
      sheets: [{ data: [{ rowData: data.map((row) => ({ values: row.map((cell) => ({ userEnteredValue: { stringValue: cell } })) })) }] }],
    },
  });
  return { spreadsheetId: res.data.spreadsheetId, url: res.data.spreadsheetUrl };
}

// ============ GOOGLE DOCS ============
export async function listDocs(accessToken: string) {
  return listDriveFiles(accessToken, 20, "mimeType='application/vnd.google-apps.document'");
}

export async function getDocContent(accessToken: string, documentId: string) {
  const auth = getAuth(accessToken);
  const docs = google.docs({ version: "v1", auth });
  const res = await docs.documents.get({ documentId });
  // Extract text from document
  let text = "";
  const content = res.data.body?.content || [];
  for (const el of content) {
    if (el.paragraph?.elements) {
      for (const elem of el.paragraph.elements) {
        text += elem.textRun?.content || "";
      }
    }
  }
  return { title: res.data.title, text, documentId };
}

export async function createDoc(accessToken: string, title: string, content: string) {
  const auth = getAuth(accessToken);
  const docs = google.docs({ version: "v1", auth });
  const res = await docs.documents.create({ requestBody: { title } });
  const docId = res.data.documentId!;
  // Insert content
  if (content) {
    await docs.documents.batchUpdate({
      documentId: docId,
      requestBody: {
        requests: [{ insertText: { location: { index: 1 }, text: content } }],
      },
    });
  }
  return { documentId: docId, title };
}

// ============ GOOGLE CALENDAR ============
export async function listCalendarEvents(accessToken: string, maxResults = 10) {
  const auth = getAuth(accessToken);
  const calendar = google.calendar({ version: "v3", auth });
  const res = await calendar.events.list({
    calendarId: "primary",
    timeMin: new Date().toISOString(),
    maxResults,
    singleEvents: true,
    orderBy: "startTime",
  });
  return (res.data.items || []).map((e) => ({
    id: e.id,
    summary: e.summary,
    start: e.start?.dateTime || e.start?.date,
    end: e.end?.dateTime || e.end?.date,
    location: e.location,
    description: e.description,
    attendees: e.attendees?.map((a) => a.email),
  }));
}

export async function createCalendarEvent(
  accessToken: string,
  summary: string,
  start: string,
  end: string,
  description = ""
) {
  const auth = getAuth(accessToken);
  const calendar = google.calendar({ version: "v3", auth });
  const res = await calendar.events.insert({
    calendarId: "primary",
    requestBody: {
      summary,
      description,
      start: { dateTime: start },
      end: { dateTime: end },
    },
  });
  return res.data;
}

// ============ GOOGLE TASKS ============
export async function listTaskLists(accessToken: string) {
  const auth = getAuth(accessToken);
  const tasks = google.tasks({ version: "v1", auth });
  const res = await tasks.tasklists.list({ maxResults: 20 });
  return res.data.items || [];
}

export async function listTasks(accessToken: string, taskListId = "@default") {
  const auth = getAuth(accessToken);
  const tasks = google.tasks({ version: "v1", auth });
  const res = await tasks.tasks.list({ tasklist: taskListId, maxResults: 50 });
  return (res.data.items || []).map((t) => ({
    id: t.id,
    title: t.title,
    status: t.status,
    due: t.due,
    notes: t.notes,
  }));
}

// ============ USER PROFILE ============
export async function getUserProfile(accessToken: string) {
  const auth = getAuth(accessToken);
  const people = google.people({ version: "v1", auth });
  const res = await people.people.get({
    resourceName: "people/me",
    personFields: "names,emailAddresses,photos",
  });
  return res.data;
}

// ============ CONTACTS ============
export async function listContacts(accessToken: string, maxResults = 20) {
  const auth = getAuth(accessToken);
  const people = google.people({ version: "v1", auth });
  const res = await people.people.connections.list({
    resourceName: "people/me",
    pageSize: maxResults,
    personFields: "names,emailAddresses,phoneNumbers,organizations",
  });
  return (res.data.connections || []).map((c) => ({
    name: c.names?.[0]?.displayName,
    email: c.emailAddresses?.[0]?.value,
    phone: c.phoneNumbers?.[0]?.value,
    org: c.organizations?.[0]?.name,
  }));
}
