#!/usr/bin/env python3
"""Extract structured, review-only rows from explicitly supplied Gazette sources."""

from __future__ import annotations

import argparse
import csv
import datetime
import functools
import hashlib
import html.parser
import ipaddress
import io
import json
import os
import re
import shutil
import socket
import subprocess
import sys
import urllib.error
import urllib.parse
import urllib.request
from pathlib import Path
from typing import Any


ROOT = Path(__file__).resolve().parents[1]
SOURCE_DIR = ROOT / "data/imports/sources"
STATE_PATH = ROOT / "data/imports/state/manifest.json"
OUTPUT_PATH = ROOT / "data/imports/official-export.csv"
QUARANTINE_PATH = ROOT / "data/imports/quarantine.csv"
CSV_FIELDS = [
    "nameEn", "nameBn", "district", "upazila", "village", "incidentDate",
    "incidentDescription", "category", "affiliation", "serialNumber",
    "memoNumber", "publicationDate", "volume", "sourceAgency", "sourceUrl",
    "sourceTitle",
]
QUARANTINE_FIELDS = [
    "sourceFile", "sourcePage", "reasonCode", "ocrConfidence", *CSV_FIELDS,
    "rawText",
]
VALID_EXTENSIONS = {".pdf", ".html", ".htm", ".csv", ".tsv", ".json"}
PDF_LIMIT_BYTES = 100 * 1024 * 1024
MIN_TEXT_CHARS = 40
MIN_OCR_CONFIDENCE = 45.0
ALLOWED_FILTERS = {
    "gazette", "martyr", "martyrs", "martyred", "shaheed",
    "muktijoddha", "buddhijibi", "liberation war",
}
VALID_CATEGORIES = {
    "shaheed_muktijoddha", "shaheed_buddhijibi", "civilian_genocide_victim",
}
VALID_AFFILIATIONS = {
    "civilian", "armed_forces", "epr_bgb", "police", "ansar", "intellectual",
}
EMPTY_NAME_MARKERS = {"-", "–", "—", "n/a"}

ALIASES = {
    "nameen": "nameEn", "english name": "nameEn", "name english": "nameEn",
    "martyr name english": "nameEn",
    "namebn": "nameBn", "bengali name": "nameBn", "bangla name": "nameBn",
    "নাম": "nameBn", "শহীদের নাম": "nameBn", "শহীদদের নাম": "nameBn",
    "district": "district", "জেলা": "district",
    "upazila": "upazila", "উপজেলা": "upazila", "থানা": "upazila",
    "village": "village", "গ্রাম": "village",
    "incidentdate": "incidentDate", "incident date": "incidentDate",
    "date of incident": "incidentDate", "date": "incidentDate",
    "ঘটনার তারিখ": "incidentDate", "শহীদ হওয়ার তারিখ": "incidentDate",
    "incidentdescription": "incidentDescription", "incident description": "incidentDescription",
    "description": "incidentDescription", "ঘটনার বিবরণ": "incidentDescription",
    "category": "category", "affiliation": "affiliation",
    "serialnumber": "serialNumber", "serial number": "serialNumber",
    "serial": "serialNumber", "ক্রমিক": "serialNumber", "ক্রমিক নম্বর": "serialNumber",
    "memonumber": "memoNumber", "memo number": "memoNumber",
    "publicationdate": "publicationDate", "publication date": "publicationDate",
    "gazette date": "publicationDate",
    "volume": "volume", "sourceagency": "sourceAgency",
    "source agency": "sourceAgency", "agency": "sourceAgency",
    "sourceurl": "sourceUrl", "source url": "sourceUrl", "url": "sourceUrl",
    "sourcetitle": "sourceTitle", "source title": "sourceTitle",
}


class TableParser(html.parser.HTMLParser):
    def __init__(self) -> None:
        super().__init__(convert_charrefs=True)
        self.tables: list[list[list[str]]] = []
        self.links: list[dict[str, str]] = []
        self._table: list[list[str]] | None = None
        self._row: list[str] | None = None
        self._cell: list[str] | None = None
        self._anchor: dict[str, str] | None = None

    def handle_starttag(self, tag: str, attrs: list[tuple[str, str | None]]) -> None:
        attrs_map = dict(attrs)
        if tag == "table":
            self._table = []
        elif tag == "tr" and self._table is not None:
            self._row = []
        elif tag in {"td", "th"} and self._row is not None:
            self._cell = []
        elif tag == "a" and attrs_map.get("href"):
            self._anchor = {"href": attrs_map["href"] or "", "text": ""}

    def handle_data(self, data: str) -> None:
        if self._cell is not None:
            self._cell.append(data)
        if self._anchor is not None:
            self._anchor["text"] += data

    def handle_endtag(self, tag: str) -> None:
        if tag in {"td", "th"} and self._cell is not None and self._row is not None:
            self._row.append(" ".join("".join(self._cell).split()))
            self._cell = None
        elif tag == "tr" and self._row is not None and self._table is not None:
            if self._row:
                self._table.append(self._row)
            self._row = None
        elif tag == "table" and self._table is not None:
            self.tables.append(self._table)
            self._table = None
        elif tag == "a" and self._anchor is not None:
            self.links.append(self._anchor)
            self._anchor = None


def sha256_file(path: Path) -> str:
    digest = hashlib.sha256()
    with path.open("rb") as stream:
        for chunk in iter(lambda: stream.read(1024 * 1024), b""):
            digest.update(chunk)
    return digest.hexdigest()


def header_key(value: str) -> str:
    return re.sub(r"\s+", " ", value.strip().lstrip("\ufeff")).casefold()


def rows_from_table(table: list[list[str]], source_title: str) -> tuple[list[dict[str, str]], list[dict[str, str]]]:
    if len(table) < 2:
        return [], []
    headers = [header_key(cell or "") for cell in table[0]]
    mapped = [ALIASES.get(item) for item in headers]
    if not any(field in {"nameEn", "nameBn"} for field in mapped):
        return [], []

    clean: list[dict[str, str]] = []
    quarantine: list[dict[str, str]] = []
    for row in table[1:]:
        fields: dict[str, str] = {}
        conflicting_dates = False
        for index, field in enumerate(mapped):
            if field is None or index >= len(row):
                continue
            value = (row[index] or "").strip()
            if not value:
                continue
            if field in fields and fields[field] != value:
                if field in {"incidentDate", "publicationDate"}:
                    conflicting_dates = True
                continue
            fields[field] = value
        fields.setdefault("sourceTitle", source_title)
        raw = " | ".join(cell or "" for cell in row)
        validation_error = extracted_field_error(fields)
        if conflicting_dates:
            quarantine.append(quarantine_row(source_title, "", "DATE_CONFLICT", "", fields, raw))
        elif validation_error:
            quarantine.append(quarantine_row(source_title, "", validation_error, "", fields, raw))
        elif not has_name(fields):
            quarantine.append(quarantine_row(source_title, "", "MISSING_NAME", "", fields, raw))
        else:
            clean.append(fields)
    return clean, quarantine


def quarantine_row(
    source: str, page: str, reason: str, confidence: str,
    fields: dict[str, str], raw_text: str,
) -> dict[str, str]:
    result = {key: "" for key in QUARANTINE_FIELDS}
    result.update({key: value for key, value in fields.items() if key in CSV_FIELDS})
    result.update({
        "sourceFile": source,
        "sourcePage": page,
        "reasonCode": reason,
        "ocrConfidence": confidence,
        "rawText": raw_text,
    })
    return result


def has_name(fields: dict[str, str]) -> bool:
    return any(
        value.strip().casefold() not in EMPTY_NAME_MARKERS
        for value in (fields.get("nameEn", ""), fields.get("nameBn", ""))
        if value.strip()
    )


def extracted_field_error(fields: dict[str, str]) -> str:
    for key in ("incidentDate", "publicationDate"):
        value = fields.get(key, "")
        if value and (
            not re.fullmatch(r"\d{4}-\d{2}-\d{2}", value)
            or not valid_iso_date(value)
        ):
            return "INVALID_DATE"
    if fields.get("category") and fields["category"] not in VALID_CATEGORIES:
        return "INVALID_METADATA"
    if fields.get("affiliation") and fields["affiliation"] not in VALID_AFFILIATIONS:
        return "INVALID_METADATA"
    if fields.get("sourceUrl"):
        parsed = urllib.parse.urlsplit(fields["sourceUrl"])
        if parsed.scheme not in {"https", "http"} or not parsed.netloc:
            return "INVALID_METADATA"
    return ""


def valid_iso_date(value: str) -> bool:
    try:
        datetime.date.fromisoformat(value)
    except ValueError:
        return False
    return True


def process_delimited(path: Path, source_title: str) -> tuple[list[dict[str, str]], list[dict[str, str]]]:
    with path.open("r", encoding="utf-8-sig", newline="") as stream:
        delimiter = "\t" if path.suffix.lower() == ".tsv" else ","
        table = list(csv.reader(stream, delimiter=delimiter))
    clean, quarantined = rows_from_table(table, source_title)
    return clean, [dict(item, sourceFile=path.name) for item in quarantined]


def process_json(path: Path) -> tuple[list[dict[str, str]], list[dict[str, str]]]:
    data = json.loads(path.read_text(encoding="utf-8-sig"))
    if not isinstance(data, list):
        raise ValueError("JSON source must contain an array of row objects.")
    clean: list[dict[str, str]] = []
    quarantine: list[dict[str, str]] = []
    for index, item in enumerate(data):
        if not isinstance(item, dict):
            quarantine.append(quarantine_row(path.name, str(index + 1), "MISSING_NAME", "", {}, str(item)))
            continue
        fields = {}
        conflicts = False
        invalid_value = False
        for key, value in item.items():
            mapped = ALIASES.get(header_key(key), key if key in CSV_FIELDS else None)
            if mapped not in CSV_FIELDS or value is None:
                continue
            if isinstance(value, bool) or not isinstance(value, (str, int, float)):
                invalid_value = True
                continue
            text = str(value).strip()
            if mapped in fields and fields[mapped] != text and mapped in {"incidentDate", "publicationDate"}:
                conflicts = True
            fields.setdefault(mapped, text)
        fields.setdefault("sourceTitle", path.name)
        validation_error = extracted_field_error(fields)
        if conflicts:
            quarantine.append(quarantine_row(path.name, str(index + 1), "DATE_CONFLICT", "", fields, json.dumps(item, ensure_ascii=False)))
        elif invalid_value:
            quarantine.append(quarantine_row(path.name, str(index + 1), "INVALID_METADATA", "", fields, json.dumps(item, ensure_ascii=False)))
        elif validation_error:
            quarantine.append(quarantine_row(path.name, str(index + 1), validation_error, "", fields, json.dumps(item, ensure_ascii=False)))
        elif not has_name(fields):
            quarantine.append(quarantine_row(path.name, str(index + 1), "MISSING_NAME", "", fields, json.dumps(item, ensure_ascii=False)))
        else:
            clean.append(fields)
    return clean, quarantine


def process_html(path: Path) -> tuple[list[dict[str, str]], list[dict[str, str]]]:
    parser = TableParser()
    parser.feed(path.read_text(encoding="utf-8-sig", errors="replace"))
    clean: list[dict[str, str]] = []
    quarantine: list[dict[str, str]] = []
    for table in parser.tables:
        rows, flagged = rows_from_table(table, path.name)
        clean.extend(rows)
        quarantine.extend(flagged)
    for item in quarantine:
        item["sourceFile"] = path.name
    return clean, quarantine


def pdf_dependencies() -> tuple[Any, Any]:
    try:
        import pdfplumber  # type: ignore[import-not-found]
    except ImportError:
        pdfplumber = None
    try:
        from pypdf import PdfReader  # type: ignore[import-not-found]
    except ImportError:
        PdfReader = None
    if pdfplumber is None and PdfReader is None:
        raise RuntimeError("PDF extraction requires pdfplumber or pypdf. Install one with pip.")
    return pdfplumber, PdfReader


@functools.lru_cache(maxsize=1)
def tesseract_setup() -> tuple[str | None, bool]:
    binary = shutil.which("tesseract")
    if not binary:
        return None, False
    languages = subprocess.run(
        [binary, "--list-langs"], check=False, capture_output=True, text=True, timeout=15,
    ).stdout.splitlines()
    available = {line.strip() for line in languages if line.strip() and not line.startswith("List of")}
    return binary, {"ben", "eng"}.issubset(available)


def ocr_page(page: Any) -> tuple[str, float | None]:
    binary, has_languages = tesseract_setup()
    if not binary or not has_languages:
        return "", None
    image = page.to_image(resolution=220).original
    buffer = io.BytesIO()
    image.save(buffer, format="PNG")
    result = subprocess.run(
        [binary, "stdin", "stdout", "-l", "ben+eng", "tsv"],
        input=buffer.getvalue(), capture_output=True, timeout=120, check=False,
    )
    if result.returncode:
        return "", None
    return parse_tesseract_tsv(result.stdout.decode("utf-8", errors="replace"))


def parse_tesseract_tsv(tsv: str) -> tuple[str, float | None]:
    lines: dict[tuple[str, str, str], list[tuple[int, int, int, str]]] = {}
    confidences: list[float] = []
    for line in tsv.splitlines()[1:]:
        columns = line.split("\t")
        if len(columns) < 12:
            continue
        word = columns[11].strip()
        try:
            confidence = float(columns[10])
            left = int(columns[6])
            width = int(columns[8])
            line_id = (columns[2], columns[3], columns[4])
        except ValueError:
            continue
        if word:
            if confidence >= 0:
                confidences.append(confidence)
            lines.setdefault(line_id, []).append((left, width, max(1, len(word)), word))

    text_lines: list[str] = []
    for words in lines.values():
        words.sort(key=lambda word: word[0])
        char_widths = [width / char_count for _, width, char_count, _ in words if width > 0]
        typical_width = sorted(char_widths)[len(char_widths) // 2] if char_widths else 6
        threshold = max(14, typical_width * 2.5)
        line_parts: list[str] = []
        right_edge: int | None = None
        for left, width, _, word in words:
            separator = "\t" if right_edge is not None and left - right_edge >= threshold else " "
            line_parts.append(separator + word)
            right_edge = left + width
        text_lines.append("".join(line_parts).strip())
    confidence = sum(confidences) / len(confidences) if confidences else None
    return "\n".join(text_lines), confidence


def rows_from_ocr(text: str, confidence: float | None, source_title: str, page_number: int) -> tuple[list[dict[str, str]], list[dict[str, str]]]:
    rows, quarantine = rows_from_text(text, source_title)
    if confidence is None or confidence < MIN_OCR_CONFIDENCE:
        quarantine.extend(
            quarantine_row(
                source_title, str(page_number), "LOW_OCR",
                "" if confidence is None else f"{confidence:.2f}", row,
                json.dumps(row, ensure_ascii=False),
            )
            for row in rows
        )
        return [], quarantine
    for row in rows:
        row["sourceTitle"] = f"{source_title}, page {page_number}"
        row["_sourcePage"] = str(page_number)
        row["_ocrConfidence"] = f"{confidence:.2f}"
    for item in quarantine:
        item["sourcePage"] = str(page_number)
        item["ocrConfidence"] = "" if confidence is None else f"{confidence:.2f}"
    return rows, quarantine


def rows_from_text(text: str, source_title: str) -> tuple[list[dict[str, str]], list[dict[str, str]]]:
    delimiter = "\t" if "\t" in text else "|" if "|" in text else None
    if delimiter is None:
        lines = [line for line in text.splitlines() if line.strip()]
        if not lines or not any(re.search(r"\s{2,}", line) for line in lines):
            return [], []
        table = [re.split(r"\s{2,}", line.strip()) for line in lines]
    else:
        table = [line.split(delimiter) for line in text.splitlines() if line.strip()]
    return rows_from_table(table, source_title)


def process_pdf(path: Path) -> tuple[list[dict[str, str]], list[dict[str, str]]]:
    pdfplumber, PdfReader = pdf_dependencies()
    clean: list[dict[str, str]] = []
    quarantine: list[dict[str, str]] = []
    if pdfplumber is not None:
        with pdfplumber.open(path) as pdf:
            for page_number, page in enumerate(pdf.pages, start=1):
                page_clean: list[dict[str, str]] = []
                page_quarantine: list[dict[str, str]] = []
                for table in page.extract_tables() or []:
                    rows, flagged = rows_from_table(table, path.name)
                    page_clean.extend(rows)
                    page_quarantine.extend(flagged)
                text = page.extract_text() or ""
                if not page_clean:
                    rows, flagged = rows_from_text(text, path.name)
                    page_clean.extend(rows)
                    page_quarantine.extend(flagged)
                confidence: float | None = None
                if len(text.strip()) < MIN_TEXT_CHARS and not page_clean:
                    try:
                        ocr_text, confidence = ocr_page(page)
                    except (OSError, RuntimeError, subprocess.TimeoutExpired):
                        ocr_text, confidence = "", None
                    if ocr_text:
                        rows, flagged = rows_from_ocr(ocr_text, confidence, path.name, page_number)
                        page_clean.extend(rows)
                        page_quarantine.extend(flagged)
                if not page_clean and not page_quarantine:
                    reason = "LOW_OCR" if len(text.strip()) < MIN_TEXT_CHARS and (
                        confidence is None or confidence < MIN_OCR_CONFIDENCE
                    ) else "MISSING_NAME"
                    page_quarantine.append(quarantine_row(
                        path.name, str(page_number), reason,
                        "" if confidence is None else f"{confidence:.2f}", {}, text[:4000],
                    ))
                for item in page_quarantine:
                    item["sourceFile"] = path.name
                    item["sourcePage"] = str(page_number)
                    if confidence is not None:
                        item["ocrConfidence"] = f"{confidence:.2f}"
                for item in page_clean:
                    item.setdefault("sourceTitle", path.name)
                clean.extend(page_clean)
                quarantine.extend(page_quarantine)
    else:
        reader = PdfReader(str(path))
        for page_number, page in enumerate(reader.pages, start=1):
            text = page.extract_text() or ""
            rows, flagged = rows_from_text(text, path.name)
            if rows or flagged:
                for item in flagged:
                    item["sourceFile"] = path.name
                    item["sourcePage"] = str(page_number)
                clean.extend(rows)
                quarantine.extend(flagged)
            else:
                quarantine.append(quarantine_row(path.name, str(page_number), "LOW_OCR", "", {}, text[:4000]))
    return clean, quarantine


def process_source(path: Path) -> tuple[list[dict[str, str]], list[dict[str, str]]]:
    suffix = path.suffix.lower()
    if suffix in {".csv", ".tsv"}:
        return process_delimited(path, path.name)
    if suffix == ".json":
        return process_json(path)
    if suffix in {".html", ".htm"}:
        return process_html(path)
    if suffix == ".pdf":
        return process_pdf(path)
    return [], []


def normalize_for_duplicate(value: str) -> str:
    return re.sub(r"\s+", " ", value.strip()).casefold()


def deduplicate(clean_rows: list[dict[str, str]], quarantined: list[dict[str, str]]) -> tuple[list[dict[str, str]], list[dict[str, str]]]:
    seen_names: set[str] = set()
    output: list[dict[str, str]] = []
    for row in clean_rows:
        name_en = normalize_for_duplicate(row.get("nameEn", ""))
        name_bn = normalize_for_duplicate(row.get("nameBn", ""))
        identity_keys = set()
        if name_en:
            identity_keys.add(f"en:{name_en}")
        if name_bn:
            identity_keys.add(f"bn:{name_bn}")
        if identity_keys.intersection(seen_names):
            quarantined.append(quarantine_row(
                row.get("sourceTitle", ""), "", "DUPLICATE_CANDIDATE", "",
                row, json.dumps(row, ensure_ascii=False),
            ))
            continue
        row.setdefault("sourceUrl", "")
        for field in CSV_FIELDS:
            row.setdefault(field, "")
        output.append(row)
        seen_names.update(identity_keys)
    return output, quarantined


def write_csv(path: Path, fields: list[str], rows: list[dict[str, Any]]) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    with path.open("w", encoding="utf-8-sig", newline="") as stream:
        writer = csv.DictWriter(stream, fieldnames=fields, extrasaction="ignore")
        writer.writeheader()
        writer.writerows(rows)


def save_state(path: Path, state: dict[str, Any]) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    temporary = path.with_suffix(path.suffix + ".tmp")
    temporary.write_text(json.dumps(state, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    os.replace(temporary, path)


def safe_public_https_url(url: str) -> urllib.parse.SplitResult:
    parsed = urllib.parse.urlsplit(url)
    if parsed.scheme != "https" or not parsed.hostname or parsed.username or parsed.password:
        raise ValueError("Manifest downloads require a public HTTPS URL without embedded credentials.")
    if parsed.port not in {None, 443}:
        raise ValueError("Manifest downloads must use the standard HTTPS port.")
    host = parsed.hostname.rstrip(".").casefold()
    if host in {"localhost", "localhost.localdomain"} or host.endswith(".local"):
        raise ValueError("Local and .local download hosts are not allowed.")
    try:
        addresses = {ipaddress.ip_address(info[4][0]) for info in socket.getaddrinfo(host, 443, type=socket.SOCK_STREAM)}
    except OSError as error:
        raise ValueError(f"Could not resolve manifest host {host}: {error}") from error
    if not addresses or any(not address.is_global for address in addresses):
        raise ValueError(f"Manifest host {host} does not resolve exclusively to public IP addresses.")
    return parsed


class PublicHttpsRedirectHandler(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, req: Any, fp: Any, code: int, msg: str, headers: Any, newurl: str) -> Any:
        safe_public_https_url(newurl)
        return super().redirect_request(req, fp, code, msg, headers, newurl)


def download_manifest(manifest_path: Path, source_dir: Path, state: dict[str, Any]) -> int:
    manifest = json.loads(manifest_path.read_text(encoding="utf-8"))
    entries = manifest.get("entries") if isinstance(manifest, dict) else manifest
    if not isinstance(entries, list):
        raise ValueError("Download manifest must be an array or an object with an entries array.")
    source_dir.mkdir(parents=True, exist_ok=True)
    known_hashes = {
        sha256_file(path) for path in source_dir.rglob("*.pdf") if path.is_file()
    }
    downloaded = 0
    opener = urllib.request.build_opener(PublicHttpsRedirectHandler())
    for index, entry in enumerate(entries, start=1):
        if not isinstance(entry, dict) or not isinstance(entry.get("url"), str):
            raise ValueError(f"Manifest entry {index} must have a URL.")
        title = str(entry.get("title", ""))
        declared_filters = entry.get("filters")
        if not isinstance(declared_filters, list) or not declared_filters:
            raise ValueError(f"Manifest entry {index} requires explicit martyr/gazette filters.")
        filters = [str(item).strip().casefold() for item in declared_filters]
        matching = [term for term in filters if term in ALLOWED_FILTERS and term in f"{title} {entry['url']}".casefold()]
        if not matching:
            state.setdefault("downloads", {})[entry["url"]] = {
                "status": "skipped_filter_mismatch",
                "title": title,
            }
            continue
        parsed = safe_public_https_url(entry["url"])
        if not parsed.path.lower().endswith(".pdf"):
            state.setdefault("downloads", {})[entry["url"]] = {
                "status": "skipped_not_pdf",
                "title": title,
            }
            continue
        request = urllib.request.Request(entry["url"], headers={"User-Agent": "Genocyclopedia-Gazette-Importer/1.0"})
        with opener.open(request, timeout=30) as response:
            content_type = response.headers.get_content_type()
            content = response.read(PDF_LIMIT_BYTES + 1)
        if len(content) > PDF_LIMIT_BYTES:
            raise ValueError(f"Manifest entry {index} exceeds the 100 MiB download limit.")
        if content_type != "application/pdf" and not content.startswith(b"%PDF-"):
            raise ValueError(f"Manifest entry {index} did not return a PDF.")
        digest = hashlib.sha256(content).hexdigest()
        if digest in known_hashes:
            state.setdefault("downloads", {})[entry["url"]] = {
                "status": "skipped_duplicate_sha256",
                "sha256": digest,
                "title": title,
            }
            continue
        basename = Path(urllib.parse.unquote(parsed.path)).name or "gazette.pdf"
        safe_name = re.sub(r"[^A-Za-z0-9._-]+", "-", basename).strip(".-") or "gazette.pdf"
        target = source_dir / "pdfs" / f"{digest[:12]}-{safe_name}"
        target.parent.mkdir(parents=True, exist_ok=True)
        target.write_bytes(content)
        known_hashes.add(digest)
        downloaded += 1
        state.setdefault("downloads", {})[entry["url"]] = {
            "status": "downloaded",
            "path": str(target.resolve()),
            "sha256": digest,
            "title": title,
        }
    return downloaded


def discover_sources(source_dir: Path) -> list[Path]:
    if not source_dir.exists():
        return []
    return sorted(
        (path for path in source_dir.rglob("*") if path.is_file() and path.suffix.lower() in VALID_EXTENSIONS),
        key=lambda item: str(item),
    )


def relative_path(path: Path) -> str:
    try:
        return str(path.resolve().relative_to(ROOT))
    except ValueError:
        return str(path.resolve())


def run_pipeline(
    source_dir: Path = SOURCE_DIR,
    state_path: Path = STATE_PATH,
    output_path: Path = OUTPUT_PATH,
    quarantine_path: Path = QUARANTINE_PATH,
    manifest_path: Path | None = None,
) -> dict[str, int]:
    state: dict[str, Any] = {"version": 1, "files": {}, "downloads": {}}
    if state_path.exists():
        loaded = json.loads(state_path.read_text(encoding="utf-8"))
        if not isinstance(loaded, dict) or loaded.get("version") != 1 or not isinstance(loaded.get("files"), dict):
            raise ValueError("Extraction state manifest is invalid or unsupported.")
        state = loaded

    downloaded = download_manifest(manifest_path, source_dir, state) if manifest_path else 0
    processed_now = 0
    sources = discover_sources(source_dir)
    for path in sources:
        rel = relative_path(path)
        digest = sha256_file(path)
        cached = state["files"].get(rel)
        if cached and cached.get("sha256") == digest and cached.get("status") == "processed":
            continue
        try:
            clean, quarantine = process_source(path)
            state["files"][rel] = {
                "sha256": digest,
                "status": "processed",
                "clean": clean,
                "quarantine": quarantine,
                "error": "",
            }
        except (OSError, ValueError, RuntimeError, json.JSONDecodeError, csv.Error, subprocess.TimeoutExpired) as error:
            state["files"][rel] = {
                "sha256": digest,
                "status": "error",
                "clean": [],
                "quarantine": [],
                "error": str(error),
            }
        processed_now += 1
        save_state(state_path, state)

    all_clean: list[dict[str, str]] = []
    all_quarantine: list[dict[str, str]] = []
    for rel, item in state["files"].items():
        if item.get("status") == "processed":
            all_clean.extend(item.get("clean", []))
            all_quarantine.extend(item.get("quarantine", []))
    before_dedup = len(all_clean)
    all_clean, all_quarantine = deduplicate(all_clean, all_quarantine)
    write_csv(output_path, CSV_FIELDS, all_clean)
    write_csv(quarantine_path, QUARANTINE_FIELDS, all_quarantine)
    save_state(state_path, state)

    errors = sum(
        1 for path in sources
        if state["files"].get(relative_path(path), {}).get("status") == "error"
    )
    return {
        "sources_discovered": len(sources),
        "sources_processed": processed_now,
        "sources_cached": max(0, len(sources) - processed_now),
        "downloaded": downloaded,
        "rows_extracted": before_dedup,
        "rows_written": len(all_clean),
        "rows_quarantined": len(all_quarantine),
        "duplicate_candidates": sum(1 for row in all_quarantine if row.get("reasonCode") == "DUPLICATE_CANDIDATE"),
        "processing_errors": errors,
    }


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--source-dir", type=Path, default=SOURCE_DIR)
    parser.add_argument("--state", type=Path, default=STATE_PATH)
    parser.add_argument("--output", type=Path, default=OUTPUT_PATH)
    parser.add_argument("--quarantine", type=Path, default=QUARANTINE_PATH)
    parser.add_argument("--manifest", type=Path, help="Explicit JSON PDF download manifest")
    args = parser.parse_args(argv)
    try:
        counts = run_pipeline(args.source_dir, args.state, args.output, args.quarantine, args.manifest)
    except (OSError, ValueError, urllib.error.URLError, subprocess.TimeoutExpired) as error:
        print(f"Gazette extraction failed: {error}", file=sys.stderr)
        return 1
    for key, value in counts.items():
        print(f"{key}: {value}")
    return 1 if counts["processing_errors"] else 0


if __name__ == "__main__":
    raise SystemExit(main())
