"""Measures of section 5.4 of chapter 4 (no model needed)."""
from collections import defaultdict


def prf(tp: int, fp: int, fn: int) -> dict:
    """Precision, recall and F1 (eq. 4.1)."""
    p = tp / (tp + fp) if tp + fp else 0.0
    r = tp / (tp + fn) if tp + fn else 0.0
    return {"P": p, "R": r, "F1": 2 * p * r / (p + r) if p + r else 0.0, "VP": tp, "FP": fp, "FN": fn}


def precision_at_k(scores: dict[str, float], relevant: set[str], k: int = 5) -> float:
    """Precision@k (eq. 4.2) of the ranking given by the scores.

    Offers with the same score have no order between them: when such a group
    crosses rank k, its expected share of relevant offers is counted, so the
    result does not depend on file names.
    """
    groups = defaultdict(list)
    for offer, s in scores.items():
        groups[round(s, 9)].append(offer)
    hits, left = 0.0, k
    for s in sorted(groups, reverse=True):
        group = groups[s]
        taken = min(left, len(group))
        hits += taken * sum(o in relevant for o in group) / len(group)
        left -= taken
        if not left:
            break
    return hits / k


def cohen_kappa(pairs: list[tuple[int, int]]) -> float:
    """Agreement of the two annotators, corrected for chance."""
    n = len(pairs)
    observed = sum(a == b for a, b in pairs) / n
    a1, b1 = sum(a for a, _ in pairs) / n, sum(b for _, b in pairs) / n
    expected = a1 * b1 + (1 - a1) * (1 - b1)
    return 1.0 if expected == 1 else (observed - expected) / (1 - expected)
