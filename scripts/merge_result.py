# merge_results.py
import json, sys, os
from collections import Counter

BASE_DIR = os.path.dirname(__file__)
PATHS = [
    "results_python.json",
    "results_IMG.json",
    "results_keyword.json",
]

OUT_PATH = "merged_results.json"

def load_json_array(path):
    try:
        with open(path, "r", encoding="utf-8") as f:
            data = json.load(f)
            if not isinstance(data, list):
                raise ValueError(f"{path} is not a JSON array")
            return data
    except FileNotFoundError:
        print(f"[skip] not found: {path}")
        return []
    except Exception as e:
        print(f"[skip] {path}: {e}")
        return []

def main():
    seen = set()
    merged = []
    per_file_dups = {}
    total_in = 0
    dup_list = []

    for p in PATHS:
        items = load_json_array(p)
        total_in += len(items)
        dup_count_this = 0

        for it in items:
            key = it.get("videoId")

            if key in seen:
                dup_count_this += 1
                dup_list.append(key)
            else:
                seen.add(key)
                merged.append(it)

        per_file_dups[p] = dup_count_this

    with open(OUT_PATH, "w", encoding="utf-8") as f:
        json.dump(merged, f, ensure_ascii=False, indent=2)

    print("=== Merge summary ===")
    print(f"Files read        : {len(PATHS)}")
    print(f"Total items in    : {total_in}")
    print(f"Unique (by videoId): {len(merged)}")
    print(f"Duplicates skipped: {total_in - len(merged)}")
    print("Per-file duplicates:")
    for k, v in per_file_dups.items():
        print(f"  - {k}: {v}")

if __name__ == "__main__":
    main()