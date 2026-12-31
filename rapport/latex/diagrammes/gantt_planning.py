import sys, datetime as dt
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
import matplotlib.dates as mdates

# Planning prévisionnel : dates à ajuster au calendrier officiel du PFA.
phases = [
    ("Cadrage, cahier des charges, état de l'art", "2026-12-01", 14),
    ("Conception (UML, modélisation NLP, maquettes)", "2026-12-15", 14),
    ("Sprint 1 : comptes, CV, prétraitement NLP", "2026-12-29", 14),
    ("Sprint 2 : extraction par règles, lisibilité ATS, éditeur", "2027-01-12", 14),
    ("Sprint 3 : matching sémantique, poste cible", "2027-01-26", 14),
    ("Sprint 4 : recommandation, admin, export", "2027-02-09", 14),
    ("Corpus, évaluation expérimentale, tests", "2027-02-23", 14),
    ("Rédaction du rapport, soutenance", "2027-03-09", 7),
]
fig, ax = plt.subplots(figsize=(10, 4.0), dpi=150)
for i, (name, start, days) in enumerate(phases):
    s = dt.date.fromisoformat(start)
    color = "#4A6FA5" if name.startswith("Sprint") else "#9FB4D6"
    ax.barh(i, days, left=mdates.date2num(s), height=0.55, color=color)
ax.set_yticks(range(len(phases)))
ax.set_yticklabels([p[0] for p in phases], fontsize=9)
ax.invert_yaxis()
ax.xaxis_date()
ax.xaxis.set_major_locator(mdates.WeekdayLocator(byweekday=mdates.MO, interval=1))
ax.xaxis.set_major_formatter(mdates.DateFormatter("%d/%m"))
plt.setp(ax.get_xticklabels(), fontsize=8, rotation=45)
ax.grid(axis="x", color="#dddddd", linewidth=0.6)
ax.set_axisbelow(True)
for side in ("top", "right"):
    ax.spines[side].set_visible(False)
ax.set_xlabel("Semaine (lundi)", fontsize=9)
plt.tight_layout()
plt.savefig(sys.argv[1])
