#!/usr/bin/env python3
import json
import sys


def main() -> int:
    if len(sys.argv) < 2:
        print(json.dumps({"error": "missing_file_path"}))
        return 1

    try:
        import fitz  # type: ignore
    except Exception as error:  # pragma: no cover
        print(json.dumps({"error": f"fitz_import_failed: {error}"}))
        return 1

    file_path = sys.argv[1]

    try:
        document = fitz.open(file_path)
        text = "\n\n".join(page.get_text("text", sort=True) for page in document)
        print(
            json.dumps(
                {
                    "text": text,
                    "pageCount": document.page_count,
                },
                ensure_ascii=False,
            )
        )
    except Exception as error:  # pragma: no cover
        print(json.dumps({"error": str(error)}, ensure_ascii=False))
        return 1

    return 0


if __name__ == "__main__":
    raise SystemExit(main())
