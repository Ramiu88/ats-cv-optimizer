import sys, datetime as dt
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
import matplotlib.dates as mdates

# Calendrier du projet, d'après l'historique Git (dépôt cloné le 17 décembre 2026).
phases = [
    ("Cadrage, conception, première version du rapport", "2026-12-17", 8),
    ("Développement du frontend", "2026-12-17", 11),
    ("API, service NLP et Docker", "2026-12-24", 4),
    ("Corpus, évaluation expérimentale, tests", "2026-12-28", 4),
    ("Finalisation du rapport, préparation", "2026-12-31", 4),
    ("Soutenance", "2027-01-04", 1),
]
fig, ax = plt.subplots(figsize=(10, 4.0), dpi=150)
for i, (name, start, days) in enumerate(phases):
    s = dt.date.fromisoformat(start)
    color = "#4A6FA5" if name.startswith(("Développement", "API")) else "#9FB4D6"
    ax.barh(i, days, left=mdates.date2num(s), height=0.55, color=color)
ax.set_yticks(range(len(phases)))
ax.set_yticklabels([p[0] for p in phases], fontsize=9)
ax.invert_yaxis()
ax.xaxis_date()
ax.xaxis.set_major_locator(mdates.DayLocator(interval=2))
ax.xaxis.set_major_formatter(mdates.DateFormatter("%d/%m"))
plt.setp(ax.get_xticklabels(), fontsize=8, rotation=45)
ax.grid(axis="x", color="#dddddd", linewidth=0.6)
ax.set_axisbelow(True)
for side in ("top", "right"):
    ax.spines[side].set_visible(False)
ax.set_xlabel("Date", fontsize=9)
plt.tight_layout()
plt.savefig(sys.argv[1])
