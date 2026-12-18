# Ondina diagram brand profile

Date: 2026-10-18. Task-local profile; no global skill files were changed.

Source: `frontend/src/index.css` brand scale and `frontend/public/icon-512.png`. The user explicitly selected the repository brand as the visual authority.

| Semantic role | Token | Source |
| --- | --- | --- |
| Paper | `#f0f8fe` | brand-50 |
| Secondary paper | `#e0f1ff` | brand-100 |
| Accent and status identifiers | `#245f8a` | brand-800 |
| Ink | `#17364d` | Derived dark blue for text |
| Muted text | `#465b6b` | Derived slate blue for text |
| Decorative rule | `#9fb8ca` | Derived border only |

Typography follows the application's system sans-serif direction. HTML uses Arial, Helvetica and the system sans-serif fallback; there are no remote font requests. Body text, IDs and labels remain sans-serif, because the audience is nontechnical. All states carry explicit Spanish labels and a written legend; color is never the only status signal. Coordinator feedback authorized distinct accessible status colors: completed `#166534`, completed with observations `#854d0e`, partial `#9a3412`, Sprint 2 `#245f8a`, retired `#52606d`.

Each HTML is self-contained, including the embedded logo, inline SVG, CSS and accessibility title/description. The canvas is 1440 by 1000 CSS pixels (fit preset); PNG export at scale 2 produces 2880 by 2000 pixels. Landscape Word sections preserve the diagram width for reading and projection.
