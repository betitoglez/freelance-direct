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
      body: JSON.stringify(Object.fromEntries(new FormData(form))),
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
    }
  } catch {
    status.textContent = form.dataset.error;
  } finally {
    clearTimeout(timer);
    button.disabled = false;
  }
});

const languages = document.querySelector(".languages");
function syncLanguageLinks() {
  for (const link of languages.querySelectorAll("a")) {
    link.hash = window.location.hash;
  }
}
syncLanguageLinks();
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
