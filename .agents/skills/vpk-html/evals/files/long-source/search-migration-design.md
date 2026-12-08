# Design doc: moving product search from the legacy cluster to the shared search platform

Input for the vpk-html eval "long-source-distilled". A long working document: decisions, numbers and caveats are mixed with background the reader of the story does not need.

Status: approved by the search guild on 14 November 2026, pending the capacity review.
Authors: search platform team. Reviewers: storefront, data platform, SRE.

## 1. Summary

Product search runs on a dedicated Elasticsearch 7.10 cluster ("legacy cluster") that the storefront team operates. The shared search platform (OpenSearch 2.17, operated by the search platform team) now hosts eleven other indices. We propose moving product search onto the shared platform in three phases between January and April 2027, retiring the legacy cluster by 30 April 2027.

The move removes a cluster that costs $41,800 per month, ends the storefront team's on-call for search infrastructure, and puts product search on a version that still receives security fixes. Elasticsearch 7.10 has had no security release since 2023.

The main risk is relevance: the shared platform uses a different default tokenizer, and the offline evaluation shows a small relevance drop on long-tail queries that we have not yet fixed.

## 2. Background

### 2.1 How search works today

The storefront calls the search service, which queries the legacy cluster. The cluster has 18 data nodes (r6g.2xlarge) and 3 dedicated masters. Product updates arrive through the catalog change stream and are indexed within 90 seconds at p95.

The index holds 4.2 million products across 14 locales. Peak traffic is 3,900 queries per second during the November sale; a normal weekday peak is 1,150 queries per second.

### 2.2 Why the legacy cluster exists

The cluster was created in 2019, before the shared platform existed. It was meant to be temporary. Since then the storefront team has maintained it alongside their product work. Over the last 12 months it caused 7 pages to the storefront on-call, 3 of them outside working hours.

### 2.3 What the shared platform offers

The shared platform runs OpenSearch 2.17 on a managed fleet with autoscaling between 24 and 60 data nodes. It provides index templates, a relevance-testing harness, blue-green index swaps and a 24/7 on-call rotation staffed by the search platform team. Eleven indices run on it today, including help-centre search and internal people search.

## 3. Goals and non-goals

Goals:

- Retire the legacy cluster by 30 April 2027.
- Keep p95 search latency at or below today's 180 ms during the move.
- Keep relevance within 1 point of today's NDCG@10 on the standard evaluation set.
- Move search on-call from the storefront team to the search platform team.

Non-goals:

- Changing the ranking model. Ranking stays as it is; this is a platform move.
- Adding new locales. The 14 locales move as they are.
- Redesigning the search UI.

## 4. Measurements so far

### 4.1 Latency

We mirrored 10% of production traffic to a shadow index on the shared platform for two weeks in October 2026.

| Measure | Legacy cluster | Shared platform (shadow) |
| --- | --- | --- |
| p50 latency | 42 ms | 38 ms |
| p95 latency | 180 ms | 151 ms |
| p99 latency | 410 ms | 298 ms |
| Error rate | 0.04% | 0.03% |

The shadow ran at 10% of traffic. We have not yet load-tested the shared platform at the November peak of 3,900 queries per second; the capacity review on 9 December 2026 covers that.

### 4.2 Relevance

Offline evaluation on the standard set of 12,000 judged queries:

| Query group | Share of traffic | Legacy NDCG@10 | Shared NDCG@10 |
| --- | --- | --- | --- |
| Head (top 1,000 queries) | 61% | 0.81 | 0.81 |
| Torso | 27% | 0.74 | 0.73 |
| Long tail | 12% | 0.62 | 0.58 |
| Overall | 100% | 0.77 | 0.76 |

The long-tail drop is 4 points. We believe it comes from the tokenizer: the shared platform's default splits hyphenated product codes ("XR-200") into two tokens. A custom tokenizer that keeps product codes whole recovered 3 of the 4 points in a first test, but that test used only the English locale.

### 4.3 Cost

| Item | Monthly cost |
| --- | --- |
| Legacy cluster (18 data nodes, 3 masters, storage) | $41,800 |
| Shared platform, product search share (estimated) | $17,300 |
| Migration engineering (one-time, 3 engineers for 4 months) | not a monthly cost |

The shared platform estimate assumes the autoscaling policy holds at the November peak. If the capacity review requires a higher floor, the estimate rises; the search platform team will give a revised number after the review.

## 5. Plan

### Phase 1: dual write (January 2027)

The catalog change stream writes to both clusters. The legacy cluster keeps serving all traffic. Exit criterion: the two indices agree on 99.9% of documents for seven consecutive days.

### Phase 2: gradual read shift (February to March 2027)

Reads move to the shared platform by locale, starting with the three smallest locales and ending with en-US. Each step runs for at least five days. Rollback is a configuration change in the search service and takes under five minutes.

Exit criterion for each locale: p95 latency at or below 180 ms and NDCG@10 within 1 point of the legacy value for that locale.

### Phase 3: retire (April 2027)

Stop dual writes, take a final snapshot of the legacy index, keep it for 90 days, and delete the cluster by 30 April 2027.

## 6. Risks

| Risk | Likelihood | Mitigation |
| --- | --- | --- |
| Long-tail relevance stays 4 points down in non-English locales | medium | Ship the product-code tokenizer for every locale before Phase 2; do not move a locale that misses its relevance criterion |
| Shared platform cannot hold the November peak | low until the capacity review says otherwise | Capacity review on 9 December 2026; Phase 2 does not start without its sign-off |
| Dual write doubles indexing lag | low | Measured at +6 seconds p95 in the shadow test |
| The storefront team loses search expertise | medium | Two storefront engineers join the search platform on-call shadow rotation for one quarter |

## 7. Open questions

1. Who owns relevance tuning after the move: storefront or search platform? Not decided; the guild meets on 6 January 2027.
2. Does the legal hold on the 2025 audit require keeping the legacy snapshot longer than 90 days? Legal has not answered.

## 8. Decision requested

Approve Phase 1 to start on 6 January 2027, on condition that the capacity review signs off before Phase 2.

## Appendix A: index settings compared

The legacy index uses 36 primary shards with 1 replica. The shared platform template uses 24 primary shards with 2 replicas, sized by the platform's shard calculator. Refresh interval is 1 second on both.

## Appendix B: glossary

- NDCG@10: normalised discounted cumulative gain over the top 10 results; 1.0 is a perfect ranking.
- Head, torso, long tail: query groups by frequency; the head is the 1,000 most frequent queries.
- Dual write: writing every change to both clusters while only one serves reads.
