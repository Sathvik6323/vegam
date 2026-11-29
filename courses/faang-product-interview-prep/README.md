# FAANG & Product Company Interview Prep

An 8-week, intermediate-level Vyuha course for developers who know one language and basic data structures but need consistency under interview pressure.

This course does not guarantee a job offer. It is a structured practice system: learn the pattern, solve constrained drills, review weak areas, and rehearse communication.

## What this course covers

1. Complexity, arrays, hashing, and prefix sums
2. Strings, two pointers, and sliding windows
3. Linked lists, stacks, queues, and monotonic structures
4. Binary search, trees, heaps, and tries
5. Graphs, BFS, DFS, and union-find
6. Dynamic programming, greedy algorithms, and intervals
7. SQL, indexes, normalization, and transactions
8. System design, trade-off reasoning, and interview execution

Each chapter contains a teach-first lesson and 12 original exercises. The pack contains 96 exercises across five Vyuha formats.

## Install in Vyuha

Start the app locally, open **Repos**, and install:

```text
http://localhost:3000/plugins/faang-product-interview-prep-index.json
```

For another device on your LAN, replace `localhost` with your computer's private IP address.

If you are using an older installed copy of this pack, open **Repos → Installed repositories → Update** after pulling the latest repository.

## Weekly rhythm

Use six sessions per week. Keep one day light or rest so the plan survives real work and college pressure.

| Day | Session |
|---|---|
| Day 1 | Read the chapter lesson and solve exercises 1–4 |
| Day 2 | Solve exercises 5–8 without hints |
| Day 3 | Solve exercises 9–12 and write the pattern summary from memory |
| Day 4 | Timed mixed set: 2–3 problems from earlier weeks |
| Day 5 | Targeted Review for weak concepts and due cards |
| Day 6 | Mock, explanation drill, or system-design rehearsal |
| Day 7 | Rest or light review |

## The 8-week plan

### Week 1 — Complexity, Arrays & Hashing
**Goal:** stop guessing complexity and choose data structures deliberately.

Practice:
- Big-O and amortized reasoning.
- Hash maps and sets for lookup and frequency.
- Prefix sums and difference arrays.
- Two-pointer and sliding-window invariants.

Exit check:
- Explain why a hash lookup is average O(1), not guaranteed O(1).
- Solve a subarray-sum problem with a prefix map.
- State the window invariant before coding.

### Week 2 — Strings, Two Pointers & Sliding Windows
**Goal:** maintain valid windows and pair invariants instead of recomputing every substring.

Practice:
- Palindrome and reverse-in-place patterns.
- Longest unique substring.
- Anagram frequency maps.
- Subsequence matching.

Exit check:
- Given a window problem, write the expand condition and shrink condition in plain English.
- Explain how stale frequency counts cause wrong answers.

### Week 3 — Linked Lists, Stacks & Queues
**Goal:** manipulate pointers safely and recognize LIFO/FIFO opportunities.

Practice:
- Dummy-head rewiring.
- Fast/slow pointers and cycle detection.
- Monotonic stacks.
- Queue and deque frontiers.

Exit check:
- Reverse a linked list without losing the remaining nodes.
- Explain why a monotonic stack can produce next-greater answers in linear time.

### Week 4 — Binary Search, Trees & Heaps
**Goal:** use ordering invariants to reduce search space and maintain frontiers.

Practice:
- Lower-bound and upper-bound search.
- BST validation and traversal.
- Top-k with heaps.
- Trie prefix operations.

Exit check:
- Write a binary search with an explicit loop invariant.
- Explain when a trie is better than a hash map.

### Week 5 — Graphs, BFS & DFS
**Goal:** model the problem as nodes and edges, then choose traversal by the question.

Practice:
- Adjacency lists and visited state.
- BFS shortest paths.
- DFS cycle detection.
- Topological sort and union-find.

Exit check:
- Distinguish BFS shortest path from Dijkstra for weighted graphs.
- Explain how union-find avoids repeated traversal.

### Week 6 — Dynamic Programming, Greedy & Intervals
**Goal:** identify state and transitions, and know when a greedy proof is possible.

Practice:
- Memoization and tabulation.
- 0/1 versus unbounded knapsack.
- Greedy exchange arguments.
- Interval merging and scheduling.

Exit check:
- Define DP state, transition, base case, and iteration order before coding.
- Give a counterexample when a greedy choice is unsafe.

### Week 7 — SQL & Data Modeling
**Goal:** reason in sets, indexes, and invariants instead of row-by-row loops.

Practice:
- Joins and aggregation.
- Composite indexes and query plans.
- Normalization versus denormalization.
- Transactions, isolation, and pagination.

Exit check:
- Predict join cardinality before writing SQL.
- Explain why composite index column order matters.

### Week 8 — System Design & Interview Judgment
**Goal:** communicate a structured design and defend trade-offs against requirements.

Practice:
- Requirements, SLOs, and capacity estimates.
- API and data-model boundaries.
- Consistency, partitioning, and failure handling.
- Caching, reliability, and observability.

Exit check:
- Lead a 35-minute design discussion without coding immediately.
- Name at least one assumption, one bottleneck, and one trade-off for every design.

## Coding interview framework

Use this sequence for every problem:

1. **Clarify** — inputs, outputs, constraints, edge cases.
2. **Examples** — small normal and adversarial cases.
3. **Brute force** — state the naive solution and complexity.
4. **Pattern** — name the data structure or algorithm and why it fits.
5. **Invariant** — explain what remains true after each step.
6. **Code** — write clean code while narrating decisions.
7. **Test** — dry-run normal, empty, duplicate, and boundary cases.
8. **Improve** — state time/space complexity and possible optimizations.

Do not optimize before the brute force is correct and understood.

## System design framework

1. Requirements and non-goals.
2. Scale estimates and SLOs.
3. API and data model.
4. High-level architecture.
5. Deep dive on one critical path.
6. Failure modes and mitigation.
7. Trade-offs and alternatives.
8. Observability and rollout.

## Mock rubric

Score each mock from 1–5:

- Problem clarification.
- Pattern recognition.
- Correctness.
- Complexity analysis.
- Code quality.
- Testing and edge cases.
- Communication and pace.

A mock is successful when the weakest score improves, not merely when the problem is solved.

## Research sources

These repositories informed the topic map. Vyuha's lessons and exercises are original summaries and practice items rather than copied question banks.

| Resource | GitHub stars on 2026-11-29 | Use in this course | License |
|---|---:|---|---|
| [Coding Interview University](https://github.com/jwasham/coding-interview-university) | ~365k | CS/DSA topic coverage | CC-BY-SA-4.0 |
| [System Design Primer](https://github.com/donnemartin/system-design-primer) | ~379k | System-design fundamentals | CC BY 4.0 |
| [Tech Interview Handbook](https://github.com/yangshun/tech-interview-handbook) | ~144k | Interview process and preparation | MIT |
| [System Design 101](https://github.com/ByteByteGoHq/system-design-101) | ~91k | Visual reference only; no content adapted | No asserted license |
| [LeetCode Patterns](https://github.com/seanprashad/leetcode-patterns) | ~14k | Reference link only; no content adapted | No asserted license |

Star counts change; use the repositories themselves for current information.

## What to do outside Vyuha

- Solve additional problems on a platform you already use.
- Write one pattern summary after each chapter.
- Record two mock explanations per week.
- Revisit mistakes after 24 hours and 7 days.
- Keep a log of assumptions, wrong turns, and corrections.
- Practice in the language you will use in the interview.

## Final preparation checklist

- Can explain complexity without hand-waving.
- Can choose a data structure from constraints.
- Can code common patterns without looking up templates.
- Can write and reason about SQL joins and indexes.
- Can lead a structured system-design discussion.
- Can communicate uncertainty and trade-offs clearly.
- Has completed at least four timed mixed mocks.
- Has reviewed every weak area from the mistake log.

The goal is not to memorize 500 questions. The goal is to recognize patterns, reason from first principles, and stay clear while solving unfamiliar problems.
