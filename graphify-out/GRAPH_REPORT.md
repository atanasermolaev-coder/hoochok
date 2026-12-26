# Graph Report - hoochok  (2026-12-26)

## Corpus Check
- cluster-only mode — file stats not available

## Summary
- 928 nodes · 2236 edges · 50 communities (40 shown, 10 thin omitted)
- Extraction: 94% EXTRACTED · 6% INFERRED · 0% AMBIGUOUS · INFERRED: 138 edges (avg confidence: 0.9)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `9220a312`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- Community 0
- Community 1
- Community 2
- Community 3
- Community 4
- Community 5
- Community 6
- Community 7
- Community 8
- Community 9
- Community 10
- Community 11
- Community 12
- Community 13
- Community 14
- Community 15
- Community 16
- Community 17
- Community 18
- Community 19
- Community 20
- Community 21
- Community 22
- Community 23
- Community 24
- Community 25
- Community 26
- Community 27
- Community 28
- Community 29
- Community 30
- Community 31
- Community 32
- Community 33
- Community 34
- Community 35
- Community 36
- Community 37
- Community 38
- Community 39
- Community 40
- Community 41
- Community 42
- Community 43
- Community 48
- Community 49

## God Nodes (most connected - your core abstractions)
1. `FactChecker` - 24 edges
2. `Publication` - 21 edges
3. `init()` - 20 edges
4. `clean()` - 17 edges
5. `search()` - 17 edges
6. `ScanService` - 15 edges
7. `api()` - 15 edges
8. `compare()` - 15 edges
9. `integrity_status()` - 15 edges
10. `analyze_conditions()` - 15 edges

## Surprising Connections (you probably didn't know these)
- `fail()` --calls--> `OcrError`  [INFERRED]
  tests/test_api.py → src/kruchok/adapters/ocr.py
- `test_blank()` --uses--> `NoTextFound`  [INFERRED]
  tests/test_core.py → src/kruchok/domain/ports.py
- `test_pr5_evidence_must_reference_studied_publication()` --uses--> `Publication`  [INFERRED]
  tests/test_v12_architecture_and_features.py → src/kruchok/domain/entities.py
- `test_pr6_missing_source_metadata_and_failed_search()` --uses--> `SearchPort`  [INFERRED]
  tests/test_v12_architecture_and_features.py → src/kruchok/domain/ports.py
- `StaticSearch` --uses--> `SearchResponse`  [INFERRED]
  tests/test_v12_architecture_and_features.py → src/kruchok/domain/ports.py

## Import Cycles
- None detected.

## Communities (50 total, 10 thin omitted)

### Community 0 - "Community 0"
Cohesion: 0.05
Nodes (42): classify(), feature_tokens(), features(), OcrEngine, OcrError, parse_tsv(), parse_tsv_lines(), recognize() (+34 more)

### Community 1 - "Community 1"
Cohesion: 0.11
Nodes (49): append(), element(), markText(), select(), react, react-dom, @tanstack/react-query, Block (+41 more)

### Community 2 - "Community 2"
Cohesion: 0.05
Nodes (24): create_app(), lifespan(), JsonBodyLimit, privacy_headers(), factcheck(), read_source(), BlockResponse, CheckRequest (+16 more)

### Community 3 - "Community 3"
Cohesion: 0.09
Nodes (30): extract_google(), google_claims(), google_enabled(), publisher_articles(), check_rate(), clean(), crossref(), search() (+22 more)

### Community 4 - "Community 4"
Cohesion: 0.08
Nodes (32): decode_image(), InvalidImage, check(), scan(), rule_matches(), Technique, image_bytes(), test_advertising_review() (+24 more)

### Community 5 - "Community 5"
Cohesion: 0.07
Nodes (29): build, condition, environment, healthcheck, read_only, restart, security_opt, tmpfs (+21 more)

### Community 6 - "Community 6"
Cohesion: 0.12
Nodes (8): run(), main(), external_rows(), main(), make(), load(), main(), metrics()

### Community 7 - "Community 7"
Cohesion: 0.09
Nodes (11): test_bad_image(), test_check_invalid(), test_get(), test_invalid_text(), test_search_error(), test_search_mock(), test_text_api(), test_upload() (+3 more)

### Community 8 - "Community 8"
Cohesion: 0.10
Nodes (11): approved_url(), ArticleParser, clean_text(), parse_publication(), PublicSourceReader, walk_json(), get_fact_checker(), SourceReadError (+3 more)

### Community 9 - "Community 9"
Cohesion: 0.12
Nodes (11): analyze_conditions(), BlockKind, CheckResult, FactResult, PurchaseResult, PurchaseTerm, Stance, utc_now() (+3 more)

### Community 10 - "Community 10"
Cohesion: 0.19
Nodes (24): list(), remove(), act(), add(), busy(), button(), init(), input() (+16 more)

### Community 11 - "Community 11"
Cohesion: 0.12
Nodes (16): explicit_differences(), normalize_claim(), number_context(), review_verdict(), canonical_identity(), compare(), domain(), normalize() (+8 more)

### Community 12 - "Community 12"
Cohesion: 0.17
Nodes (11): metrics(), run(), eval_(), smooth(), attention(), AttentionModel, density(), features() (+3 more)

### Community 13 - "Community 13"
Cohesion: 0.16
Nodes (13): ml_candidate_allowed(), model(), neutral_refusal(), TechniqueClassifier, integrity_status(), ocr_status(), onnx_model(), encoder() (+5 more)

### Community 14 - "Community 14"
Cohesion: 0.17
Nodes (7): WebSearchAdapter, _FunctionSearchAdapter, Publication, SearchPort, SearchResponse, FixtureSearch, test_user_source_cannot_fake_review_and_requires_explicit_access()

### Community 15 - "Community 15"
Cohesion: 0.09
Nodes (22): action, default_icon, default_popup, default_title, background, service_worker, 128, 16 (+14 more)

### Community 16 - "Community 16"
Cohesion: 0.16
Nodes (13): add(), clear(), Entry, IHistory, LocalHistory, store, HistoryEntry, makeEntry() (+5 more)

### Community 17 - "Community 17"
Cohesion: 0.17
Nodes (17): ApiClient, ApiPath, IRestApi, apiClient, scanTab(), browserFamily(), consumeTicket(), extensionApi (+9 more)

### Community 18 - "Community 18"
Cohesion: 0.21
Nodes (16): clear(), scan(), startAuto(), stopAuto(), Window, paidOptionText(), PAYMENT_FIELD, policyLinks() (+8 more)

### Community 19 - "Community 19"
Cohesion: 0.13
Nodes (9): review_advertising(), test_ad_superlative(), test_vague_study_not_method(), StaticSearch, test_ad_evidence_per_statement(), test_pr5_evidence_must_reference_studied_publication(), test_pr6_fact_checker_source_and_verdict_from_real_schema(), test_pr6_missing_source_metadata_and_failed_search() (+1 more)

### Community 20 - "Community 20"
Cohesion: 0.11
Nodes (17): GOOGLE_FACTCHECK_API_KEY, KRUCHOK_ENABLE_SEARCH, interval, retries, start_period, test, timeout, build (+9 more)

### Community 21 - "Community 21"
Cohesion: 0.18
Nodes (8): publisher_query(), google_enabled(), Evidence, Verdict, SourceReader, FactChecker, safe_url(), _source_as_publication()

### Community 22 - "Community 22"
Cohesion: 0.25
Nodes (15): steps, steps, steps, steps, if, name, run, shell (+7 more)

### Community 24 - "Community 24"
Cohesion: 0.16
Nodes (13): devDependencies, @types/chrome@^0.1.25, typescript@^5.9.0, name, private, scripts, build, test (+5 more)

### Community 25 - "Community 25"
Cohesion: 0.15
Nodes (12): concurrency, cancel-in-progress, group, name, on, pull_request, push, workflow_dispatch (+4 more)

### Community 26 - "Community 26"
Cohesion: 0.18
Nodes (7): embed(), similarity(), test_actual_test_split_and_selection_locked(), test_bilingual_retrieval_paraphrase(), test_empty_query_returns_unknown(), test_encoder_error_is_unavailable_not_probability(), test_encoder_normalized_finite()

### Community 27 - "Community 27"
Cohesion: 0.19
Nodes (11): @types/react, @types/react-dom, vite, devDependencies, @types/react@^19.1.0, @types/react-dom@^19.1.0, vite@^7.2.0, name (+3 more)

### Community 28 - "Community 28"
Cohesion: 0.18
Nodes (10): compilerOptions, lib, module, moduleResolution, noEmit, skipLibCheck, strict, target (+2 more)

### Community 29 - "Community 29"
Cohesion: 0.18
Nodes (10): compilerOptions, jsx, lib, module, moduleResolution, noEmit, skipLibCheck, strict (+2 more)

### Community 31 - "Community 31"
Cohesion: 0.20
Nodes (6): calls, chrome, events, session, store, tab

### Community 32 - "Community 32"
Cohesion: 0.22
Nodes (8): BASE, Finding, PolicyLink, privacy, purchase, rules, ScanPage, Settings

### Community 33 - "Community 33"
Cohesion: 0.29
Nodes (8): strategy, strategy, os, requirements, engine, include, fail-fast, matrix

### Community 34 - "Community 34"
Cohesion: 0.25
Nodes (8): name, runs-on, timeout-minutes, runs-on, timeout-minutes, jobs, browsers, docker

### Community 37 - "Community 37"
Cohesion: 0.47
Nodes (4): get(), main(), result(), demo()

### Community 38 - "Community 38"
Cohesion: 0.40
Nodes (3): manifest, portableHosts, variants

### Community 39 - "Community 39"
Cohesion: 0.40
Nodes (5): KRUCHOK_BROWSER_ENGINE, KRUCHOK_BROWSER_FIXTURES, KRUCHOK_REQUIRE_NATIVE, KRUCHOK_USE_BUNDLED, env

### Community 40 - "Community 40"
Cohesion: 0.40
Nodes (5): release, if, needs, runs-on, timeout-minutes

### Community 41 - "Community 41"
Cohesion: 0.40
Nodes (5): windows-installer, if, needs, runs-on, timeout-minutes

### Community 42 - "Community 42"
Cohesion: 0.50
Nodes (4): name, runs-on, timeout-minutes, backend

### Community 43 - "Community 43"
Cohesion: 0.50
Nodes (4): scripts, build, dev, preview

## Knowledge Gaps
- **1 isolated node(s):** `kruchok`
  These have ≤1 connection - possible missing edges. (Counts symbols only; 308 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **10 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `jobs` connect `Community 34` to `Community 25`, `Community 40`, `Community 41`, `Community 42`?**
  _High betweenness centrality (0.063) - this node is a cross-community bridge._
- **Are the 12 inferred relationships involving `FactChecker` (e.g. with `factcheck()` and `Evidence`) actually correct?**
  _`FactChecker` has 12 INFERRED edges - model-reasoned connections that need verification._
- **What connects `kruchok` to the rest of the system?**
  _1 weakly-connected nodes found - possible missing edges._
- **Should `Community 0` be split into smaller, more focused modules?**
  _Cohesion score 0.052160493827160495 - nodes in this community are weakly interconnected._
- **Why does `browsers` connect `Community 34` to `Community 22`, `Community 33`?**
  _High betweenness centrality (0.020) - this node is a cross-community bridge._
- **Should `Community 1` be split into smaller, more focused modules?**
  _Cohesion score 0.11304347826086956 - nodes in this community are weakly interconnected._
- **Why does `typescript` connect `Community 24` to `Community 27`?**
  _High betweenness centrality (0.017) - this node is a cross-community bridge._