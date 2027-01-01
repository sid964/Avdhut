"""Check curated term references against a private Md.zip, without extraction.

Usage: python scripts/audit-concept-expansions.py /path/to/Md.zip
The archive is supplied by the student; it must never be placed in the repo.
This checks term presence and possible verbatim overlap, not clinical validity.
"""
import json
import re
import sys
import unicodedata
import zipfile
from pathlib import Path

BOOKS = {
    "abnormal-psychology-butcher": "Abnormal psychology",
    "social-psychology-branscombe-baron-14e": "Social Psych",
    "cognitive-psychology-sternberg-6e": "Cognitive Psychology",
    "biopsychology-pinel-11e": "Biopsychology 11",
    "psychology-ciccarelli-5e": "Ciccarelli",
    "icd-11-cddr": "ICD 11",
    "short-textbook-psychiatry-ahuja-7e": "Short Textbook",
}


def normalize(text):
    text = unicodedata.normalize("NFKD", text.casefold())
    for original, variant in (
        ("’", "'"), ("‘", "'"), ("behaviour", "behavior"),
        ("organisation", "organization"), ("generalisation", "generalization"),
        ("sensitisation", "sensitization"), ("isation", "ization"),
        ("colour", "color"), ("judgement", "judgment"), ("apnoea", "apnea"),
        ("ageing", "aging"), ("haemorrhage", "hemorrhage"), ("aetiology", "etiology"),
        ("oestrogen", "estrogen"), ("ischaemia", "ischemia"), ("paediatric", "pediatric"),
        ("hypnotise", "hypnotize"), ("oedema", "edema"), ("sulph", "sulf"),
        ("fibre", "fiber"), ("centre", "center"), ("programme", "program"),
        ("defence", "defense"), ("anaemia", "anemia"),
    ):
        text = text.replace(original, variant)
    return " ".join(re.findall(r"[a-z0-9]+", text))


def overlap(text, source):
    words = normalize(text).split()
    return any(" " + " ".join(words[i:i+10]) + " " in source
               for i in range(len(words)-9))


def main(archive):
    root = Path(__file__).resolve().parent / "concept-expansions"
    with zipfile.ZipFile(archive) as z:
        errors = []
        for book, filename in BOOKS.items():
            entries = [n for n in z.namelist() if filename in n]
            if len(entries) != 1:
                errors.append(f"{book}: missing or ambiguous Markdown file")
                continue
            source = " " + normalize(z.read(entries[0]).decode("utf-8", "replace")) + " "
            data = json.loads((root / (book + ".json")).read_text())
            for _, _, _, title, term in data["points"]:
                if " " + normalize(term) + " " not in source:
                    errors.append(f"{book}: missing note term {title}")
            for _, _, title, explanation, diagram, term in data["additional"]:
                if " " + normalize(term) + " " not in source:
                    errors.append(f"{book}: missing source term {title}")
                if overlap(explanation, source):
                    errors.append(f"{book}: possible ten-word overlap {title}")
                if diagram and overlap(diagram[1], source):
                    errors.append(f"{book}: possible diagram overlap {title}")
            print(f"{book}: {len(data['points'])} note terms, {len(data['additional'])} additional terms")
    if errors:
        print("\n".join(errors), file=sys.stderr)
        return 1
    print("All references located; no ten-word overlaps in new descriptions or diagram labels.")
    return 0


if __name__ == "__main__":
    if len(sys.argv) != 2:
        sys.exit("Usage: python scripts/audit-concept-expansions.py /path/to/Md.zip")
    sys.exit(main(sys.argv[1]))
