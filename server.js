const http = require("http");
const fs = require("fs/promises");
const path = require("path");

const PORT = process.env.PORT || 3002;
const DATA_PATH = path.join(__dirname, "data.json");

function emptyState() {
  return {
    studentsObj: {},
    teamsObj: {},
    pendingObj: {}
  };
}

async function ensureDataFile() {
  try {
    await fs.access(DATA_PATH);
  } catch {
    await fs.writeFile(DATA_PATH, JSON.stringify(emptyState(), null, 2), "utf8");
  }
}

async function readData() {
  await ensureDataFile();
  const raw = await fs.readFile(DATA_PATH, "utf8");
  const parsed = JSON.parse(raw);
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    return emptyState();
  }

  return {
    studentsObj: parsed.studentsObj && typeof parsed.studentsObj === "object" ? parsed.studentsObj : {},
    teamsObj: parsed.teamsObj && typeof parsed.teamsObj === "object" ? parsed.teamsObj : {},
    pendingObj: parsed.pendingObj && typeof parsed.pendingObj === "object" ? parsed.pendingObj : {}
  };
}

async function writeData(data) {
  const normalized = {
    studentsObj: data && data.studentsObj && typeof data.studentsObj === "object" ? data.studentsObj : {},
    teamsObj: data && data.teamsObj && typeof data.teamsObj === "object" ? data.teamsObj : {},
    pendingObj: data && data.pendingObj && typeof data.pendingObj === "object" ? data.pendingObj : {}
  };

  await fs.writeFile(DATA_PATH, JSON.stringify(normalized, null, 2), "utf8");
}

function sendJson(res, code, payload) {
  res.writeHead(code, {
    "Content-Type": "application/json; charset=utf-8",
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Methods": "GET,POST,PUT,OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type"
  });
  res.end(JSON.stringify(payload));
}

async function parseBody(req) {
  let body = "";
  for await (const chunk of req) {
    body += chunk;
  }
  if (!body.trim()) return {};
  return JSON.parse(body);
}

function mimeType(filePath) {
  const ext = path.extname(filePath).toLowerCase();
  if (ext === ".html") return "text/html; charset=utf-8";
  if (ext === ".css") return "text/css; charset=utf-8";
  if (ext === ".js") return "application/javascript; charset=utf-8";
  if (ext === ".json") return "application/json; charset=utf-8";
  return "application/octet-stream";
}

async function serveStatic(req, res) {
  const urlPath = req.url === "/" ? "/index.html" : req.url;
  const relativePath = path.normalize(urlPath).replace(/^[/\\]+/, "");
  if (relativePath.includes("..")) {
    res.writeHead(403, { "Content-Type": "text/plain; charset=utf-8" });
    res.end("Forbidden");
    return;
  }

  const filePath = path.join(__dirname, relativePath);

  try {
    const content = await fs.readFile(filePath);
    res.writeHead(200, { "Content-Type": mimeType(filePath) });
    res.end(content);
  } catch {
    res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
    res.end("Not found");
  }
}

const server = http.createServer(async (req, res) => {
  try {
    if (req.method === "OPTIONS") {
      res.writeHead(204, {
        "Access-Control-Allow-Origin": "*",
        "Access-Control-Allow-Methods": "GET,POST,PUT,OPTIONS",
        "Access-Control-Allow-Headers": "Content-Type"
      });
      res.end();
      return;
    }

    if (req.url === "/api/data" && req.method === "GET") {
      const data = await readData();
      sendJson(res, 200, data);
      return;
    }

    if (req.url === "/api/data" && req.method === "POST") {
      const payload = await parseBody(req);
      const store = await readData();
      const merged = {
        studentsObj: payload.studentsObj && typeof payload.studentsObj === "object" ? payload.studentsObj : store.studentsObj,
        teamsObj: payload.teamsObj && typeof payload.teamsObj === "object" ? payload.teamsObj : store.teamsObj,
        pendingObj: payload.pendingObj && typeof payload.pendingObj === "object" ? payload.pendingObj : store.pendingObj
      };
      await writeData(merged);
      sendJson(res, 201, merged);
      return;
    }

    if (req.url === "/api/data" && req.method === "PUT") {
      const payload = await parseBody(req);
      await writeData(payload);
      sendJson(res, 200, await readData());
      return;
    }

    await serveStatic(req, res);
  } catch (error) {
    sendJson(res, 400, { error: error.message || "Bad request" });
  }
});

server.listen(PORT, async () => {
  await ensureDataFile();
  console.log(`Server running at http://localhost:${PORT}`);
  console.log(`JSON store: ${DATA_PATH}`);
});
