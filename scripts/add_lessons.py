import json
from pathlib import Path

lessons = {
  'system-design-fundamentals': {
    'title': 'System Design Trade-Offs',
    'objective': 'Learn to reason about scale, consistency, caching, and failure before choosing an architecture.',
    'concepts': [
      {'title': 'Start with constraints', 'body': 'Good designs begin with traffic, latency, availability, and team constraints — not technology names.', 'example': '10k requests/sec with 50ms p99 latency'},
      {'title': 'Trade consistency for availability', 'body': 'Strong consistency simplifies correctness but increases coordination. Eventual consistency can improve latency and resilience when stale data is acceptable.', 'example': 'Social feed counts may lag; bank balances usually may not.'},
      {'title': 'Cache near reads', 'body': 'Caches reduce database load and latency. Define invalidation, TTL, and stale-data behavior before adding one.', 'example': 'Cache product pages for 5 minutes.'}
    ]
  },
  'sql-query-traps': {
    'title': 'SQL Query Traps',
    'objective': 'Avoid silent SQL mistakes involving NULLs, duplicates, and transaction boundaries.',
    'concepts': [
      {'title': 'NULL is not a value', 'body': 'NULL means unknown. Comparisons with NULL evaluate to unknown, and COUNT(column) ignores NULL rows.', 'example': "WHERE deleted_at IS NULL"},
      {'title': 'Duplicates hide in joins', 'body': 'One-to-many joins multiply rows. Decide whether you want per-child detail or one row per parent before writing the query.', 'example': 'Use SELECT DISTINCT only when the projected columns identify the desired grain.'},
      {'title': 'Transactions protect invariants', 'body': 'Group related writes in one transaction so readers never observe half-completed state.', 'example': 'BEGIN; UPDATE accounts ...; COMMIT;'}
    ]
  },
  'rust-ownership-blitz': {
    'title': 'Rust Ownership Essentials',
    'objective': 'Understand moves, borrowing, and lifetimes well enough to predict whether Rust code compiles.',
    'concepts': [
      {'title': 'Each value has an owner', 'body': 'A value has exactly one owner at a time. Assigning it moves ownership unless the type implements Copy.', 'example': 'let b = a; // a is moved'},
      {'title': 'Borrow without moving', 'body': 'References let you use a value without taking ownership. Multiple immutable borrows are allowed; one mutable borrow excludes others.', 'example': 'let r = &s;'},
      {'title': 'Lifetimes connect references', 'body': 'Rust checks that references never outlive the data they point to.', 'example': 'fn longest(s: &str) -> &str must relate inputs and output lifetimes.'}
    ]
  },
  'senior-system-design': {
    'title': 'Senior System Design',
    'objective': 'Defend architecture choices under scale, reliability, and operational pressure.',
    'concepts': [
      {'title': 'Design for failure', 'body': 'Assume network calls, disks, and dependencies fail. Add timeouts, retries with jitter, and graceful degradation.', 'example': 'Fall back to cached recommendations if the service times out.'},
      {'title': 'Partition deliberately', 'body': 'Sharding spreads load but complicates cross-shard queries and rebalancing. Choose a key that matches access patterns.', 'example': 'Shard by tenant_id for tenant-isolated workloads.'},
      {'title': 'Observe before optimizing', 'body': 'Instrument latency, saturation, and errors. Optimization without measurement usually targets the wrong bottleneck.', 'example': 'p99 latency, queue depth, error rate'}
    ]
  },
  'senior-debugging-review': {
    'title': 'Debugging & Code Review',
    'objective': 'Find root causes efficiently and review code for correctness, clarity, and operability.',
    'concepts': [
      {'title': 'Shrink the reproduction', 'body': 'Reduce the failure to the smallest deterministic input. A small reproduction makes hypotheses testable.', 'example': 'Remove unrelated routes and services.'},
      {'title': 'Change one variable', 'body': 'Use controlled experiments instead of broad rewrites. Record what changed and what the evidence shows.', 'example': 'Disable one cache layer at a time.'},
      {'title': 'Review interfaces first', 'body': 'Most review bugs live at boundaries: contracts, ownership, error paths, and state transitions.', 'example': 'Check retry idempotency and timeout handling.'}
    ]
  },
  'senior-leadership': {
    'title': 'Leadership & Communication',
    'objective': 'Make engineering decisions legible, reduce ambiguity, and grow team ownership.',
    'concepts': [
      {'title': 'Write decision records', 'body': 'Capture context, options, trade-offs, and the decision. Future readers need the why, not only the what.', 'example': 'ADR: choose Postgres over a new datastore for v1.'},
      {'title': 'Delegate outcomes', 'body': 'Give context and guardrails, then let people own the solution. Escalate blockers without taking over every task.', 'example': 'Agree on success metrics and review checkpoints.'},
      {'title': 'Communicate risk early', 'body': 'State uncertainty, impact, and mitigation before surprises become incidents.', 'example': 'Dependency slip risks launch by one week; mitigation is scope reduction.'}
    ]
  },
  'python-fundamentals': {
    'title': 'Python Fundamentals',
    'objective': 'Build fluency with Python values, collections, functions, and common runtime mistakes.',
    'concepts': [
      {'title': 'Objects and references', 'body': 'Variables reference objects. Rebinding a name and mutating an object are different operations.', 'example': 'items.append(x) mutates; items = items + [x] rebinds.'},
      {'title': 'Lists vs tuples', 'body': 'Lists are mutable ordered collections. Tuples are immutable ordered collections and can be dictionary keys when their contents are hashable.', 'example': '(1, 2) is immutable; [1, 2] can change.'},
      {'title': 'Scope and errors', 'body': 'Python resolves names locally, then enclosing scope, then module/global, then builtins. Explicit errors are easier to debug than silent surprises.', 'example': 'Use try/except with specific exception types.'}
    ]
  }
}

root = Path(r'D:\vegam\plugins')
for p in root.glob('*.json'):
    if p.name == 'index.json' or p.name.endswith('-index.json'):
        continue
    data = json.loads(p.read_text(encoding='utf-8'))
    cid = data.get('meta', {}).get('id')
    if cid in lessons:
        data = {'meta': data['meta'], 'lesson': lessons[cid], 'exercises': data['exercises']}
        p.write_text(json.dumps(data, indent=2, ensure_ascii=False) + '\n', encoding='utf-8')
        print('updated', p.name)
