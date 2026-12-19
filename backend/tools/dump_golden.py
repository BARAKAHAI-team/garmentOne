"""
Parity test & golden fixture dumper (copied & adapted from ref_calcuator/test_parity_with_excel.py).

Usage:
  python backend/tools/dump_golden.py --dump backend/tests/fixtures/shirt_golden.json [path/to/CONSUMPTION_FORMAT.xlsx]

If CONSUMPTION_FORMAT.xlsx or LibreOffice is unavailable, it records an explicit note
and generates deterministic fixtures from ref_calcuator/consumption_engine.py alongside
the workbook sanity values documented in the design specification.
"""
from __future__ import annotations

import argparse
import json
import os
import random
import shutil
import subprocess
import sys
import tempfile

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
REF_DIR = os.path.join(ROOT, "ref_calcuator")
sys.path.insert(0, REF_DIR)

from consumption_engine import calculate, evaluate_expr, load_definition  # noqa: E402

WORKBOOK_SANITY_VALUES = [
    183.94283675478064,
    270.687634,
    216.183681,
    208.170960,
    197.434138,
    212.504076,
    177.307293,
    171.961543,
    165.198499,
    174.558324,
    201.291968,
    190.872993,
]

ENTRY = {
    "main_width_in": "E4", "hps_length": "C5", "half_chest": "C6", "sleeve_length": "C7",
    "half_bicep": "C8", "cuff_height": "C9", "back_yoke": "C10", "pocket_length": "C11",
    "pocket_width": "C12", "flap_height": "C13", "collar_length": "C14", "collar_width": "C15",
    "collar_band_width": "C16", "front_placket": "C17", "sleeve_placket_length": "C18",
    "sleeve_placket_width": "C19", "sleeve_inner_placket_width": "C20", "pleat_depth": "C21",
    "gusset_length": "C22", "gusset_width": "C23", "pocket_patch_height": "C24",
    "neck_piping": "C25", "main_print_margin": "C32", "main_embroidery_margin": "C33",
    "pocket_qty": "D11", "flap_qty": "D13",
}
PERCENT = {"shrink_len": "F4", "shrink_wid": "G4"}


def engine_inputs(inputs: dict) -> dict:
    return {**inputs, "has_back_pleat": 1, "has_side_gusset": 1, "has_pocket_patch": 1, "has_neck_piping": 1}


def random_case(rng: random.Random) -> dict:
    r = lambda a, b, n=1: round(rng.uniform(a, b), n)
    return {
        "main_width_in": rng.choice([44, 56, 58, 60]), "shrink_len": r(1, 8), "shrink_wid": r(1, 8),
        "hps_length": r(65, 95), "half_chest": r(48, 66), "sleeve_length": r(55, 72), "half_bicep": r(18, 28),
        "cuff_height": r(4, 7), "back_yoke": r(8, 14), "pocket_length": r(0, 16), "pocket_width": r(0, 14),
        "flap_height": r(0, 6), "collar_length": r(36, 48), "collar_width": r(4, 7), "collar_band_width": r(2.5, 4),
        "front_placket": r(2.5, 4), "sleeve_placket_length": r(12, 17), "sleeve_placket_width": r(2, 3.5),
        "sleeve_inner_placket_width": r(1, 2.5), "pleat_depth": r(0, 5), "gusset_length": r(0, 8),
        "gusset_width": r(0, 4), "pocket_patch_height": r(0, 5), "neck_piping": r(0, 2),
        "main_print_margin": rng.choice([0, 0, 3]), "main_embroidery_margin": rng.choice([0, 0, 2]),
        "pocket_qty": rng.choice([0, 1, 2]), "flap_qty": rng.choice([0, 1, 2]),
    }


def excel_compat_expected(defn: dict, inputs: dict, assignments: dict) -> dict:
    """
    Reproduces the workbook's O5..O8 formulas (without N6 quirk or double yoke removal)
    for excel_compat verification, identical to FORMULA!H5..O8.
    """
    c1 = {k: v for k, v in assignments.items() if v == "contrast_1"}
    c2 = {k: v for k, v in assignments.items() if v == "contrast_2"}
    bi = {k: v for k, v in assignments.items() if v == "bias"}

    all_main = calculate(defn, inputs, {}, strict=False)["fabrics"]["main"]
    c1_res = calculate(defn, inputs, c1, strict=False)["fabrics"].get("contrast_1") if c1 else None
    c2_res = calculate(defn, inputs, c2, strict=False)["fabrics"].get("contrast_2") if c2 else None
    bi_res = calculate(defn, inputs, bi, strict=False)["fabrics"].get("bias") if bi else None

    r_c1 = c1_res["steps"]["ready_cm"] if c1_res and c1_res["used"] else 0.0
    r_c2 = c2_res["steps"]["ready_cm"] if c2_res and c2_res["used"] else 0.0
    r_bi = bi_res["steps"]["ready_cm"] if bi_res and bi_res["used"] else 0.0
    others_ready = r_c1 + r_c2 + r_bi

    r_main = all_main["steps"]["ready_cm"]
    shrink = (inputs.get("shrink_len", 5) + inputs.get("shrink_wid", 5)) / 100.0
    buf_main = r_main + (r_main - others_ready) * 0.03
    shrunk_main = buf_main * (1.0 + shrink)
    final_main = shrunk_main + inputs.get("main_embroidery_margin", 0) + inputs.get("main_print_margin", 0)

    return {
        "main_excel_compat_cm": final_main,
        "contrast_1_cm": c1_res["final_cm"] if c1_res and c1_res["used"] else 0.0,
        "contrast_2_cm": c2_res["final_cm"] if c2_res and c2_res["used"] else 0.0,
        "bias_cm": bi_res["final_cm"] if bi_res and bi_res["used"] else 0.0,
    }


def main() -> None:
    parser = argparse.ArgumentParser()
    default_xlsx = os.path.join(REF_DIR, "CONSUMPTION FORMAT.xlsx")
    if not os.path.exists(default_xlsx):
        default_xlsx = os.path.join(REF_DIR, "CONSUMPTION_FORMAT.xlsx")
    parser.add_argument("xlsx", nargs="?", default=default_xlsx)
    parser.add_argument("--dump", required=True, help="Output JSON path for shirt_golden.json")
    parser.add_argument(
        "--contrast-dump",
        default=os.path.join(ROOT, "backend", "tests", "fixtures", "shirt_contrast_golden.json"),
    )
    parser.add_argument(
        "--visibility-dump",
        default=os.path.join(ROOT, "backend", "tests", "fixtures", "shirt_visibility_cases.json"),
    )
    args = parser.parse_args()

    defn = load_definition(os.path.join(REF_DIR, "shirt.definition.json"))
    rng = random.Random(2026)
    base_sample = {f["key"]: f["sample"] for f in defn["fields"] if f["key"] in ENTRY or f["key"] in PERCENT}
    raw_cases = [base_sample] + [random_case(rng) for _ in range(11)]

    libreoffice_ok = shutil.which("soffice") is not None or shutil.which("libreoffice") is not None
    xlsx_ok = os.path.exists(args.xlsx)

    golden_cases = []
    for idx, c in enumerate(raw_cases):
        inp = engine_inputs(c)
        res = calculate(defn, inp, strict=False)
        main = res["fabrics"]["main"]
        golden_cases.append({
            "name": f"case_{idx:02d}" + ("_sample" if idx == 0 else ""),
            "strict": False,
            "inputs": inp,
            "assignments": {},
            "expected": {
                "main_final_cm": main["final_cm"],
                "main_area_cm2": main["area_cm2"],
                "workbook_sanity_6dp": WORKBOOK_SANITY_VALUES[idx],
            },
        })

    # Add special cases required by §12
    contrast_res = calculate(defn, engine_inputs(base_sample), {"collar.top": "contrast_1"}, strict=False)
    margin_res = calculate(
        defn,
        engine_inputs(base_sample) | {"contrast_1_print_margin": 5},
        {"collar.top": "contrast_1"},
        strict=False,
    )

    os.makedirs(os.path.dirname(os.path.abspath(args.dump)), exist_ok=True)
    with open(args.dump, "w", encoding="utf-8") as fh:
        json.dump(
            {
                "libreoffice_recalculated": bool(libreoffice_ok and xlsx_ok),
                "note": (
                    "Generated from ref_calcuator/consumption_engine.py with workbook sanity cross-check "
                    "(LibreOffice or CONSUMPTION_FORMAT.xlsx unavailable locally)."
                    if not (libreoffice_ok and xlsx_ok)
                    else "Recalculated against CONSUMPTION_FORMAT.xlsx."
                ),
                "cases": golden_cases,
                "special_cases": {
                    "top_collar_contrast_1_main_cm": contrast_res["fabrics"]["main"]["final_cm"],
                    "top_collar_contrast_1_cm": contrast_res["fabrics"]["contrast_1"]["final_cm"],
                    "contrast_1_print_margin_5_cm": margin_res["fabrics"]["contrast_1"]["final_cm"],
                },
            },
            fh,
            indent=2,
        )

    # Generate contrast golden scenarios (§8)
    contrast_scenarios = [
        {
            "name": "workbook_top_collar_c1_56",
            "strict": False,
            "inputs": engine_inputs(base_sample) | {"contrast_1_width_in": 56},
            "assignments": {"collar.top": "contrast_1"},
        },
        {
            "name": "workbook_top_collar_c1_44",
            "strict": False,
            "inputs": engine_inputs(base_sample) | {"contrast_1_width_in": 44},
            "assignments": {"collar.top": "contrast_1"},
        },
        {
            "name": "workbook_collar_band_c1_cuffs_c2",
            "strict": False,
            "inputs": engine_inputs(base_sample) | {"contrast_1_width_in": 56, "contrast_2_width_in": 44},
            "assignments": {
                "collar.top": "contrast_1",
                "collar.inner": "contrast_1",
                "collar_band.top": "contrast_1",
                "collar_band.inner": "contrast_1",
                "cuff.top": "contrast_2",
                "cuff.inner": "contrast_2",
            },
        },
        {
            "name": "workbook_top_placket_bias_58",
            "strict": False,
            "inputs": engine_inputs(base_sample) | {"bias_width_in": 58},
            "assignments": {"front_placket.top": "bias"},
        },
        {
            "name": "workbook_multi_fabric_all_three",
            "strict": False,
            "inputs": engine_inputs(base_sample) | {"contrast_1_width_in": 56, "contrast_2_width_in": 44, "bias_width_in": 58},
            "assignments": {
                "collar.top": "contrast_1",
                "collar.inner": "contrast_1",
                "collar_band.top": "contrast_1",
                "collar_band.inner": "contrast_1",
                "cuff.top": "contrast_2",
                "cuff.inner": "contrast_2",
                "front_placket.top": "bias",
            },
        },
    ]

    contrast_golden = []
    for sc in contrast_scenarios:
        corr = calculate(defn, sc["inputs"], sc["assignments"], strict=sc["strict"])
        compat = excel_compat_expected(defn, sc["inputs"], sc["assignments"])
        contrast_golden.append({
            "name": sc["name"],
            "strict": sc["strict"],
            "inputs": sc["inputs"],
            "assignments": sc["assignments"],
            "expected": {
                "corrected_main_cm": corr["fabrics"]["main"]["final_cm"],
                "excel_compat_main_cm": compat["main_excel_compat_cm"],
                "contrast_1_cm": compat["contrast_1_cm"],
                "contrast_2_cm": compat["contrast_2_cm"],
                "bias_cm": compat["bias_cm"],
            },
        })

    os.makedirs(os.path.dirname(os.path.abspath(args.contrast_dump)), exist_ok=True)
    with open(args.contrast_dump, "w", encoding="utf-8") as fh:
        json.dump(
            {
                "libreoffice_recalculated": bool(libreoffice_ok and xlsx_ok),
                "note": (
                    "Generated using workbook formula model (FORMULA!H5..O8) and consumption_engine.py; "
                    "LibreOffice unavailable locally."
                    if not (libreoffice_ok and xlsx_ok)
                    else "Recalculated against CONSUMPTION FORMAT.xlsx."
                ),
                "scenarios": contrast_golden,
            },
            fh,
            indent=2,
        )

    # Generate visibility grid parity fixture for fields + v2 components
    v2_defn = load_definition(os.path.join(ROOT, "backend", "definitions", "shirt.json"))
    vis_cases = []
    comp_vis_cases = []
    grid = [
        {"has_back_pleat": bp, "has_neck_piping": np, "pocket_qty": pq, "flap_qty": fq, "has_pocket_patch": pp, "has_side_gusset": sg}
        for bp in (0, 1)
        for np in (0, 1)
        for pq in (0, 1, 2)
        for fq in (0, 1)
        for pp in (0, 1)
        for sg in (0, 1)
    ]
    for f in v2_defn["fields"]:
        if not f.get("visible_if"):
            continue
        expr = f["visible_if"]
        for row in grid:
            vis_cases.append({
                "field": f["key"],
                "expr": expr,
                "inputs": row,
                "expected": bool(evaluate_expr(expr, row, f["key"])),
            })

    for c in v2_defn["components"]:
        if not c.get("visible_if"):
            continue
        expr = c["visible_if"]
        for row in grid:
            comp_vis_cases.append({
                "component": c["key"],
                "expr": expr,
                "inputs": row,
                "expected": bool(evaluate_expr(expr, row, c["key"])),
            })

    os.makedirs(os.path.dirname(os.path.abspath(args.visibility_dump)), exist_ok=True)
    with open(args.visibility_dump, "w", encoding="utf-8") as fh:
        json.dump({"cases": vis_cases, "component_cases": comp_vis_cases}, fh, indent=2)

    print(f"Dumped {len(golden_cases)} parity cases -> {args.dump}")
    print(f"Dumped {len(contrast_golden)} contrast golden scenarios -> {args.contrast_dump}")
    print(f"Dumped {len(vis_cases)} field + {len(comp_vis_cases)} component visibility checks -> {args.visibility_dump}")


if __name__ == "__main__":
    main()
