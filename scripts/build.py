"""Generate the static site and sitemap with python3 scripts/build.py."""
import argparse
import json
import shutil
from html import escape
from pathlib import Path
from string import Template
import xml.etree.ElementTree as ET

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent
DOMAIN = "https://freelance.direct/"
DEFAULT_LANGUAGE = "en"
SEARCH_CONSOLE_VERIFICATION = "FLkZxKR6uIa-cyNwfe0gdosCanck7E3bIleX15Hyb5Y"
CONTACT_EMAIL = "info@freelance.direct"
STORE = "https://apps.apple.com/app/id6835072600"
EDITIONS = {
    "es": ("Español", "es_ES", "🇪🇸"), "en": ("English", "en_GB", "🇬🇧"),
    "fr": ("Français", "fr_FR", "🇫🇷"), "de": ("Deutsch", "de_DE", "🇩🇪"),
    "it": ("Italiano", "it_IT", "🇮🇹"), "pt": ("Português", "pt_PT", "🇵🇹"),
}
SOCIAL_IMAGES = {
    "home": "estudio.webp", "web": "concepto.webp",
    "apps": "timer.webp", "timer": "timer-screen.webp",
}


def read_copy(folder, code):
    return json.loads((HERE / folder / f"{code}.json").read_text())


def language_navigation(code, routes, prefix, label, default_route):
    links = []
    alternate = []
    for other, (name, _, flag) in EDITIONS.items():
        current = ' aria-current="page"' if other == code else ""
        href = prefix + routes[other] or "./"
        links.append(
            f'<a href="{href}" lang="{other}" hreflang="{other}"{current}>'
            f'<span class="flag" aria-hidden="true">{flag}</span>{name}</a>'
        )
        alternate.append(f'<link rel="alternate" hreflang="{other}" href="{DOMAIN}{routes[other]}">')
    alternate.append(f'<link rel="alternate" hreflang="x-default" href="{DOMAIN}{default_route}">')
    picker = (f'<details class="languages"><summary><span class="sr">{escape(label)} · </span>'
              f'{code.upper()}</summary><div class="language-links">{"".join(links)}</div></details>')
    return picker, "\n    ".join(alternate)


def detail_media(kind, prefix, copy):
    assets = prefix + "assets/"
    if kind == "web":
        return (f'<figure class="detail-visual"><img src="{assets}concepto.webp" width="1200" '
                f'height="900" alt="{copy["concept_alt"]}"><figcaption>Forma Studio · {copy["concept"]}</figcaption></figure>')
    if kind == "timer":
        return (f'<div class="device-pair"><figure><img src="{assets}timer-screen.webp" width="510" '
                f'height="1109" alt="{copy["timer_alt"]}"><figcaption>iPhone</figcaption></figure>'
                f'<figure><img src="{assets}timer-watch.webp" width="422" height="514" '
                f'alt="{copy["watch_alt"]}"><figcaption>Apple Watch</figcaption></figure></div>')
    icons = (("timer", "Game Timer ±", STORE),
             ("zombie", "Escape from Zombie School", "https://apps.apple.com/app/id6814622810"),
             ("poodle", "My Poodle", "https://apps.apple.com/app/id6836995483"))
    return '<div class="app-shelf">' + "".join(
        f'<a href="{url}"><img src="{assets}{icon}.webp" alt="" width="110" height="110"><span>{name}</span></a>'
        for icon, name, url in icons) + '</div>'


def build(output_root=ROOT):
    layouts = {key: Template((HERE / f"{key}.html.in").read_text()) for key in ("layout", "page", "detail")}
    details = {code: read_copy("details", code) for code in EDITIONS}
    routes = {}
    for kind in SOCIAL_IMAGES:
        routes[kind] = {}
        for code in EDITIONS:
            base = "" if code == "es" else code + "/"
            routes[kind][code] = code + "/" if kind == "home" else base + details[code][kind]["slug"] + "/"
    sitemap = ET.Element("urlset", xmlns="http://www.sitemaps.org/schemas/sitemap/0.9")
    for code, (_, og_locale, _) in EDITIONS.items():
        raw = read_copy("locales", code)
        copy = {key: escape(value) for key, value in raw.items()}
        for kind in SOCIAL_IMAGES:
            route = routes[kind][code]
            # The default homepage is served at both / and its explicit language URL.
            default_home = kind == "home" and code == DEFAULT_LANGUAGE
            prefix = "/" if default_home else "../" * route.count("/")
            home_path = "" if kind == "home" else "/" + routes["home"][code]
            canonical = DOMAIN + route
            default_route = "" if kind == "home" else routes[kind][DEFAULT_LANGUAGE]
            picker, alternates = language_navigation(code, routes[kind], prefix, raw["language_label"], default_route)
            data = dict(copy, contact_email=CONTACT_EMAIL, prefix=prefix, home_path=home_path, language=code, canonical=canonical,
                        language_picker=picker, alternate_links=alternates, og_locale=og_locale,
                        social_image=DOMAIN + "assets/" + SOCIAL_IMAGES[kind], og_type="website")
            data["verification_meta"] = (
                f'    <meta name="google-site-verification" content="{SEARCH_CONSOLE_VERIFICATION}" />\n'
                if default_home else ""
            )
            person = {"@type": "Person", "@id": DOMAIN + "#berto", "name": "Berto González",
                      "image": DOMAIN + "assets/berto-avatar.webp", "url": DOMAIN}
            if kind == "home":
                schema = dict(person, jobTitle=raw["job"], knowsAbout=[raw[k] for k in ("web_service", "apps_service", "software", "api")])
                for key in ("web", "apps", "timer"):
                    data[key + "_url"] = prefix + routes[key][code]
                    data[key + "_title"] = escape(details[code][key]["title"])
                data["store_path"] = "/es/app/" if code == "es" else "/app/"
                data["main"] = layouts["page"].substitute(data)
            else:
                entry = details[code][kind]
                title, intro = escape(entry["title"]), escape(entry["intro"])
                case = kind == "timer"
                sections = "".join(
                    f'<section><h2>{escape(s["heading"])}</h2><p>{escape(s["body"])}</p></section>'
                    for s in entry["sections"]
                )
                links = "".join(
                    f'<a href="{prefix}{routes[k][code]}">{escape(other["title"])}</a>'
                    for k, other in details[code].items() if k != kind
                )
                page_title = f"{title} · {copy['case_label']}" if case else title
                data.update(title=page_title + " · Berto González", og_title=page_title, description=intro,
                            og_desc=intro, og_type="article" if case else "website", detail_title=title,
                            detail_intro=intro, detail_cta=escape(entry["cta"]),
                            category=copy["case_label" if case else "services"],
                            cta_url=STORE if case else home_path + "#contacto",
                            media=detail_media(kind, prefix, copy), sections=sections, related_links=links)
                data["main"] = layouts["detail"].substitute(data)
                schema = {"@type": "Article", "headline": entry["title"], "author": person, "inLanguage": code} if case else {
                    "@type": "Service", "name": entry["title"], "provider": person}
                schema.update(url=canonical, description=entry["intro"], image=data["social_image"])
            data["schema"] = json.dumps({"@context": "https://schema.org", **schema}, ensure_ascii=False, indent=2)
            output = output_root / route
            output.mkdir(parents=True, exist_ok=True)
            html = layouts["layout"].substitute(data)
            (output / "index.html").write_text(html)
            if default_home:
                (output_root / "index.html").write_text(html)
            ET.SubElement(ET.SubElement(sitemap, "url"), "loc").text = canonical
    ET.indent(sitemap)
    (output_root / "sitemap.xml").write_bytes(ET.tostring(sitemap, encoding="utf-8", xml_declaration=True) + b"\n")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    output = parser.add_mutually_exclusive_group()
    output.add_argument("--dist", action="store_true", help="Build static files in dist/")
    output.add_argument("--worker", action="store_true", help="Build the Sites Worker and its assets in dist/")
    args = parser.parse_args()
    target = ROOT / "dist" / "client" if args.worker else ROOT / "dist" if args.dist else ROOT
    build(target)
    if args.dist or args.worker:
        shutil.copytree(ROOT / "assets", target / "assets", dirs_exist_ok=True)
        for filename in ("site.css", "site.js", "robots.txt"):
            shutil.copy2(ROOT / filename, target / filename)
    if args.worker:
        server = ROOT / "dist" / "server"
        server.mkdir(parents=True, exist_ok=True)
        subjects = {code: "freelance.direct · " + read_copy("locales", code)["contact"] for code in EDITIONS}
        config = {
            "providerUrl": f"https://formsubmit.co/ajax/{CONTACT_EMAIL}",
            "subjects": subjects,
        }
        worker = (ROOT / "worker" / "index.js").read_text()
        (server / "index.js").write_text("const contactConfig = " + json.dumps(config, ensure_ascii=False) + ";\n\n" + worker)
