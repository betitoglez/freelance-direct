const MAX_BODY_BYTES = 16 * 1024;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const SITE_ORIGINS = new Set([
  "https://freelance.direct",
  "https://freelance-direct.betitoglez.chatgpt.site",
]);

function json(body, status, headers = {}) {
  return Response.json(body, {
    status,
    headers: { "Cache-Control": "no-store", ...headers },
  });
}

async function readContact(request) {
  const reader = request.body?.getReader();
  if (!reader) return null;
  const bytes = new Uint8Array(MAX_BODY_BYTES);
  let length = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    if (length + value.byteLength > bytes.length) {
      await reader.cancel();
      return null;
    }
    bytes.set(value, length);
    length += value.byteLength;
  }
  try {
    return JSON.parse(new TextDecoder().decode(bytes.subarray(0, length)));
  } catch {
    return null;
  }
}

function trimmed(value) {
  return typeof value === "string" ? value.trim() : "";
}

async function submitContact(request) {
  if (request.method !== "POST") return json({ success: false }, 405, { Allow: "POST" });
  const origin = request.headers.get("Origin");
  if (!SITE_ORIGINS.has(origin)) return json({ success: false }, 403);
  if (request.headers.get("Content-Type")?.split(";")[0] !== "application/json") {
    return json({ success: false }, 415);
  }

  const fields = await readContact(request);
  if (!fields) return json({ success: false }, 400);
  if (trimmed(fields._honey)) return json({ success: true }, 200);

  const nombre = trimmed(fields.nombre);
  const email = trimmed(fields.email);
  const proyecto = trimmed(fields.proyecto);
  const language = trimmed(fields.language);
  const subject = Object.hasOwn(contactConfig.subjects, language) && contactConfig.subjects[language];
  if (!nombre || nombre.length > 100 || !EMAIL.test(email) || email.length > 254 ||
      !proyecto || proyecto.length > 2500 || !subject) {
    return json({ success: false }, 400);
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 12_000);
  try {
    const response = await fetch(contactConfig.providerUrl, {
      method: "POST",
      headers: {
        Accept: "application/json",
        "Content-Type": "application/json",
        Origin: origin,
        Referer: origin + "/",
      },
      body: JSON.stringify({ nombre, email, proyecto, language, _subject: subject }),
      redirect: "manual",
      signal: controller.signal,
    });
    if (response.status >= 300 && response.status < 400) {
      console.error("Contact provider returned an unexpected redirect", response.status);
      return json({ success: false }, 502);
    }
    if (!response.headers.get("Content-Type")?.includes("application/json")) {
      console.error("Contact provider returned a non-JSON response", response.status);
      return json({ success: false }, 502);
    }
    const result = await response.json();
    if (response.ok && (result?.success === true || result?.success === "true")) {
      return json({ success: true }, 200);
    }
    if (response.status === 429) {
      console.error("Contact provider rate-limited the submission");
      const retryAfter = response.headers.get("Retry-After");
      return json({ success: false }, 503, retryAfter ? { "Retry-After": retryAfter } : {});
    }
    if (/activat/i.test(result?.message ?? "")) {
      return json({ success: false, message: "activation required" }, 503);
    }
    console.error("Contact provider did not accept a submission", response.status);
  } catch (error) {
    console.error("Contact provider request failed", error instanceof Error ? error.message : "Unknown error");
  } finally {
    clearTimeout(timeout);
  }
  return json({ success: false }, 502);
}

export default {
  fetch(request, env) {
    if (new URL(request.url).pathname === "/api/contact") return submitContact(request);
    return env.ASSETS.fetch(request);
  },
};
