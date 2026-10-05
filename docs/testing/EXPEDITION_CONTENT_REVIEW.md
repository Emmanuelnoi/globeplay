# Expedition content review

Date: 2026-10-04. Scope: five bundled v1 packs, 30 stops. `reviewed` in the content contract means an **agent editorial/source check**, not human approval. Human source/geopolitical and accessibility review remains a release gate. Do not describe the launch portfolio as human-approved until an owner has reviewed it.

## Content and primary-source ledger

| Pack | Stops | Checked claims / sources | Qualification |
| --- | ---: | --- | --- |
| Wonders of the World | 7 | [Petra](https://whc.unesco.org/en/list/326/), [Taj Mahal](https://whc.unesco.org/en/list/252/), [Great Wall](https://whc.unesco.org/en/list/438/), [Great Barrier Reef](https://whc.unesco.org/en/list/154/), [Serengeti](https://whc.unesco.org/en/list/156/), [Iguazú](https://whc.unesco.org/en/list/303/), [Machu Picchu](https://whc.unesco.org/en/list/274/) — UNESCO | Authored selection of natural/cultural landmarks, not the official New Seven Wonders list. Iguazú explicitly shared Argentina/Brazil; marker uses the Argentine park, not exclusive ownership. |
| Capital Relay | 6 | [Ottawa](https://ottawa.ca/en/business/economic-development-services/economic-development/why-ottawa), [Brasília](https://www.gov.br/g20/pt-br/sobre-o-g20/cidades-sede/brasilia-df), [Paris](https://whc.unesco.org/en/list/600/), [Nairobi](https://www.mfa.go.ke/kenya), [Tokyo](https://www.english.metro.tokyo.lg.jp/w/000-101-007591), [Canberra](https://www.nca.gov.au/education/canberras-history) — municipal/national authorities and UNESCO | Capital-country pairs only; no changing population or office-holder statistics. Ordering means authored route sequence, not geographic ranking. Metropolitan France identified explicitly. |
| Border Quest | 6 | Germany–Switzerland and Switzerland–Austria: [Swiss FDFA](https://www.aboutswitzerland.eda.admin.ch/en/geography); Austria–Italy: [Austrian Ministry](https://www.bmeia.gv.at/oev-wien/about-austria/geography); enclosed San Marino: [San Marino authority](https://www.caa-mna.sm/about-san-marino) | Germany → Switzerland → Austria → Italy → San Marino → Italy. Sovereign San Marino is not presented as part of Italy. Simplified routes are not legal boundary traces, roads or travel-permission guidance. No disputed-boundary quiz. |
| Climate Lines | 5 | Broad climate categories and elevation: [NOAA JetStream](https://www.noaa.gov/jetstream/global/climate-zones); coordinate interpretation: [NOAA Ocean Service](https://oceanservice.noaa.gov/facts/longitude.html) | Representative authored latitude markers (0°, 27° N, 45° N, 69° N, 13° S), not country averages, measured climate observations or whole-country classifications. Latitude is not treated as the only control on climate. |
| Time Zone Chase | 6 | Coordinate meaning: [NOAA](https://oceanservice.noaa.gov/facts/longitude.html); time/longitude teaching context: [Royal Museums Greenwich activity](https://www.rmg.co.uk/file/4442/download?token=U8W7DBGj) | All offsets explicitly hypothetical and fixed, not live civil time or national time-zone summaries. Arithmetic is authored worksheet data; UTC rollover checked (20+9=05 next day). No network clock service or seasonal-rule claim. |

All source URLs use HTTPS and were searched/opened on the review date. The Swiss FDFA geography page explicitly gives publication date 2023-07-17; other exact living pages did not reliably provide a publication date, so their metadata says `undated` rather than inventing one. Source links are optional further reading: answer evaluation works from bundled narrative and task data offline. Stories are original paraphrases, not reproduced source text.

## Technical review

- Five generic task discriminators exercised; no behavior switches on pack ID. Every correct answer evaluates through the shared registry.
- Canonical country IDs validated; stable pack/stop/stamp IDs; ordered route legs reference their predecessor. Integer `contentVersion: 1` uses the established repository/resume convention; semantic-version rollout is not claimed.
- Stories ≤90 words, text location/route alternatives included, explicit hints cost 20 of 100 available task points.
- Comparison rows are authored latitude values explicitly labelled as markers. No hidden live data or unsupported national statistic.
- No external images/audio or bird/GBIF dependency. `offlineAssets: []` means no extra pack assets, not zero content bytes: production build must precache the JavaScript chunks containing the lazy pack imports.
- Tests enforce stop counts, task coverage, primary-host allowlist, source/access metadata, text alternatives, bounded serialized content size and correct-answer evaluation. Host allowlisting is not a substitute for human content review.

## Owner release review still required

Read each story/question/explanation against its linked source; approve terminology and geography, including shared landscapes and enclosed sovereign states. Inspect all tasks with keyboard/search rather than canvas, at mobile/200% zoom and with WebGL unavailable. Verify cached packs actually complete offline. No external human reviewer or screen-reader QA is claimed by this document.
