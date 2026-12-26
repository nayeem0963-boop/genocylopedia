import csv
import importlib.util
import json
import sys
import tempfile
import unittest
from pathlib import Path

MODULE_PATH = Path(__file__).with_name("extract-gazettes.py")
SPEC = importlib.util.spec_from_file_location("extract_gazettes", MODULE_PATH)
assert SPEC is not None and SPEC.loader is not None
extractor = importlib.util.module_from_spec(SPEC)
sys.modules[SPEC.name] = extractor
SPEC.loader.exec_module(extractor)


class GazetteExtractionTests(unittest.TestCase):
    def test_csv_aliases_preserve_bengali_and_quarantine_missing_name(self):
        with tempfile.TemporaryDirectory() as temporary:
            source = Path(temporary) / "gazette.csv"
            source.write_text(
                "ক্রমিক নম্বর,নাম,জেলা,উপজেলা\n0003,পরীক্ষা,ঢাকা,সদর\n0004,,ঢাকা,সদর\n",
                encoding="utf-8",
            )
            clean, quarantine = extractor.process_delimited(source, source.name)

        self.assertEqual(len(clean), 1)
        self.assertEqual(clean[0]["serialNumber"], "0003")
        self.assertEqual(clean[0]["nameBn"], "পরীক্ষা")
        self.assertEqual(quarantine[0]["reasonCode"], "MISSING_NAME")

    def test_dash_placeholder_is_not_treated_as_a_name(self):
        with tempfile.TemporaryDirectory() as temporary:
            source = Path(temporary) / "gazette.csv"
            source.write_text(
                "nameEn,nameBn,district,upazila\n-,—,ঢাকা,সদর\n",
                encoding="utf-8",
            )
            clean, quarantine = extractor.process_delimited(source, source.name)

        self.assertEqual(clean, [])
        self.assertEqual(quarantine[0]["reasonCode"], "MISSING_NAME")

    def test_json_date_alias_conflict_is_quarantined(self):
        with tempfile.TemporaryDirectory() as temporary:
            source = Path(temporary) / "gazette.json"
            source.write_text(json.dumps([{
                "nameBn": "নমুনা",
                "incidentDate": "1971-01-01",
                "date": "1971-01-02",
            }], ensure_ascii=False), encoding="utf-8")
            clean, quarantine = extractor.process_json(source)

        self.assertEqual(clean, [])
        self.assertEqual(quarantine[0]["reasonCode"], "DATE_CONFLICT")

    def test_invalid_calendar_date_is_quarantined_without_normalizing_it(self):
        with tempfile.TemporaryDirectory() as temporary:
            source = Path(temporary) / "gazette.json"
            source.write_text(json.dumps([{
                "nameBn": "নমুনা",
                "incidentDate": "1971-02-31",
            }], ensure_ascii=False), encoding="utf-8")
            clean, quarantine = extractor.process_json(source)

        self.assertEqual(clean, [])
        self.assertEqual(quarantine[0]["reasonCode"], "INVALID_DATE")
        self.assertEqual(quarantine[0]["incidentDate"], "1971-02-31")

    def test_html_table_rows_are_extracted(self):
        with tempfile.TemporaryDirectory() as temporary:
            source = Path(temporary) / "gazette.html"
            source.write_text(
                "<table><tr><th>ক্রমিক</th><th>নাম</th><th>জেলা</th><th>উপজেলা</th></tr>"
                "<tr><td>0005</td><td>পরীক্ষা</td><td>ঢাকা</td><td>সদর</td></tr></table>",
                encoding="utf-8",
            )
            clean, quarantine = extractor.process_html(source)

        self.assertEqual(quarantine, [])
        self.assertEqual(clean[0]["serialNumber"], "0005")
        self.assertEqual(clean[0]["nameBn"], "পরীক্ষা")

    def test_ocr_low_confidence_is_quarantined_with_page_and_confidence(self):
        table_text = "ক্রমিক\tনাম\tজেলা\n0006\tপরীক্ষা\tঢাকা"
        clean, quarantine = extractor.rows_from_ocr(table_text, 24.0, "source.pdf", 7)

        self.assertEqual(clean, [])
        self.assertEqual(quarantine[0]["reasonCode"], "LOW_OCR")
        self.assertEqual(quarantine[0]["sourcePage"], "7")
        self.assertEqual(quarantine[0]["ocrConfidence"], "24.00")

    def test_tesseract_tsv_reconstructs_column_gaps_and_confidence(self):
        tsv = (
            "level\tpage_num\tblock_num\tpar_num\tline_num\tword_num\tleft\ttop\twidth\theight\tconf\ttext\n"
            "5\t1\t1\t1\t1\t1\t0\t0\t30\t10\t90\tnameBn\n"
            "5\t1\t1\t1\t1\t2\t100\t0\t30\t10\t80\tdistrict\n"
        )
        text, confidence = extractor.parse_tesseract_tsv(tsv)

        self.assertEqual(text, "nameBn\tdistrict")
        self.assertEqual(confidence, 85.0)

    def test_exact_repeated_name_is_quarantined_as_duplicate_candidate(self):
        source_row = {
            "nameEn": "",
            "nameBn": "পরীক্ষা",
            "district": "ঢাকা",
            "upazila": "সদর",
            "sourceTitle": "source.csv",
        }
        clean, quarantine = extractor.deduplicate(
            [dict(source_row), dict(source_row)],
            [],
        )

        self.assertEqual(len(clean), 1)
        self.assertEqual(quarantine[0]["reasonCode"], "DUPLICATE_CANDIDATE")

    def test_pipeline_resumes_cached_files_and_writes_importer_headers(self):
        with tempfile.TemporaryDirectory() as temporary:
            base = Path(temporary)
            source_dir = base / "sources"
            source_dir.mkdir()
            (source_dir / "rows.tsv").write_text(
                "nameEn\tnameBn\tdistrict\tupazila\n\tপরীক্ষা\tঢাকা\tসদর\n",
                encoding="utf-8",
            )
            state = base / "state" / "manifest.json"
            output = base / "official-export.csv"
            quarantine = base / "quarantine.csv"

            first = extractor.run_pipeline(source_dir, state, output, quarantine)
            second = extractor.run_pipeline(source_dir, state, output, quarantine)
            with output.open(encoding="utf-8-sig", newline="") as stream:
                reader = csv.DictReader(stream)
                rows = list(reader)

        self.assertEqual(first["sources_processed"], 1)
        self.assertEqual(second["sources_processed"], 0)
        self.assertEqual(second["sources_cached"], 1)
        self.assertEqual(reader.fieldnames, extractor.CSV_FIELDS)
        self.assertEqual(len(rows), 1)
        self.assertEqual(rows[0]["nameBn"], "পরীক্ষা")
        self.assertEqual(second["rows_written"], 1)


if __name__ == "__main__":
    unittest.main()
