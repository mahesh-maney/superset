#!/usr/bin/env python3
# Licensed to the Apache Software Foundation (ASF) under one
# or more contributor license agreements.  See the NOTICE file
# distributed with this work for additional information
# regarding copyright ownership.  The ASF licenses this file
# to you under the Apache License, Version 2.0 (the
# "License"); you may not use this file except in compliance
# with the License.  You may obtain a copy of the License at
#
#   http://www.apache.org/licenses/LICENSE-2.0
#
# Unless required by applicable law or agreed to in writing,
# software distributed under the License is distributed on an
# "AS IS" BASIS, WITHOUT WARRANTIES OR CONDITIONS OF ANY
# KIND, either express or implied.  See the License for the
# specific language governing permissions and limitations
# under the License.
"""
AppSecOps Sample Data Generator for Apache Superset.

Generates realistic AppSecOps sample data (SAST, SCA, DAST) as Parquet files
for use with the AppSecOps dashboard example.

Usage:
    python scripts/appsecops/generate_data.py

Output:
    Parquet files written to superset/examples/appsecops/
"""

import random
from datetime import datetime, timedelta
from pathlib import Path

import numpy as np
import pandas as pd

RANDOM_SEED = 42
random.seed(RANDOM_SEED)
np.random.seed(RANDOM_SEED)

OUTPUT_DIR = (
    Path(__file__).parent.parent.parent / "superset" / "examples" / "appsecops" / "data"
)
OUTPUT_DIR.mkdir(parents=True, exist_ok=True)

BASE_DATE = datetime(2025, 1, 1)


def random_date(start_days_ago: int, end_days_ago: int = 0) -> datetime:
    delta = random.randint(end_days_ago, start_days_ago)
    return BASE_DATE - timedelta(days=delta)


# ---------------------------------------------------------------------------
# SAST data
# ---------------------------------------------------------------------------

def generate_sast() -> pd.DataFrame:
    severities = ["Critical"] * 5 + ["High"] * 18 + ["Medium"] * 46 + ["Low"] * 112
    random.shuffle(severities)

    owasp_map = {
        "Critical": ["A01 Broken Access Control", "A03 Injection"],
        "High": ["A01 Broken Access Control", "A02 Cryptographic Failures", "A03 Injection", "A05 Security Misconfiguration"],
        "Medium": ["A02 Cryptographic Failures", "A04 Insecure Design", "A05 Security Misconfiguration", "A06 Vulnerable Components", "A07 Auth Failures"],
        "Low": ["A04 Insecure Design", "A08 Data Integrity Failures", "A09 Logging Failures", "A10 SSRF"],
    }
    cwe_map = {
        "A01 Broken Access Control": [("CWE-284", "Improper Access Control"), ("CWE-285", "Improper Authorization")],
        "A02 Cryptographic Failures": [("CWE-311", "Missing Encryption"), ("CWE-327", "Broken Crypto")],
        "A03 Injection": [("CWE-89", "SQL Injection"), ("CWE-79", "XSS"), ("CWE-78", "OS Command Injection")],
        "A04 Insecure Design": [("CWE-209", "Error Information Exposure"), ("CWE-501", "Trust Boundary Violation")],
        "A05 Security Misconfiguration": [("CWE-16", "Configuration"), ("CWE-693", "Protection Mechanism Failure")],
        "A06 Vulnerable Components": [("CWE-1035", "Using Vulnerable Component"), ("CWE-937", "OWASP Top 10")],
        "A07 Auth Failures": [("CWE-287", "Improper Authentication"), ("CWE-306", "Missing Auth")],
        "A08 Data Integrity Failures": [("CWE-345", "Insufficient Data Verification"), ("CWE-494", "Download Without Integrity")],
        "A09 Logging Failures": [("CWE-778", "Insufficient Logging"), ("CWE-223", "Omission of Security Info")],
        "A10 SSRF": [("CWE-918", "SSRF"), ("CWE-441", "Unintended Proxy")],
    }
    applications = ["Payments API", "Customer Portal", "Admin Dashboard", "User Service", "Reporting Engine"]
    tech_stacks = ["Java", "Python", "NodeJS", "Go", "PHP"]
    developers = ["alice", "bob", "carol", "dave", "eve", "frank", "grace", "heidi"]

    rows = []
    for i, sev in enumerate(severities):
        owasp_cat = random.choice(owasp_map[sev])
        cwe_id, cwe_desc = random.choice(cwe_map[owasp_cat])
        discovered = random_date(365, 1)
        is_fixed = random.random() < 0.55
        status = "Fixed" if is_fixed else random.choice(["Open", "In Progress"])
        fixed_date = (discovered + timedelta(days=random.randint(1, 90))) if is_fixed else None
        age_days = (BASE_DATE - discovered).days if not is_fixed else (fixed_date - discovered).days
        rows.append({
            "scan_date": discovered,
            "severity": sev,
            "owasp_category": owasp_cat,
            "cwe_id": cwe_id,
            "cwe_description": cwe_desc,
            "application": random.choice(applications),
            "tech_stack": random.choice(tech_stacks),
            "status": status,
            "developer": random.choice(developers),
            "age_days": max(0, age_days),
            "kloc": round(random.uniform(1, 20), 2),
            "days_to_fix": (fixed_date - discovered).days if fixed_date else None,
        })
    return pd.DataFrame(rows)


# ---------------------------------------------------------------------------
# SCA data
# ---------------------------------------------------------------------------

def generate_sca() -> pd.DataFrame:
    packages = [
        ("log4j", "2.14.1", "Apache 2.0", "Safe"),
        ("openssl", "1.1.1n", "OpenSSL", "Safe"),
        ("lodash", "4.17.20", "MIT", "Safe"),
        ("commons-text", "1.9", "Apache 2.0", "Safe"),
        ("spring-core", "5.3.18", "Apache 2.0", "Safe"),
        ("jackson-databind", "2.13.2", "Apache 2.0", "Safe"),
        ("axios", "0.21.1", "MIT", "Safe"),
        ("moment", "2.29.1", "MIT", "Safe"),
        ("some-lib-gpl", "1.0.0", "GPL v3", "Risky"),
        ("another-agpl", "2.0.0", "AGPL", "Very Risky"),
        ("tensorflow", "2.8.0", "Apache 2.0", "Safe"),
        ("react", "17.0.2", "MIT", "Safe"),
        ("django", "3.2.12", "BSD", "Safe"),
        ("flask", "2.0.3", "BSD", "Safe"),
        ("express", "4.17.3", "MIT", "Safe"),
        ("pymongo", "3.12.3", "Apache 2.0", "Safe"),
        ("sqlalchemy", "1.4.32", "MIT", "Safe"),
        ("cryptography", "36.0.2", "Apache 2.0", "Safe"),
        ("requests", "2.27.1", "Apache 2.0", "Safe"),
        ("old-unmaintained", "0.9.0", "MIT", "Safe"),
    ]
    severities = ["Critical", "High", "Medium", "Low"]
    tech_stacks = ["Java", "NodeJS", "Python", "Go"]
    dep_statuses = ["Up-to-date"] * 320 + ["Outdated"] * 190 + ["Deprecated"] * 27
    random.shuffle(dep_statuses)

    rows = []
    cve_counter = 44228
    for pkg_name, version, license_type, license_risk in packages:
        count = random.randint(2, 8)
        for _ in range(count):
            is_vulnerable = random.random() < 0.4
            sev = random.choice(severities) if is_vulnerable else None
            is_reachable = random.choice(["Yes", "No"]) if is_vulnerable else "No"
            fix_cat = random.choice(["Fix available", "No fix available", "Upgrade required"]) if is_vulnerable else None
            rows.append({
                "package": pkg_name,
                "version": version,
                "license": license_type,
                "license_risk": license_risk,
                "severity": sev if sev else "None",
                "cve_id": f"CVE-2021-{cve_counter}" if is_vulnerable else None,
                "cvss_score": round(random.uniform(5.0, 10.0), 1) if is_vulnerable else None,
                "epss_score": round(random.uniform(0.1, 0.99), 2) if is_vulnerable else None,
                "fix_available": fix_cat,
                "is_reachable": is_reachable,
                "is_vulnerable": "Yes" if is_vulnerable else "No",
                "age_days": random.randint(0, 400),
                "dep_status": dep_statuses[len(rows) % len(dep_statuses)],
                "tech_stack": random.choice(tech_stacks),
                "supply_chain_risk": random.choice(["Unmaintained", "Old (3+ years)", "Single Maintainer", "None", "None", "None"]),
            })
            cve_counter += 1
    return pd.DataFrame(rows)


# ---------------------------------------------------------------------------
# DAST data
# ---------------------------------------------------------------------------

def generate_dast() -> pd.DataFrame:
    endpoints = [
        ("/api/login", "API", "External"),
        ("/api/payment", "API", "External"),
        ("/admin", "Admin", "Internal"),
        ("/api/users", "API", "External"),
        ("/api/orders", "API", "External"),
        ("/api/reports", "API", "Internal"),
        ("/dashboard", "Web", "External"),
        ("/api/auth/token", "API", "External"),
        ("/api/admin/config", "Admin", "Internal"),
        ("/api/files/upload", "API", "External"),
    ]
    severities = ["Critical"] * 5 + ["High"] * 18 + ["Medium"] * 46 + ["Low"] * 112
    random.shuffle(severities)

    owasp_list = [
        "A01 Broken Access Control",
        "A02 Cryptographic Failures",
        "A03 Injection",
        "A05 Security Misconfiguration",
        "A07 Auth Failures",
    ]
    vuln_types = ["SQL Injection", "XSS", "Open Redirect", "CSRF", "IDOR", "SSRF", "Path Traversal"]
    categories = ["Injection", "Authentication", "Access Control", "Misconfiguration"]
    attack_countries = [
        ("Russia", 55.75, 37.61),
        ("China", 39.90, 116.40),
        ("United States", 38.89, -77.03),
        ("Germany", 52.52, 13.40),
        ("Brazil", -15.78, -47.93),
        ("India", 28.61, 77.21),
        ("Netherlands", 52.37, 4.90),
        ("France", 48.85, 2.35),
        ("United Kingdom", 51.51, -0.13),
        ("Ukraine", 50.45, 30.52),
    ]

    rows = []
    for i, sev in enumerate(severities):
        ep, ep_type, ep_scope = random.choice(endpoints)
        country, lat, lon = random.choice(attack_countries)
        is_auth = random.random() < 0.57
        rows.append({
            "scan_date": random_date(365, 1),
            "endpoint": ep,
            "endpoint_type": ep_type,
            "endpoint_scope": ep_scope,
            "severity": sev,
            "owasp_category": random.choice(owasp_list),
            "vuln_type": random.choice(vuln_types),
            "status": random.choice(["Confirmed", "Confirmed", "Potential", "False Positive"]),
            "age_days": random.randint(0, 200),
            "attack_category": random.choice(categories),
            "country": country,
            "latitude": lat + random.uniform(-2, 2),
            "longitude": lon + random.uniform(-2, 2),
            "is_authenticated": is_auth,
            "payloads_tested": random.randint(50, 500),
            "exploit_successful": random.random() < 0.003,
        })
    return pd.DataFrame(rows)


# ---------------------------------------------------------------------------
# Trends data (monthly SAST/SCA/DAST)
# ---------------------------------------------------------------------------

def generate_trends() -> pd.DataFrame:
    rows = []
    # 12 months of trend data for each scan type
    for month_offset in range(12):
        scan_date = datetime(2024, 1, 1) + timedelta(days=30 * month_offset)
        decay = 1 - (month_offset * 0.06)  # improving trend
        for scan_type, base_crit, base_high, base_med, base_low in [
            ("SAST", 8, 25, 60, 130),
            ("SCA", 4, 15, 40, 90),
            ("DAST", 6, 20, 55, 120),
        ]:
            factor = max(0.2, decay + random.uniform(-0.05, 0.05))
            critical = max(0, int(base_crit * factor) + random.randint(-1, 1))
            high = max(0, int(base_high * factor) + random.randint(-2, 2))
            medium = max(0, int(base_med * factor) + random.randint(-5, 5))
            low = max(0, int(base_low * factor) + random.randint(-10, 10))
            risk_score = critical * 10 + high * 5 + medium * 2 + low
            rows.append({
                "scan_date": scan_date,
                "scan_type": scan_type,
                "critical": critical,
                "high": high,
                "medium": medium,
                "low": low,
                "total": critical + high + medium + low,
                "risk_score": risk_score,
                "fixed_count": random.randint(5, 25),
                "introduced_count": random.randint(2, 15),
            })
    return pd.DataFrame(rows)


# ---------------------------------------------------------------------------
# Developer security scores
# ---------------------------------------------------------------------------

def generate_developers() -> pd.DataFrame:
    developers = [
        ("alice", "Backend"),
        ("bob", "Frontend"),
        ("carol", "Backend"),
        ("dave", "DevOps"),
        ("eve", "Frontend"),
        ("frank", "Backend"),
        ("grace", "Mobile"),
        ("heidi", "DevOps"),
    ]
    rows = []
    for dev, team in developers:
        resolved = random.randint(10, 50)
        introduced = random.randint(5, 30)
        score = round(resolved / max(introduced, 1), 2)
        rows.append({
            "developer": dev,
            "team": team,
            "resolved": resolved,
            "introduced": introduced,
            "security_score": score,
            "open_vulns": random.randint(0, 10),
        })
    return pd.DataFrame(rows)


# ---------------------------------------------------------------------------
# Write parquet files
# ---------------------------------------------------------------------------

def main() -> None:
    print("Generating AppSecOps sample data...")

    datasets = {
        "appsecops_sast": generate_sast(),
        "appsecops_sca": generate_sca(),
        "appsecops_dast": generate_dast(),
        "appsecops_trends": generate_trends(),
        "appsecops_developers": generate_developers(),
    }

    for name, df in datasets.items():
        out_path = OUTPUT_DIR / f"{name}.parquet"
        df.to_parquet(out_path, index=False)
        print(f"  Wrote {out_path} ({len(df)} rows, {len(df.columns)} cols)")

    print(f"\nDone. Files written to {OUTPUT_DIR}")
    print("\nNext steps:")
    print("  1. Make sure Superset is running")
    print("  2. Run: superset load_examples (to load the AppSecOps dashboard)")
    print("     Or import via: Settings > Import Dashboards")


if __name__ == "__main__":
    main()
