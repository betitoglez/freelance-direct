const filters = document.querySelector(".filters");
if (filters) {
  const projects = [...document.querySelectorAll(".project")];
  filters.hidden = false;
  filters.addEventListener("click", (event) => {
    const selected = event.target.closest("button");
    if (!selected) return;
    for (const button of filters.querySelectorAll("button")) {
      button.setAttribute("aria-pressed", String(button === selected));
    }
    for (const project of projects) {
      project.hidden =
        selected.dataset.filter !== "todo" &&
        project.dataset.kind !== selected.dataset.filter;
    }
    const count = projects.filter((project) => !project.hidden).length;
    const status = document.querySelector("#filter-status");
    status.textContent = status.dataset.message.replace("{count}", count);
  });
}

const form = document.querySelector("#brief");
form?.addEventListener("submit", async (event) => {
  event.preventDefault();
  const button = form.querySelector('[type="submit"]');
  if (button.disabled) return;
  const status = document.querySelector("#mail-status");
  const draft = document.querySelector("#mail-draft");
  const fields = Object.fromEntries(new FormData(form));
  if (draft) {
    const subject = encodeURIComponent(fields._subject);
    const body = encodeURIComponent(`${fields.proyecto}\r\n\r\n${fields.nombre}\r\n${fields.email}`);
    draft.href = `mailto:${draft.pathname}?subject=${subject}&body=${body}`;
    draft.hidden = true;
  }
  button.disabled = true;
  status.textContent = form.dataset.sending;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 20000);
  try {
    const response = await fetch(form.dataset.api, {
      method: "POST",
      headers: {
        Accept: "application/json",
        "Content-Type": "application/json",
      },
      body: JSON.stringify(fields),
      signal: controller.signal,
    });
    const result = await response.json();
    if (response.ok && (result.success === true || result.success === "true")) {
      status.textContent = form.dataset.sent;
      form.reset();
    } else {
      status.textContent = /activat/i.test(result.message || "")
        ? form.dataset.pending
        : form.dataset.error;
      if (draft) draft.hidden = false;
    }
  } catch {
    status.textContent = form.dataset.error;
    if (draft) draft.hidden = false;
  } finally {
    clearTimeout(timer);
    button.disabled = false;
  }
});

const languages = document.querySelector(".languages");
const languageLinks = new Map(
  [...languages.querySelectorAll("a[hreflang]")].map(link => [link.hreflang, link])
);
const preferenceKey = "freelance.direct.language";
const suggestionKey = "freelance.direct.languageSuggested";

function readSetting(key) {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function saveSetting(key, value) {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    // The language links still work when the browser blocks storage.
  }
}

languages.addEventListener("click", event => {
  const link = event.target.closest("a[hreflang]");
  if (link) saveSetting(preferenceKey, link.hreflang);
});

function suggestHomeLanguage() {
  const { pathname, hash, search } = window.location;
  if (pathname !== "/" || hash || search) return;

  const current = document.documentElement.lang;
  const savedLink = languageLinks.get(readSetting(preferenceKey));
  if (savedLink) {
    if (savedLink.hreflang !== current) window.location.replace(savedLink.href);
    return;
  }
  if (readSetting(suggestionKey)) return;

  const preferences = navigator.languages?.length ? navigator.languages : [navigator.language];
  const match = preferences
    .map(tag => tag?.toLowerCase().split("-")[0])
    .find(code => languageLinks.has(code));
  if (!match || match === current) return;

  const invitation = {
    es: "Ver la web en español",
    fr: "Voir le site en français",
    de: "Website auf Deutsch ansehen",
    it: "Visita il sito in italiano",
    pt: "Ver o site em português",
  };
  const notice = document.createElement("aside");
  notice.className = "language-suggestion wrap";
  notice.setAttribute("aria-label", "Suggested language");

  const accept = document.createElement("a");
  accept.href = languageLinks.get(match).href;
  accept.lang = accept.hreflang = match;
  accept.textContent = invitation[match];
  accept.addEventListener("click", () => saveSetting(preferenceKey, match));

  const stay = document.createElement("button");
  stay.type = "button";
  stay.textContent = "Continue in English";
  stay.addEventListener("click", () => {
    saveSetting(preferenceKey, current);
    languages.querySelector("summary").focus();
    notice.remove();
  });
  notice.append(accept, stay);
  document.querySelector(".mast").after(notice);
  saveSetting(suggestionKey, "1");
}

function syncLanguageLinks() {
  for (const link of languageLinks.values()) {
    link.hash = window.location.hash;
  }
}
syncLanguageLinks();
suggestHomeLanguage();
window.addEventListener("hashchange", syncLanguageLinks);
document.addEventListener("click", (event) => {
  if (!languages.contains(event.target)) languages.open = false;
});
languages.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && languages.open) {
    languages.open = false;
    languages.querySelector("summary").focus();
  }
});
