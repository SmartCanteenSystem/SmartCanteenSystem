"""Check release material without echoing matched data. Run from repository root."""
import re
import sys
from pathlib import Path
from zipfile import ZipFile

rules = {
    "private key": rb"-----BEGIN (?:[A-Z0-9]+ )*PRIVATE KEY-----",
    "provider credential": rb"(?:gh[pousr]_|github_pat_|rzp_(?:test|live)_|sk_live_|AKIA)[a-zA-Z0-9_-]{14,}",
    "bearer token": rb"\beyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}",
    "database URL with password": rb"postgres(?:ql)?://[^\s/:]+:[^\s/@]+@",
    "literal setting": rb"""(?im)^\s*(?:export\s+)?(?:DB_PASSWORD|JWT_SECRET|ADMIN_PASSWORD|STAFF_PASSWORD|RAZORPAY_KEY_SECRET|RAZORPAY_WEBHOOK_SECRET)\s*[:=]\s*["']?[a-zA-Z0-9_+/.-]{8,}""",
}
patterns = {label: re.compile(pattern) for label, pattern in rules.items()}
checked = 0
findings = 0


def inspect(path, data):
    global checked, findings
    checked += 1
    for label, pattern in patterns.items():
        if pattern.search(data):
            print(f"{path}: {label} [redacted]")
            findings += 1


def check_tree(root):
    for path in sorted(Path(root).rglob("*")):
        if path.is_file() and path.suffix in {".md", ".yaml", ".yml", ".html", ".js", ".jsx",
                                             ".json", ".css", ".properties", ".sql", ".sh", ".mjs"}:
            inspect(path, path.read_bytes())


if __name__ == "__main__":
    for root in ["docs", "frontend/demo", "frontend/e2e", "scripts", "backend/src/main/resources"]:
        check_tree(root)
    for path in [*Path(".").glob("*.md"), *Path(".").glob(".env*example*")]:
        inspect(path, path.read_bytes())
    for arg in sys.argv[1:]:
        if Path(arg).is_dir():
            check_tree(arg)
            continue
        with ZipFile(arg) as jar:
            if "BOOT-INF/classes/static/index.html" not in jar.namelist():
                sys.exit("Missing packaged frontend")
            for name in jar.namelist():
                if name.startswith("BOOT-INF/classes/") and not name.endswith("/"):
                    inspect(name, jar.read(name))
    print(f"Release material scan: {checked} entries, {findings} findings")
    sys.exit(1 if findings else 0)
