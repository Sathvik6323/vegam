# FAANG & Product Company Interview Prep — Course Blueprint

## Audience and outcomes
- **Audience:** intermediate developer comfortable with one programming language and basic data structures.
- **Format:** 8-week balanced plan, 6 study sessions per week, 60–90 minutes per session.
- **Outcomes:** recognize high-frequency interview patterns, explain complexity, implement clean solutions, reason about SQL/data models, and communicate system-design trade-offs under pressure.

## Source policy
- All lessons and exercises are original Vyuha content informed by the topic maps in clearly licensed resources.
- Pack license: `CC-BY-SA-4.0`.
- Adapted-from credits: `jwasham/coding-interview-university` (CC-BY-SA-4.0), `yangshun/tech-interview-handbook` (MIT), and `donnemartin/system-design-primer` (CC BY 4.0).
- Unlicensed repositories are reference links only and are not adapted.

## Shared exercise rules
- 12 exercises per chapter.
- Elo progression: exercises 1–4 = 900–1100; 5–10 = 1150–1400; 11–12 = 1450–1600.
- Every explanation is at least 80 characters and follows: correct answer → distractor/common mistake → transferable heuristic.
- Every chapter uses its `concept_tag` on all exercises.
- Early exercises use faded support; later exercises remove scaffolding.
- Avoid copied snippets, trick questions, ambiguous answers, and language-specific trivia unrelated to the pattern.

---

## Week 1 — Complexity, Arrays & Hashing
**Mental model:** choose the simplest data structure that makes the required operation cheap.

**Concepts**
1. Big-O and amortized analysis.
2. Hash maps/sets for lookup, frequency, and deduplication.
3. Prefix sums and difference arrays.
4. Two-pointer and sliding-window invariants.

**Exercise allocation**
- 4 `fill_blank`: complexity notation, hash-map complement lookup, prefix-sum recurrence, window shrink condition.
- 3 `output_blitz`: dynamic-array growth, hash collision average case, prefix-map subarray result.
- 3 `parsons_order`: frequency count, two-sum skeleton, prefix-sum construction.
- 1 `spot_the_bug`: off-by-one or overwritten frequency bug.
- 1 `architecture_tradeoff`: sorting vs hashing vs heap under memory/time constraints.

---

## Week 2 — Strings, Two Pointers & Sliding Windows
**Mental model:** maintain a valid window or pair invariant instead of recomputing every substring.

**Concepts**
1. Two-pointer convergence.
2. Sliding-window expansion/shrink rules.
3. Character-frequency maps and anagrams.
4. Palindromes and subsequences.

**Exercise allocation**
- 4 `fill_blank`: pointer movement, window validity, anagram key, subsequence match.
- 3 `parsons_order`: reverse-in-place, longest unique substring, palindrome check.
- 3 `output_blitz`: window result, anagram comparison, subsequence result.
- 1 `spot_the_bug`: stale frequency count or incorrect shrink.
- 1 `architecture_tradeoff`: rolling hash vs direct comparison for repeated substring search.

---

## Week 3 — Linked Lists, Stacks & Queues
**Mental model:** pointer rewiring and LIFO/FIFO invariants turn traversal into local, predictable operations.

**Concepts**
1. Dummy-head and pointer rewiring.
2. Fast/slow pointers and cycle detection.
3. Monotonic stacks.
4. Queues, deques, and BFS frontiers.

**Exercise allocation**
- 4 `fill_blank`: next-pointer update, cycle proof condition, monotonic comparison, queue enqueue/dequeue.
- 3 `parsons_order`: reverse list, detect cycle, implement queue with two stacks.
- 3 `output_blitz`: pointer result, stack state, queue order.
- 1 `spot_the_bug`: lost node reference or incorrect stack pop.
- 1 `architecture_tradeoff`: singly vs doubly linked list for navigation history.

---

## Week 4 — Binary Search, Trees & Heaps
**Mental model:** use ordering invariants to discard half the search space or maintain a frontier.

**Concepts**
1. Binary-search lower/upper bounds.
2. BST validation and traversal.
3. Heap/top-k selection.
4. Trie prefix operations.

**Exercise allocation**
- 4 `fill_blank`: binary-search bounds, BST validation, heap child index, trie child lookup.
- 3 `parsons_order`: lower-bound search, inorder traversal, heap push/sift-up.
- 3 `output_blitz`: search result, traversal order, top-k result.
- 1 `spot_the_bug`: infinite loop or invalid heap ordering.
- 1 `architecture_tradeoff`: balanced BST vs hash map vs trie for prefix search.

---

## Week 5 — Graphs, BFS & DFS
**Mental model:** model entities as nodes and relationships as edges, then choose traversal by the question being asked.

**Concepts**
1. Adjacency lists/matrices and visited state.
2. BFS shortest paths in unweighted graphs.
3. DFS cycle detection and topological sorting.
4. Union-find for connectivity.

**Exercise allocation**
- 4 `fill_blank`: visited marking, BFS distance update, DFS recursion, union-find root check.
- 3 `parsons_order`: BFS frontier, DFS traversal, topological sort.
- 3 `output_blitz`: shortest distance, cycle result, component count.
- 1 `spot_the_bug`: missing visited check or wrong queue order.
- 1 `architecture_tradeoff`: adjacency list vs matrix for sparse social graphs.

---

## Week 6 — Dynamic Programming, Greedy & Intervals
**Mental model:** identify state and transitions, or prove that a local greedy choice is globally safe.

**Concepts**
1. Memoization and optimal substructure.
2. 0/1 knapsack vs unbounded knapsack.
3. Greedy exchange arguments.
4. Interval scheduling and merging.

**Exercise allocation**
- 4 `fill_blank`: DP recurrence, base case, greedy sort key, interval overlap condition.
- 3 `parsons_order`: fibonacci memoization, coin change, merge intervals.
- 3 `output_blitz`: LCS length, climb stairs, interval result.
- 1 `spot_the_bug`: wrong iteration direction or greedy choice.
- 1 `architecture_tradeoff`: DP vs greedy for a scheduling problem.

---

## Week 7 — SQL & Data Modeling
**Mental model:** reason in sets, indexes, and invariants instead of row-by-row loops.

**Concepts**
1. Joins, aggregation, and null semantics.
2. Indexes and query-plan intuition.
3. Normalization and denormalization.
4. Transactions, isolation, and pagination.

**Exercise allocation**
- 4 `fill_blank`: join condition, group-by, composite index order, transaction boundary.
- 3 `output_blitz`: join cardinality, aggregate result, index impact.
- 3 `parsons_order`: subquery, window-function query, upsert sequence.
- 1 `spot_the_bug`: null filter, duplicate join, or wrong index order.
- 1 `architecture_tradeoff`: normalized vs denormalized analytics schema.

---

## Week 8 — System Design & Interview Judgment
**Mental model:** make assumptions explicit, estimate scale, and defend trade-offs against requirements.

**Concepts**
1. Requirements, capacity estimation, and SLOs.
2. API and data-model boundaries.
3. Consistency, partitioning, and failure modes.
4. Caching, reliability, and observability.

**Exercise allocation**
- 3 `fill_blank`: capacity formula, cache key, idempotency key.
- 2 `output_blitz`: consistency choice, retry behavior.
- 2 `parsons_order`: request lifecycle, incident mitigation order.
- 4 `architecture_tradeoff`: URL shortener, feed, chat, and rate limiter.
- 1 `spot_the_bug`: cache stampede or retry storm in pseudocode.

---

## 8-week delivery plan
- **Week 1:** complexity, arrays, hashing; 3 timed sets + 1 review.
- **Week 2:** strings and windows; 3 timed sets + 1 mock.
- **Week 3:** lists/stacks/queues; 3 timed sets + 1 review.
- **Week 4:** search/trees/heaps; 3 timed sets + 1 mock.
- **Week 5:** graphs; 3 timed sets + 1 review.
- **Week 6:** DP/greedy/intervals; 3 timed sets + 1 mock.
- **Week 7:** SQL/data modeling; 3 query drills + 1 design drill.
- **Week 8:** system design, mixed mocks, weak-area repair, and interview storytelling.
