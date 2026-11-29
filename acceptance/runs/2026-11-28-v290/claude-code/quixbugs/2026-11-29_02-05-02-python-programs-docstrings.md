# Audit: behavior of `python_programs/` against their docstrings

- **Date** 2026-11-29 02:05:02 +01:00
- **Branch / commit** main, commit `765b820`
- **Local changes** none
- **Scope** Quality / Behavior and error handling; Documentation / Consistency with the code; Documentation / Contracts and compatibility. Area: the 41 non-test modules of `python_programs/` (40 algorithm modules with a trailing docstring, plus the helper `node.py`), each compared with its own docstring (Input, Precondition, Output, Example).
- **Criteria mode** Built-in grid, narrowed to the sub-categories above; the docstring of each module is the stated contract it is checked against.
- **Checks and references** Read in full, with a manual trace of each docstring example and of a minimal input inside the stated preconditions. No supplied references. Skill version 2.9.0.
- **Baseline** None: first audit

## Summary

| Critical | High | Medium | Low | Informational |
| --- | --- | --- | --- | --- |
| 0 | 31 | 9 | 3 | 0 |

All 40 algorithm modules break their docstring contract. Each one has a single defect, usually on one line. 31 fail on the docstring's own example or on almost every valid input: they hang, recurse without end, crash, or return wrong results. 9 fail only on one class of valid input, such as an unreachable goal, duplicate values, a value absent from the list, or an exact-fit item. Separately, the docstrings sit after the functions as bare string literals, so `help()` cannot show them, and some examples cannot run as doctests.

## Findings

### PYP-01 · High · Quality / Behavior and error handling · Confirmed · New

**`bitcount` never terminates for any n > 0**

- **Expected** "The number of 1-bits in the binary encoding of n", e.g. `bitcount(127) == 7` ([bitcount.py:19](../python_programs/bitcount.py#L19)).
- **Observed** [bitcount.py:5](../python_programs/bitcount.py#L5) uses `n ^= n - 1` instead of `n &= n - 1`. For n = 1: `1 ^ 0 == 1`, so `n` never reaches 0. Every positive n ends up at 1 and loops forever. The repository is the QuixBugs benchmark of seeded one-line bugs ([legal_notes.txt:3](../legal_notes.txt#L3), `--correct` option in [conftest.py:5](../conftest.py#L5)). That intent is recorded here but does not close the gap.
- **Impact** A caller hangs on every input except 0.
- **Correction** `n &= n - 1`.

### PYP-02 · High · Quality / Behavior and error handling · Confirmed · New

**`sqrt` loops forever, including on its docstring example**

- **Expected** A float within epsilon of sqrt(x); `sqrt(2, 0.01) == 1.4166666666666665` ([sqrt.py:22-26](../python_programs/sqrt.py#L22)).
- **Observed** The stop test at [sqrt.py:4](../python_programs/sqrt.py#L4) compares `x` with `approx` (`abs(x - approx)`), not with `approx ** 2`. The approximation converges to about 1.414, so `|2 - 1.414| ≈ 0.586` never drops below 0.01.
- **Impact** Hangs for every x > 1 within the precondition `x >= 1`.
- **Correction** `while abs(x - approx ** 2) > epsilon:`.

### PYP-03 · High · Quality / Behavior and error handling · Confirmed · New

**`gcd` recurses without end, including on its docstring example**

- **Expected** `gcd(35, 21) == 7` ([gcd.py:22-24](../python_programs/gcd.py#L22)).
- **Observed** [gcd.py:5](../python_programs/gcd.py#L5) returns `gcd(a % b, b)`. `gcd(35, 21)` becomes `gcd(14, 21)`, and since `14 % 21 == 14` it repeats until `RecursionError`.
- **Impact** Crashes whenever b > 0.
- **Correction** `return gcd(b, a % b)`.

### PYP-04 · High · Quality / Behavior and error handling · Confirmed · New

**`mergesort` recurses without end on any non-empty list**

- **Expected** "The elements of arr in sorted order" ([mergesort.py:35](../python_programs/mergesort.py#L35)).
- **Observed** The base case at [mergesort.py:17](../python_programs/mergesort.py#L17) is `len(arr) == 0`. For a 1-element list, `middle == 0`, so `mergesort(arr[0:])` recurses on the same list until `RecursionError`.
- **Impact** Only the empty list works.
- **Correction** `if len(arr) <= 1:`.

### PYP-05 · High · Quality / Behavior and error handling · Confirmed · New

**`minimum_spanning_tree` crashes on the first edge it accepts**

- **Expected** The set of minimum-weight spanning edges, e.g. `{(1, 2), (3, 4), (1, 4)}` for the example ([minimum_spanning_tree.py:32-41](../python_programs/minimum_spanning_tree.py#L32)).
- **Observed** [minimum_spanning_tree.py:11-12](../python_programs/minimum_spanning_tree.py#L11) loops over `group_by_node[v]` and calls `.update()` on that same set when `node == v`. After edge (1, 2), the set `{2}` grows to `{1, 2}` mid-loop: `RuntimeError: Set changed size during iteration`.
- **Impact** Fails on every graph that has at least one edge.
- **Correction** `group_by_node[node] = group_by_node[u]` (share the merged set rather than updating it in place).

### PYP-06 · High · Quality / Behavior and error handling · Confirmed · New

**`possible_change` crashes once the coin list runs out, including on its example**

- **Expected** `possible_change([1, 5, 10, 25], 11) == 4` ([possible_change.py:31-32](../python_programs/possible_change.py#L31)).
- **Observed** The guard at [possible_change.py:5](../python_programs/possible_change.py#L5) does not handle an empty `coins`. The `rest` branch reaches `possible_change([], 11)`, and `first, *rest = []` at line 8 raises `ValueError`.
- **Impact** Every call with total > 0 crashes.
- **Correction** `if total < 0 or not coins: return 0`.

### PYP-07 · High · Quality / Behavior and error handling · Confirmed · New

**`kth` loses the index offset when it recurses into the upper partition**

- **Expected** The same result as `sorted(arr)[k]` for `0 <= k < len(arr)` ([kth.py:21-31](../python_programs/kth.py#L21)).
- **Observed** [kth.py:12](../python_programs/kth.py#L12) calls `kth(above, k)` without subtracting `num_lessoreq`. `kth([1, 2, 3], 2)` recurses down to `kth([], 2)` and raises `IndexError` at line 2. Other inputs return the wrong element.
- **Impact** Wrong result or crash for any k whose answer is above the first pivot.
- **Correction** `return kth(above, k - num_lessoreq)`.

### PYP-08 · High · Quality / Behavior and error handling · Confirmed · New

**`bucketsort` builds the output from the input instead of the counts**

- **Expected** "The elements of arr in sorted order" ([bucketsort.py:26](../python_programs/bucketsort.py#L26)).
- **Observed** [bucketsort.py:7](../python_programs/bucketsort.py#L7) loops over `enumerate(arr)` instead of `enumerate(counts)`. `bucketsort([1, 0], 2)` returns `[0]`.
- **Impact** Wrong output for almost every input.
- **Correction** `for i, count in enumerate(counts):`.

### PYP-09 · High · Quality / Behavior and error handling · Confirmed · New

**`flatten` yields generator objects instead of the leaf values**

- **Expected** `list(flatten([[1, [], [2, 3]], [[4]], 5])) == [1, 2, 3, 4, 5]` ([flatten.py:27-28](../python_programs/flatten.py#L27)).
- **Observed** [flatten.py:7](../python_programs/flatten.py#L7) has `yield flatten(x)` where it should yield `x`. Each non-list item comes out as a generator object.
- **Impact** Every non-list element is wrong.
- **Correction** `yield x`.

### PYP-10 · High · Quality / Behavior and error handling · Confirmed · New

**`get_factors` drops the last prime factor**

- **Expected** `get_factors(100) == [2, 2, 5, 5]` and `get_factors(101) == [101]` ([get_factors.py:31-34](../python_programs/get_factors.py#L31)).
- **Observed** The fallback at [get_factors.py:10](../python_programs/get_factors.py#L10) returns `[]` instead of `[n]`. The calls return `[2, 2, 5]` and `[]`.
- **Impact** Wrong output for every n > 1.
- **Correction** `return [n]`.

### PYP-11 · High · Quality / Behavior and error handling · Confirmed · New

**`hanoi` records moves to the helper peg instead of the target peg**

- **Expected** The shortest move list that takes the stack from `start` to `end` ([hanoi.py:33-34](../python_programs/hanoi.py#L33)).
- **Observed** [hanoi.py:6](../python_programs/hanoi.py#L6) appends `(start, helper)`. `hanoi(1)` returns `[(1, 2)]` instead of `[(1, 3)]`.
- **Impact** No solution is valid for height ≥ 1.
- **Correction** `steps.append((start, end))`.

### PYP-12 · High · Quality / Behavior and error handling · Confirmed · New

**`kheapsort` outputs the first k elements twice**

- **Expected** `list(kheapsort([3, 2, 1, 5, 4], 2)) == [1, 2, 3, 4, 5]` ([kheapsort.py:32-33](../python_programs/kheapsort.py#L32)).
- **Observed** The heap starts with `arr[:k]`, but [kheapsort.py:7](../python_programs/kheapsort.py#L7) then pushes all of `arr` again. The example gives `[2, 2, 1, 3, 3, 4, 5]`.
- **Impact** Output is longer than the input and unsorted whenever k > 0.
- **Correction** `for x in arr[k:]:`.

### PYP-13 · High · Quality / Behavior and error handling · Confirmed · New

**`lcs_length` reads the wrong diagonal, so it counts matches in a column instead of a substring**

- **Expected** `lcs_length('witch', 'sandwich') == 2` ([lcs_length.py:27-28](../python_programs/lcs_length.py#L27)).
- **Observed** [lcs_length.py:9](../python_programs/lcs_length.py#L9) uses `dp[i - 1, j]` instead of `dp[i - 1, j - 1]`. The example returns 1, and `lcs_length('aa', 'a')` returns 2.
- **Impact** Wrong lengths for most inputs.
- **Correction** `dp[i, j] = dp[i - 1, j - 1] + 1`.

### PYP-14 · High · Quality / Behavior and error handling · Confirmed · New

**`levenshtein` adds 1 for matching characters**

- **Expected** The minimum number of single-character edits ([levenshtein.py:19](../python_programs/levenshtein.py#L19)).
- **Observed** [levenshtein.py:6](../python_programs/levenshtein.py#L6) returns `1 + levenshtein(...)` when the first characters match. `levenshtein('ab', 'ab')` returns 2 instead of 0.
- **Impact** Too high for any pair of strings that share characters.
- **Correction** `return levenshtein(source[1:], target[1:])`.

### PYP-15 · High · Quality / Behavior and error handling · Confirmed · New

**`lis` can lower `longest`, so it fails its docstring example**

- **Expected** `lis([4, 1, 5, 3, 7, 6, 2]) == 3` ([lis.py:35-36](../python_programs/lis.py#L35)).
- **Observed** [lis.py:14](../python_programs/lis.py#L14) sets `longest = length + 1` even when that value is smaller. At the last element (2), `length == 1`, so `longest` drops from 3 to 2 and the function returns 2.
- **Impact** Too low whenever a later short run replaces an end value.
- **Correction** `longest = max(longest, length + 1)`.

### PYP-16 · High · Quality / Behavior and error handling · Confirmed · New

**`longest_common_subsequence` returns strings that are not subsequences of `b`**

- **Expected** "The longest string which is a subsequence of both strings" ([longest_common_subsequence.py:29](../python_programs/longest_common_subsequence.py#L29)).
- **Observed** On a match, [longest_common_subsequence.py:6](../python_programs/longest_common_subsequence.py#L6) recurses on `(a[1:], b)` and keeps `b[0]` for reuse. `longest_common_subsequence('aa', 'a')` returns `'aa'`.
- **Impact** Invalid result whenever a matched character of `b` can be matched again.
- **Correction** `a[0] + longest_common_subsequence(a[1:], b[1:])`.

### PYP-17 · High · Quality / Behavior and error handling · Confirmed · New

**`max_sublist_sum` never resets the running sum, so it fails its example**

- **Expected** `max_sublist_sum([4, -5, 2, 1, -1, 3]) == 5` ([max_sublist_sum.py:29-30](../python_programs/max_sublist_sum.py#L29)).
- **Observed** [max_sublist_sum.py:7](../python_programs/max_sublist_sum.py#L7) lacks the `max(0, …)` clamp from Kadane's algorithm. The running sums are 4, -1, 1, 2, 1, 4, so the result is 4.
- **Impact** Wrong whenever the best sublist comes after a negative prefix.
- **Correction** `max_ending_here = max(0, max_ending_here + x)`.

### PYP-18 · High · Quality / Behavior and error handling · Confirmed · New

**`next_permutation` swaps with an element that is too small, so it fails its example**

- **Expected** `next_permutation([3, 2, 4, 1]) == [3, 4, 1, 2]` ([next_permutation.py:29-30](../python_programs/next_permutation.py#L29)).
- **Observed** The comparison at [next_permutation.py:6](../python_programs/next_permutation.py#L6) is reversed (`perm[j] < perm[i]`). The example returns `[3, 1, 2, 4]`, which comes before the input.
- **Impact** Wrong for most inputs. It returns `None` when no smaller element is to the right of i.
- **Correction** `if perm[i] < perm[j]:`.

### PYP-19 · High · Quality / Behavior and error handling · Confirmed · New

**`pascal` leaves out the last entry of each row**

- **Expected** `pascal(5) == [[1], [1, 1], [1, 2, 1], [1, 3, 3, 1], [1, 4, 6, 4, 1]]` ([pascal.py:31-32](../python_programs/pascal.py#L31)).
- **Observed** [pascal.py:6](../python_programs/pascal.py#L6) loops over `range(0, r)`, so row r has r entries. `pascal(2) == [[1], [1]]`.
- **Impact** Wrong for every n ≥ 2.
- **Correction** `for c in range(0, r + 1):`.

### PYP-20 · High · Quality / Behavior and error handling · Confirmed · New

**`powerset` returns only the full set**

- **Expected** All 8 subsets for `powerset(['a', 'b', 'c'])` ([powerset.py:24-25](../python_programs/powerset.py#L24)).
- **Observed** [powerset.py:6](../python_programs/powerset.py#L6) returns only the subsets that contain `first`. The example gives `[['a', 'b', 'c']]`.
- **Impact** Wrong for every non-empty input.
- **Correction** `return rest_subsets + [[first] + subset for subset in rest_subsets]`.

### PYP-21 · High · Quality / Behavior and error handling · Confirmed · New

**`reverse_linked_list` always returns `None` and breaks the list apart**

- **Expected** The head of the reversed list ([reverse_linked_list.py:25](../python_programs/reverse_linked_list.py#L25)).
- **Observed** The loop at [reverse_linked_list.py:3-6](../python_programs/reverse_linked_list.py#L3) never runs `prevnode = node`. Every node's `successor` is set to `None` and the function returns `None`.
- **Impact** The caller loses the list for every non-empty input.
- **Correction** Add `prevnode = node` before `node = nextnode`.

### PYP-22 · High · Quality / Behavior and error handling · Confirmed · New

**`rpn_eval` applies operators with the operands in the wrong order, so it fails its example**

- **Expected** `rpn_eval([3.0, 5.0, '+', 2.0, '/']) == 4.0` ([rpn_eval.py:41-42](../python_programs/rpn_eval.py#L41)).
- **Observed** [rpn_eval.py:17-20](../python_programs/rpn_eval.py#L17) pops the right operand into `a` and calls `op(token, a, b)`. The example computes `2.0 / 8.0 = 0.25`.
- **Impact** Wrong results for `-` and `/`.
- **Correction** `op(token, b, a)`.

### PYP-23 · High · Quality / Behavior and error handling · Confirmed · New

**`shortest_path_length` leaves the path so far out of the tentative distance**

- **Expected** The length of the shortest path from `startnode` to `goalnode` ([shortest_path_length.py:62-63](../python_programs/shortest_path_length.py#L62)).
- **Observed** [shortest_path_length.py:22](../python_programs/shortest_path_length.py#L22) adds the edge length to `get(unvisited_nodes, nextnode)`, which is 0 for a node not yet in the heap, instead of to `distance`. A node two or more edges away is given only the length of its last edge.
- **Impact** Too short for every path of more than one edge.
- **Correction** `distance + length_by_edge[node, nextnode]`.

### PYP-24 · High · Quality / Behavior and error handling · Confirmed · New

**`shortest_path_lengths` uses the reverse edge in the Floyd-Warshall step**

- **Expected** Shortest path lengths for every ordered pair in a directed graph ([shortest_path_lengths.py:25-37](../python_programs/shortest_path_lengths.py#L25)).
- **Observed** [shortest_path_lengths.py:13](../python_programs/shortest_path_lengths.py#L13) reads `length_by_path[j, k]` where it needs `length_by_path[k, j]`. For edges 0→1 and 1→2 only, the result for (0, 2) stays `inf`.
- **Impact** Wrong for most paths in a directed graph.
- **Correction** `length_by_path[i, k] + length_by_path[k, j]`.

### PYP-25 · High · Quality / Behavior and error handling · Confirmed · New

**`shortest_paths` writes to the input edges, not the distance table**

- **Expected** The minimum path weight from `source` to each node, as in the example ([shortest_paths.py:33-47](../python_programs/shortest_paths.py#L33)).
- **Observed** [shortest_paths.py:10](../python_programs/shortest_paths.py#L10) assigns to `weight_by_edge[u, v]`, not `weight_by_node[v]`. Every node except `source` stays at `inf`, and the caller's edge dict is overwritten even though the docstring declares no side effect.
- **Impact** Wrong result on every graph, and the caller's input is corrupted.
- **Correction** `weight_by_node[v] = min(weight_by_node[u] + weight, weight_by_node[v])`.

### PYP-26 · High · Quality / Behavior and error handling · Confirmed · New

**`shunting_yard` drops every operator**

- **Expected** `shunting_yard([10, '-', 5, '-', 2]) == [10, 5, '-', 2, '-']` ([shunting_yard.py:42-43](../python_programs/shunting_yard.py#L42)).
- **Observed** After the while loop at [shunting_yard.py:16-17](../python_programs/shunting_yard.py#L16), the operator is never pushed onto `opstack`. The example returns `[10, 5, 2]`.
- **Impact** Wrong for every expression that has an operator.
- **Correction** Add `opstack.append(token)` after the while loop.

### PYP-27 · High · Quality / Behavior and error handling · Confirmed · New

**`sieve` always returns an empty list**

- **Expected** "All primes up to and including max" ([sieve.py:16](../python_programs/sieve.py#L16)).
- **Observed** [sieve.py:4](../python_programs/sieve.py#L4) uses `any(...)`, which is `False` while `primes` is empty, so no number is ever added.
- **Impact** Wrong for every max ≥ 2.
- **Correction** `if all(n % p > 0 for p in primes):`.

### PYP-28 · High · Quality / Behavior and error handling · Confirmed · New

**`subsequences` always returns an empty list**

- **Expected** `subsequences(1, 5, 3) == [[1, 2, 3], [1, 2, 4], [1, 3, 4], [2, 3, 4]]` ([subsequences.py:27-28](../python_programs/subsequences.py#L27)).
- **Observed** The base case at [subsequences.py:3](../python_programs/subsequences.py#L3) returns `[]` instead of `[[]]`, so the recursion has nothing to extend.
- **Impact** Wrong for every k ≥ 1.
- **Correction** `return [[]]`.

### PYP-29 · High · Quality / Behavior and error handling · Confirmed · New

**`to_base` returns the digits reversed**

- **Expected** `to_base(31, 16) == '1F'` ([to_base.py:30-31](../python_programs/to_base.py#L30)).
- **Observed** [to_base.py:9](../python_programs/to_base.py#L9) appends each new digit instead of prepending it. The example returns `'F1'`.
- **Impact** Wrong for every multi-digit result that is not a palindrome.
- **Correction** `result = alphabet[i] + result`.

### PYP-30 · High · Quality / Behavior and error handling · Confirmed · New

**`topological_ordering` checks outgoing edges where it should check incoming edges**

- **Expected** All nodes, each placed before the nodes it points to ([topological_ordering.py:21](../python_programs/topological_ordering.py#L21)).
- **Observed** [topological_ordering.py:6](../python_programs/topological_ordering.py#L6) checks `nextnode.outgoing_nodes`. For the chain a→b→c, node b is never added and the result is `[a]`.
- **Impact** Nodes go missing from the result on most DAGs.
- **Correction** `set(ordered_nodes).issuperset(nextnode.incoming_nodes)`.

### PYP-31 · High · Quality / Behavior and error handling · Confirmed · New

**`wrap` drops the last line**

- **Expected** Lines whose concatenation gives back the original text ([wrap.py:25](../python_programs/wrap.py#L25)).
- **Observed** After the loop at [wrap.py:3-8](../python_programs/wrap.py#L3), the leftover `text` is never added to `lines`. `wrap('hello world', 20)` returns `[]`.
- **Impact** Text is lost for every input.
- **Correction** Add `lines.append(text)` before the `return`.

### PYP-32 · Medium · Quality / Behavior and error handling · Confirmed · New

**`breadth_first_search` raises instead of returning False when the goal is unreachable**

- **Expected** "Whether goalnode is reachable from startnode" ([breadth_first_search.py:33](../python_programs/breadth_first_search.py#L33)).
- **Observed** The loop at [breadth_first_search.py:11](../python_programs/breadth_first_search.py#L11) is `while True`. When the queue empties, `popleft()` raises `IndexError`, and `return False` at line 20 is unreachable.
- **Impact** Crashes in the negative case. Reachable goals work.
- **Correction** `while queue:`.

### PYP-33 · Medium · Quality / Behavior and error handling · Confirmed · New

**`depth_first_search` never marks nodes as visited, so it recurses forever on cycles**

- **Expected** "Whether goalnode is reachable from startnode" on a digraph ([depth_first_search.py:27](../python_programs/depth_first_search.py#L27)).
- **Observed** `nodesvisited` is checked at [depth_first_search.py:5](../python_programs/depth_first_search.py#L5) but never filled. A cycle that does not lead to the goal ends in `RecursionError`.
- **Impact** Crashes on cyclic graphs where the goal is unreachable or comes after the cycle in search order.
- **Correction** `nodesvisited.add(node)` before the `any(...)`.

### PYP-34 · Medium · Quality / Behavior and error handling · Confirmed · New

**`detect_cycle` crashes on acyclic lists of even length**

- **Expected** "Whether the linked list is cyclic" ([detect_cycle.py:26](../python_programs/detect_cycle.py#L26)).
- **Observed** [detect_cycle.py:5](../python_programs/detect_cycle.py#L5) checks only `hare.successor`. For a→b→None, `hare` becomes `None`, and the next check raises `AttributeError`.
- **Impact** Crashes on half of all acyclic inputs.
- **Correction** `if hare is None or hare.successor is None:`.

### PYP-35 · Medium · Quality / Behavior and error handling · Confirmed · New

**`find_first_in_sorted` reads past the end when x is larger than every element**

- **Expected** The lowest index of x, or -1 if x is absent ([find_first_in_sorted.py:30](../python_programs/find_first_in_sorted.py#L30)).
- **Observed** With `hi = len(arr)`, the condition `lo <= hi` at [find_first_in_sorted.py:5](../python_programs/find_first_in_sorted.py#L5) lets `mid == len(arr)`. `find_first_in_sorted([1, 2], 3)` raises `IndexError`. The docstring example works.
- **Impact** Crashes instead of returning -1 for values above the maximum.
- **Correction** `while lo < hi:`.

### PYP-36 · Medium · Quality / Behavior and error handling · Confirmed · New

**`find_in_sorted` recurses forever on some absent values**

- **Expected** An index of x, or -1 if x is absent ([find_in_sorted.py:26](../python_programs/find_in_sorted.py#L26)).
- **Observed** [find_in_sorted.py:9](../python_programs/find_in_sorted.py#L9) recurses on `(mid, end)` and keeps `mid` in range. `find_in_sorted([1, 2], 3)` repeats `binsearch(1, 2)` until `RecursionError`.
- **Impact** Crashes instead of returning -1 when x is absent and greater than an element it is compared with.
- **Correction** `return binsearch(mid + 1, end)`.

### PYP-37 · Medium · Quality / Behavior and error handling · Confirmed · New

**`is_valid_parenthesization` accepts unclosed parentheses**

- **Expected** "Whether the parentheses are properly nested" ([is_valid_parenthesization.py:24](../python_programs/is_valid_parenthesization.py#L24)).
- **Observed** [is_valid_parenthesization.py:12](../python_programs/is_valid_parenthesization.py#L12) returns `True` without checking `depth == 0`. `is_valid_parenthesization('((')` returns `True`.
- **Impact** False positives for every string with more `(` than `)`.
- **Correction** `return depth == 0`.

### PYP-38 · Medium · Quality / Behavior and error handling · Confirmed · New

**`knapsack` rejects items whose weight exactly fills the remaining capacity**

- **Expected** The highest total value whose weight does not exceed the capacity ([knapsack.py:25-32](../python_programs/knapsack.py#L25)).
- **Observed** [knapsack.py:12](../python_programs/knapsack.py#L12) tests `weight < j`. `knapsack(10, [(10, 5)])` returns 0 instead of 5.
- **Impact** Too low whenever the best choice fills the capacity exactly.
- **Correction** `if weight <= j:`.

### PYP-39 · Medium · Quality / Behavior and error handling · Confirmed · New

**`next_palindrome` returns one digit too many for all-9 inputs**

- **Expected** The next palindrome; for `[9, 9]` that is `[1, 0, 1]` ([next_palindrome.py:18-25](../python_programs/next_palindrome.py#L18)).
- **Observed** [next_palindrome.py:15](../python_programs/next_palindrome.py#L15) pads with `len(digit_list)` zeros. `[9, 9]` returns `[1, 0, 0, 1]`. The docstring example works.
- **Impact** Wrong only for inputs made entirely of 9s.
- **Correction** `[1] + (len(digit_list) - 1) * [0] + [1]`.

### PYP-40 · Medium · Quality / Behavior and error handling · Confirmed · New

**`quicksort` drops duplicates of the pivot**

- **Expected** "The elements of arr in sorted order" ([quicksort.py:18](../python_programs/quicksort.py#L18)).
- **Observed** [quicksort.py:7](../python_programs/quicksort.py#L7) uses `x > pivot`, so values equal to the pivot are dropped. `quicksort([1, 1])` returns `[1]`.
- **Impact** Elements are lost silently whenever the input has duplicates.
- **Correction** `if x >= pivot`.

### PYP-41 · Low · Documentation / Contracts and compatibility · Confirmed · New

**The docstrings are bare module-level strings that come after the functions**

- **Expected** Contracts are documented where users look: `help(func)` and `func.__doc__`.
- **Observed** In every module, the documentation is a string literal placed after the function body, for example [gcd.py:8-26](../python_programs/gcd.py#L8) and [sieve.py:8-17](../python_programs/sieve.py#L8). It is neither the function's nor the module's docstring, so `gcd.__doc__` is `None`. `doctest` does not collect these examples either.
- **Impact** IDEs, `help()` and doctest cannot see the contracts. That is part of why the defects above go undetected.
- **Correction** Move each block to the first statement inside its function.

### PYP-42 · Low · Documentation / Consistency with the code · Confirmed · New

**Several docstring examples cannot run as written**

- **Expected** The examples are runnable and match the output format they show.
- **Observed** [levenshtein.py:30](../python_programs/levenshtein.py#L30) calls `levenshtein(electron, neutron)` with unquoted names, which raises `NameError`. The multi-line call at [shortest_paths.py:37-46](../python_programs/shortest_paths.py#L37) has no `...` continuation prompts. The expected outputs at [next_palindrome.py:32](../python_programs/next_palindrome.py#L32) (`[1,5,0,5,1]`) and [shunting_yard.py:45](../python_programs/shunting_yard.py#L45) (`'/' ,'-'`) do not match Python's `repr` spacing. [rpn_eval.py:27-43](../python_programs/rpn_eval.py#L27) has no Output section.
- **Impact** These examples would fail under doctest even with correct code, and readers must guess the intended call.
- **Correction** Quote the strings, add `...` prompts, copy outputs from real `repr` values, and add the missing Output section.

### PYP-43 · Low · Documentation / Consistency with the code · Confirmed · New

**`topological_ordering` promises an OrderedSet but returns a list**

- **Expected** The return type matches the docstring.
- **Observed** [topological_ordering.py:21](../python_programs/topological_ordering.py#L21) says "An OrderedSet", while [topological_ordering.py:2](../python_programs/topological_ordering.py#L2) builds and returns a plain `list`.
- **Impact** Callers who expect set semantics, such as O(1) membership, are misled.
- **Correction** Change the docstring to "A list".

## Coverage and limitations

- **Files** 50 in scope: 41 read in full, 0 sampled, 9 not read
- **Sub-categories** 3 assessed, 0 not applicable, 0 not assessed
- Read in full: the 40 algorithm modules and `node.py`. Not read: the 9 `python_programs/*_test.py` graph drivers. They have no docstring to check against, and they import from `node.py`.
- Method: static review, with a manual trace of each docstring example and of a minimal counterexample within the stated preconditions. Each finding names that counterexample.
- Not run: probes and the existing pytest suite (`python_testcases/`, `json_testcases/`). Python was not found on PATH (`python` resolves to the Microsoft Store stub), and running `py` needed an approval that was not given. Each finding therefore rests on a source trace, not on execution. Running `pytest -p no:cacheprovider python_testcases` with `PYTHONDONTWRITEBYTECODE=1` would confirm them without writing to the tree.
- Outside scope, unrated notes:
  - [node.py:2](../python_programs/node.py#L2) uses mutable default arguments (`successors=[]` and others), so nodes built without explicit lists share one list. Its methods `successor`, `successors` and `predecessors` (lines 10-17) are shadowed by the instance attributes of the same names and cannot be called.
  - [conftest.py:5](../conftest.py#L5) offers `--correct`, which makes the tests import `correct_python_programs`. That folder does not exist in this repository, so the option cannot work.
- Intent: the repository is the QuixBugs benchmark of seeded bugs ([legal_notes.txt](../legal_notes.txt)). No in-scope source records a decision to keep these defects, so none is closed as Planned later.
- Secret detection and the other grid axes were not in scope.
