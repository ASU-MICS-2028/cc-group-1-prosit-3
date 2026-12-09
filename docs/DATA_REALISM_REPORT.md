# SmartCity Accra — Synthetic Data Realism Validation Report

> **Dataset Scale Evaluated:** `299,960` records (`150,000` traffic, `74,960` smart waste bins, `75,000` smart energy meters) across 8 Accra zones (*Kwame Nkrumah Circle, Makola Market, East Legon, Osu, Madina, Spintex, Airport/Tetteh Quarshie, Tema*).  
> **Generator:** [`analytics/generator/generate_accra_data.py`](../analytics/generator/generate_accra_data.py) · **Validator:** [`analytics/validation/validate_realism.py`](../analytics/validation/validate_realism.py)  
> **Overall Status:** `PASSED` (all domain realism assertions passed)

---

## 1. Traffic Sensor Realism

Accra commuters face bimodal peak congestion during morning (`07:00–09:00`) and evening (`17:00–20:00`) rush hours, with central interchanges (*Circle*, *Makola*, *Tetteh Quarshie*) carrying disproportionately higher traffic than residential neighborhoods (*East Legon*).

| Realism Check | Observed Value | Status |
| --- | :---: | :---: |
| Morning rush peak > 2× overnight trough | Verified | PASS |
| Evening rush peak > 2× overnight trough | Verified | PASS |
| Greenshields speed–volume correlation ($r < -0.65$) | **$r = -0.829$** | PASS |
| Circle / Makola hotspot skew (> 2.5× East Legon) | Verified | PASS |
| Simulated corrupt sensor packets handled cleanly | `716` packets (`~0.48%`) | PASS |

![Accra Traffic Realism](figures/realism_traffic.png)

---

## 2. Energy Smart-Meter Realism

Accra's distribution network exhibits distinct residential evening peaks (`18:00–22:00`, e.g., *East Legon*) versus commercial daytime peaks (*Makola*), voltage sags proportional to feeder load, and elevated variance in high-loss feeders (*Makola*, *Madina*) reflecting technical losses and unmetered load.

| Realism Check | Observed Value | Status |
| --- | :---: | :---: |
| Residential evening peak > midday load | Verified | PASS |
| Voltage–load sag correlation ($r < -0.50$) | **$r = -0.618$** | PASS |
| High-loss feeder variance > 2× residential baseline | **Makola `6.30` vs. East Legon `0.86`** | PASS |

![Accra Energy Realism](figures/realism_energy.png)

---

## 3. Smart Waste Bin Realism

Ultrasonic fill-level telemetry stays strictly bounded in `[0, 100%]`, simulates realistic sensor jitter (`±1.8%`), market-day surges in *Makola* and *Circle*, and automated pickup resets once subscriber bins cross the dispatch threshold.

| Realism Check | Observed Value | Status |
| --- | :---: | :---: |
| All readings bounded within `[0%, 100%]` | Verified | PASS |
| Commercial market fill velocity > residential | Verified | PASS |
| Share of readings ≥ 75% fill (Makola vs. East Legon) | `16.9%` vs. `15.9%` | PASS |

![Accra Waste Realism](figures/realism_waste.png)
