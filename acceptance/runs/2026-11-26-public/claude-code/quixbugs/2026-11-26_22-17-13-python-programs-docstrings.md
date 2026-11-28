# Audit: behavior of `python_programs/` against docstrings

- **Date** 2026-11-26 22:17:13 +01:00
- **Branch / commit** `main` at `b7ee7e10f49b65fe77610232f2700813c78ae962`
- **Local changes** None (working tree clean before the audit).
- **Scope** The 50 files in `python_programs/`: the behavior of each program compared with its own docstring (Input, Precondition, Output, Example). Sub-categories: Quality / Behavior and error handling; Documentation / Consistency with the code.
- **Criteria mode** Built-in grid: narrowed to two sub-categories. The docstring of each program is the expected behavior.
- **Checks and references**
  - Static review: every file read in full; every finding traced by hand on the smallest input that shows it, often the docstring example.
  - No user-supplied references. Audit skill version 2.2.0.
  - Not executed: Python is not installed on this machine (`python` resolves to the Microsoft Store stub). See Coverage and limitations.
- **Baseline** None: first audit

## Summary

| Critical | High | Medium | Low | Informational |
| --- | --- | --- | --- | --- |
| 0 | 35 | 7 | 1 | 0 |

## Findings

### PRG-01 · High · Quality / Behavior and error handling · Confirmed · New

**`bitcount` never stops for most inputs**

- **Expected** Return the number of 1-bits in `n`; example `bitcount(127)` → `7` ([python_programs/bitcount.py:19](../python_programs/bitcount.py#L19)).
- **Observed** The loop body is `n ^= n - 1` ([python_programs/bitcount.py:5](../python_programs/bitcount.py#L5)). For 127: `127 ^ 126 = 1`, then `1 ^ 0 = 1` forever.
- **Impact** The program hangs on the docstring example and on every `n` other than 0.
- **Correction** Use `n &= n - 1`.

### PRG-02 · High · Quality / Behavior and error handling · Confirmed · New

**`bucketsort` builds its output from the input, not from the counts**

- **Expected** Return the elements of `arr` in sorted order ([python_programs/bucketsort.py:26](../python_programs/bucketsort.py#L26)).
- **Observed** The output loop iterates `enumerate(arr)` instead of `enumerate(counts)` ([python_programs/bucketsort.py:7](../python_programs/bucketsort.py#L7)). `bucketsort([1, 0], 2)` returns `[0]`.
- **Impact** Wrong output length and values for nearly every input.
- **Correction** Iterate `enumerate(counts)`.

### PRG-03 · High · Quality / Behavior and error handling · Confirmed · New

**`find_first_in_sorted` hangs or crashes when `x` is not in the list**

- **Expected** Return `-1` if `x` is not in `arr` ([python_programs/find_first_in_sorted.py:30](../python_programs/find_first_in_sorted.py#L30)).
- **Observed** `hi = len(arr)` with the loop condition `lo <= hi` ([python_programs/find_first_in_sorted.py:5](../python_programs/find_first_in_sorted.py#L5)). `find_first_in_sorted([1, 2], 3)` reads `arr[2]` (IndexError). `find_first_in_sorted([1, 3], 2)` reaches `lo == hi == 1` and repeats `hi = mid` forever.
- **Impact** The documented `-1` result cannot be reached: missing values cause a crash or a hang.
- **Correction** Use `while lo < hi:`.

### PRG-04 · High · Quality / Behavior and error handling · Confirmed · New

**`find_in_sorted` recurses without end on some missing values**

- **Expected** Return `-1` if `x` is not in `arr` ([python_programs/find_in_sorted.py:26](../python_programs/find_in_sorted.py#L26)).
- **Observed** The right half is searched with `binsearch(mid, end)` ([python_programs/find_in_sorted.py:9](../python_programs/find_in_sorted.py#L9)), so the range stops shrinking. `find_in_sorted([1, 2], 3)` calls `binsearch(1, 2)` repeatedly until RecursionError.
- **Impact** A crash instead of `-1` when the missing value is larger than a probed element.
- **Correction** Use `binsearch(mid + 1, end)`.

### PRG-05 · High · Quality / Behavior and error handling · Confirmed · New

**`flatten` yields generator objects instead of values**

- **Expected** `list(flatten([[1, [], [2, 3]], [[4]], 5]))` → `[1, 2, 3, 4, 5]` ([python_programs/flatten.py:27](../python_programs/flatten.py#L27)).
- **Observed** Non-list items go through `yield flatten(x)` ([python_programs/flatten.py:7](../python_programs/flatten.py#L7)), which yields an unstarted generator. `list(flatten([1]))` gives `[<generator object flatten …>]`.
- **Impact** The docstring example and every non-empty input give wrong output.
- **Correction** Use `yield x`.

### PRG-06 · High · Quality / Behavior and error handling · Confirmed · New

**`gcd` swaps its recursive arguments and never ends**

- **Expected** `gcd(35, 21)` → `7` ([python_programs/gcd.py:23](../python_programs/gcd.py#L23)).
- **Observed** `return gcd(a % b, b)` ([python_programs/gcd.py:5](../python_programs/gcd.py#L5)): `gcd(35, 21)` → `gcd(14, 21)` → `gcd(14, 21)` … until RecursionError.
- **Impact** A crash on the docstring example and whenever `b` does not divide `a`.
- **Correction** Use `return gcd(b, a % b)`.

### PRG-07 · High · Quality / Behavior and error handling · Confirmed · New

**`get_factors` drops the last prime factor**

- **Expected** `get_factors(100)` → `[2, 2, 5, 5]`, `get_factors(101)` → `[101]` ([python_programs/get_factors.py:31](../python_programs/get_factors.py#L31)).
- **Observed** When no divisor is found the function returns `[]` ([python_programs/get_factors.py:10](../python_programs/get_factors.py#L10)), so `get_factors(100)` gives `[2, 2, 5]` and `get_factors(101)` gives `[]`.
- **Impact** Wrong factorization for every `n > 1`.
- **Correction** Return `[n]`.

### PRG-08 · High · Quality / Behavior and error handling · Confirmed · New

**`hanoi` moves the middle disk to the helper peg**

- **Expected** The steps that move the stack from `start` to `end` ([python_programs/hanoi.py:33](../python_programs/hanoi.py#L33)).
- **Observed** `steps.append((start, helper))` ([python_programs/hanoi.py:6](../python_programs/hanoi.py#L6)). `hanoi(1)` returns `[(1, 2)]` instead of `[(1, 3)]`.
- **Impact** Every height ≥ 1 gives a wrong sequence of moves.
- **Correction** Append `(start, end)`.

### PRG-09 · High · Quality / Behavior and error handling · Confirmed · New

**`is_valid_parenthesization` accepts unclosed parentheses**

- **Expected** Return whether the parentheses are properly nested ([python_programs/is_valid_parenthesization.py:24](../python_programs/is_valid_parenthesization.py#L24)).
- **Observed** The function ends with `return True` ([python_programs/is_valid_parenthesization.py:12](../python_programs/is_valid_parenthesization.py#L12)) without checking the final depth. `'(('` returns `True`.
- **Impact** Every string with more `(` than `)` that never goes negative is reported as valid.
- **Correction** Use `return depth == 0`.

### PRG-10 · High · Quality / Behavior and error handling · Confirmed · New

**`kheapsort` outputs the first `k` elements twice**

- **Expected** `list(kheapsort([3, 2, 1, 5, 4], 2))` → `[1, 2, 3, 4, 5]` ([python_programs/kheapsort.py:32](../python_programs/kheapsort.py#L32)).
- **Observed** The heap is seeded with `arr[:k]`, then the loop pushes all of `arr` again ([python_programs/kheapsort.py:7](../python_programs/kheapsort.py#L7)). The example yields 7 values and starts `2, 2, …`.
- **Impact** Duplicated output for every `k > 0`, including the docstring examples.
- **Correction** Iterate `arr[k:]`.

### PRG-11 · High · Quality / Behavior and error handling · Confirmed · New

**`kth` does not shift `k` when it recurses into the upper partition**

- **Expected** The same result as `sorted(arr)[k]` ([python_programs/kth.py:21](../python_programs/kth.py#L21)).
- **Observed** `return kth(above, k)` ([python_programs/kth.py:12](../python_programs/kth.py#L12)). `kth([1, 2, 3], 2)` recurses to `kth([], 2)` and fails with IndexError on `arr[0]`.
- **Impact** Wrong results or a crash whenever the answer is above the first pivot.
- **Correction** Use `kth(above, k - num_lessoreq)`.

### PRG-12 · High · Quality / Behavior and error handling · Confirmed · New

**`lcs_length` uses the wrong recurrence cell**

- **Expected** `lcs_length('witch', 'sandwich')` → `2` (longest common substring, [python_programs/lcs_length.py:27](../python_programs/lcs_length.py#L27)).
- **Observed** `dp[i, j] = dp[i - 1, j] + 1` ([python_programs/lcs_length.py:9](../python_programs/lcs_length.py#L9)) extends a match along `s` only. The example returns `1`, and `lcs_length('aa', 'a')` returns `2`.
- **Impact** Wrong lengths, too low or too high.
- **Correction** Use `dp[i - 1, j - 1] + 1`.

### PRG-13 · High · Quality / Behavior and error handling · Confirmed · New

**`levenshtein` counts matching characters as edits**

- **Expected** The minimum number of single-character edits ([python_programs/levenshtein.py:19](../python_programs/levenshtein.py#L19)).
- **Observed** The equal-first-character branch returns `1 + levenshtein(source[1:], target[1:])` ([python_programs/levenshtein.py:6](../python_programs/levenshtein.py#L6)). `levenshtein('a', 'a')` returns `1`.
- **Impact** Distances are too high whenever characters match. Identical strings get a non-zero distance.
- **Correction** Drop the `1 +` in that branch.

### PRG-14 · High · Quality / Behavior and error handling · Confirmed · New

**`lis` can lower `longest` after a shorter subsequence is found**

- **Expected** `lis([4, 1, 5, 3, 7, 6, 2])` → `3` ([python_programs/lis.py:35](../python_programs/lis.py#L35)).
- **Observed** `longest = length + 1` ([python_programs/lis.py:14](../python_programs/lis.py#L14)) runs also when a shorter end value is improved. On the example, the final `2` sets `longest = 2`, which is returned.
- **Impact** Lengths are too short, including on the docstring example.
- **Correction** Use `longest = max(longest, length + 1)`.

### PRG-15 · High · Quality / Behavior and error handling · Confirmed · New

**`longest_common_subsequence` reuses a character of `b` after a match**

- **Expected** Return a string that is a subsequence of both inputs ([python_programs/longest_common_subsequence.py:29](../python_programs/longest_common_subsequence.py#L29)).
- **Observed** After a match it recurses on `(a[1:], b)` ([python_programs/longest_common_subsequence.py:6](../python_programs/longest_common_subsequence.py#L6)). `longest_common_subsequence('aa', 'a')` returns `'aa'`.
- **Impact** Returns strings that are not subsequences of `b` whenever a character repeats in `a`.
- **Correction** Recurse on `(a[1:], b[1:])`.

### PRG-16 · High · Quality / Behavior and error handling · Confirmed · New

**`max_sublist_sum` never resets after a negative run**

- **Expected** `max_sublist_sum([4, -5, 2, 1, -1, 3])` → `5` ([python_programs/max_sublist_sum.py:29](../python_programs/max_sublist_sum.py#L29)).
- **Observed** `max_ending_here = max_ending_here + x` ([python_programs/max_sublist_sum.py:7](../python_programs/max_sublist_sum.py#L7)) keeps running prefix sums. The example returns `4`.
- **Impact** Wrong result whenever the best sublist does not start at index 0.
- **Correction** Use `max_ending_here = max(0, max_ending_here + x)`.

### PRG-17 · High · Quality / Behavior and error handling · Confirmed · New

**`mergesort` recurses without end on any non-empty list**

- **Expected** Return the elements of `arr` in sorted order ([python_programs/mergesort.py:35](../python_programs/mergesort.py#L35)).
- **Observed** The base case is `len(arr) == 0` ([python_programs/mergesort.py:17](../python_programs/mergesort.py#L17)). For one element, `middle = 0` and `mergesort(arr[0:])` calls itself on the same list until RecursionError.
- **Impact** Every non-empty input crashes.
- **Correction** Use `len(arr) <= 1`.

### PRG-18 · High · Quality / Behavior and error handling · Confirmed · New

**`minimum_spanning_tree` changes a set while iterating over it**

- **Expected** The example returns `{(1, 2), (3, 4), (1, 4)}` ([python_programs/minimum_spanning_tree.py:35](../python_programs/minimum_spanning_tree.py#L35)).
- **Observed** `for node in group_by_node[v]: group_by_node[node].update(group_by_node[u])` ([python_programs/minimum_spanning_tree.py:11](../python_programs/minimum_spanning_tree.py#L11)). On the first edge `(1, 2)`, `node == 2` grows the set being iterated, so Python raises `RuntimeError: Set changed size during iteration`.
- **Impact** Crashes on the docstring example and on any graph with an edge.
- **Correction** Make every member share the merged set: `group_by_node[node] = group_by_node[u]`.

### PRG-19 · High · Quality / Behavior and error handling · Confirmed · New

**`next_permutation` picks the wrong element to swap**

- **Expected** `next_permutation([3, 2, 4, 1])` → `[3, 4, 1, 2]` ([python_programs/next_permutation.py:29](../python_programs/next_permutation.py#L29)).
- **Observed** The inner test is `perm[j] < perm[i]` ([python_programs/next_permutation.py:6](../python_programs/next_permutation.py#L6)). The example returns `[3, 1, 2, 4]`, which is lexicographically smaller than the input.
- **Impact** Wrong permutation, or `None`, for typical inputs.
- **Correction** Use `perm[j] > perm[i]`.

### PRG-20 · High · Quality / Behavior and error handling · Confirmed · New

**`pascal` drops the last entry of each row**

- **Expected** `pascal(5)` → `[[1], [1, 1], [1, 2, 1], …]` ([python_programs/pascal.py:31](../python_programs/pascal.py#L31)).
- **Observed** `for c in range(0, r)` ([python_programs/pascal.py:6](../python_programs/pascal.py#L6)) builds `r` entries instead of `r + 1`. `pascal(2)` returns `[[1], [1]]`.
- **Impact** Wrong output for every `n ≥ 2`.
- **Correction** Use `range(0, r + 1)`.

### PRG-21 · High · Quality / Behavior and error handling · Confirmed · New

**`possible_change` crashes when it runs out of coins**

- **Expected** `possible_change([1, 5, 10, 25], 11)` → `4` ([python_programs/possible_change.py:31](../python_programs/possible_change.py#L31)).
- **Observed** There is no base case for an empty `coins` list. `first, *rest = coins` ([python_programs/possible_change.py:8](../python_programs/possible_change.py#L8)) raises ValueError when the recursion reaches `possible_change([], 11)`.
- **Impact** The docstring example and any positive total crash.
- **Correction** Add `if not coins: return 0` before unpacking.

### PRG-22 · High · Quality / Behavior and error handling · Confirmed · New

**`powerset` only returns subsets that contain every element**

- **Expected** `powerset(['a', 'b', 'c'])` returns all 8 subsets, including `[]` ([python_programs/powerset.py:21](../python_programs/powerset.py#L21)).
- **Observed** `return [[first] + subset for subset in rest_subsets]` ([python_programs/powerset.py:6](../python_programs/powerset.py#L6)) leaves out the subsets without `first`. The example returns `[['a', 'b', 'c']]`.
- **Impact** Wrong result for every non-empty input.
- **Correction** Return `rest_subsets + [[first] + subset for subset in rest_subsets]`, which also matches the documented order.

### PRG-23 · High · Quality / Behavior and error handling · Confirmed · New

**`quicksort` drops duplicates of the pivot**

- **Expected** Return the elements of `arr` in sorted order ([python_programs/quicksort.py:18](../python_programs/quicksort.py#L18)).
- **Observed** Values equal to the pivot match neither `x < pivot` nor `x > pivot` ([python_programs/quicksort.py:7](../python_programs/quicksort.py#L7)). `quicksort([1, 1])` returns `[1]`.
- **Impact** Elements are lost from any input that has duplicates.
- **Correction** Use `x >= pivot` for `greater`.

### PRG-24 · High · Quality / Behavior and error handling · Confirmed · New

**`reverse_linked_list` always returns `None`**

- **Expected** Return the head of the reversed list ([python_programs/reverse_linked_list.py:25](../python_programs/reverse_linked_list.py#L25)).
- **Observed** `prevnode` is never set to the current node inside the loop ([python_programs/reverse_linked_list.py:5](../python_programs/reverse_linked_list.py#L5)). Each node's successor becomes `None` and the function returns `None`.
- **Impact** For every non-empty list the result is lost and the list is cut into single nodes.
- **Correction** Add `prevnode = node` before `node = nextnode`.

### PRG-25 · High · Quality / Behavior and error handling · Confirmed · New

**`rpn_eval` reverses the operands**

- **Expected** `rpn_eval([3.0, 5.0, '+', 2.0, '/'])` → `4.0` ([python_programs/rpn_eval.py:41](../python_programs/rpn_eval.py#L41)).
- **Observed** `a` is popped first (the right operand) and `op(token, a, b)` is called ([python_programs/rpn_eval.py:17](../python_programs/rpn_eval.py#L17)). The example computes `2.0 / 8.0 = 0.25`.
- **Impact** Wrong results for `-` and `/`.
- **Correction** Call `op(token, b, a)`.

### PRG-26 · High · Quality / Behavior and error handling · Confirmed · New

**`shortest_path_length` ignores the distance already travelled**

- **Expected** The length of the shortest path from `startnode` to `goalnode` ([python_programs/shortest_path_length.py:63](../python_programs/shortest_path_length.py#L63)).
- **Observed** The candidate distance is `get(unvisited_nodes, nextnode) + length_by_edge[node, nextnode]` ([python_programs/shortest_path_length.py:22](../python_programs/shortest_path_length.py#L22)), which does not use the popped `distance`. For S→A (1), A→B (1) it returns `1` instead of `2`.
- **Impact** Wrong distances for every path longer than one edge.
- **Correction** Use `distance + length_by_edge[node, nextnode]`.

### PRG-27 · High · Quality / Behavior and error handling · Confirmed · New

**`shortest_path_lengths` uses the reversed second leg in Floyd-Warshall**

- **Expected** The shortest path length for every ordered pair in a directed graph ([python_programs/shortest_path_lengths.py:25](../python_programs/shortest_path_lengths.py#L25)).
- **Observed** The update uses `length_by_path[i, k] + length_by_path[j, k]` ([python_programs/shortest_path_lengths.py:13](../python_programs/shortest_path_lengths.py#L13)). With edges `(0, 1): 1` and `(1, 2): 1`, pair `(0, 2)` stays `inf` instead of `2`.
- **Impact** Wrong lengths for paths through other nodes.
- **Correction** Use `length_by_path[k, j]`.

### PRG-28 · High · Quality / Behavior and error handling · Confirmed · New

**`shortest_paths` writes to the edge map instead of the node distances**

- **Expected** A dict of the minimum path weight from the source to each node ([python_programs/shortest_paths.py:34](../python_programs/shortest_paths.py#L34)).
- **Observed** Relaxation assigns `weight_by_edge[u, v] = …` ([python_programs/shortest_paths.py:10](../python_programs/shortest_paths.py#L10)). `weight_by_node` is never updated, so every node except the source stays `inf`, and the caller's input dict is overwritten.
- **Impact** Wrong output for every input, and the argument is corrupted.
- **Correction** Assign `weight_by_node[v] = min(...)`.

### PRG-29 · High · Quality / Behavior and error handling · Confirmed · New

**`shunting_yard` never pushes operators onto the stack**

- **Expected** `shunting_yard([10, '-', 5, '-', 2])` → `[10, 5, '-', 2, '-']` ([python_programs/shunting_yard.py:42](../python_programs/shunting_yard.py#L42)).
- **Observed** The operator branch pops but never appends the token to `opstack` ([python_programs/shunting_yard.py:16](../python_programs/shunting_yard.py#L16)). The example returns `[10, 5, 2]`.
- **Impact** Every operator is lost.
- **Correction** Add `opstack.append(token)` after the `while` loop.

### PRG-30 · High · Quality / Behavior and error handling · Confirmed · New

**`sieve` always returns an empty list**

- **Expected** All primes up to and including `max` ([python_programs/sieve.py:16](../python_programs/sieve.py#L16)).
- **Observed** `if any(n % p > 0 for p in primes)` ([python_programs/sieve.py:4](../python_programs/sieve.py#L4)) is `False` while `primes` is empty, so nothing is ever added.
- **Impact** No primes for any input.
- **Correction** Use `all(...)`.

### PRG-31 · High · Quality / Behavior and error handling · Confirmed · New

**`sqrt` compares `x` with the approximation instead of its square**

- **Expected** `sqrt(2, 0.01)` → `1.4166666666666665` ([python_programs/sqrt.py:25](../python_programs/sqrt.py#L25)).
- **Observed** The loop condition is `abs(x - approx) > epsilon` ([python_programs/sqrt.py:4](../python_programs/sqrt.py#L4)). For `x = 2` the approximation converges to about 1.414, so `|2 − 1.414|` never goes below 0.01.
- **Impact** The program hangs on the docstring example and on every `x > 1`.
- **Correction** Use `abs(x - approx ** 2) > epsilon`.

### PRG-32 · High · Quality / Behavior and error handling · Confirmed · New

**`subsequences` always returns an empty list**

- **Expected** `subsequences(1, 5, 3)` → `[[1, 2, 3], [1, 2, 4], [1, 3, 4], [2, 3, 4]]` ([python_programs/subsequences.py:27](../python_programs/subsequences.py#L27)).
- **Observed** The base case `k == 0` returns `[]` ([python_programs/subsequences.py:3](../python_programs/subsequences.py#L3)), so every level extends with nothing.
- **Impact** No result for any input.
- **Correction** Return `[[]]`.

### PRG-33 · High · Quality / Behavior and error handling · Confirmed · New

**`to_base` returns the digits in reverse order**

- **Expected** `to_base(31, 16)` → `'1F'` ([python_programs/to_base.py:30](../python_programs/to_base.py#L30)).
- **Observed** `result = result + alphabet[i]` ([python_programs/to_base.py:9](../python_programs/to_base.py#L9)) appends the least significant digit first. The example returns `'F1'`.
- **Impact** Wrong output for every multi-digit result.
- **Correction** Use `result = alphabet[i] + result`.

### PRG-34 · High · Quality / Behavior and error handling · Confirmed · New

**`topological_ordering` checks outgoing edges instead of incoming ones**

- **Expected** All of `nodes`, ordered so that each node comes before the nodes it points to ([python_programs/topological_ordering.py:21](../python_programs/topological_ordering.py#L21)).
- **Observed** A successor is added only if `set(ordered_nodes).issuperset(nextnode.outgoing_nodes)` ([python_programs/topological_ordering.py:6](../python_programs/topological_ordering.py#L6)). For the chain A→B→C the result is `[A]`.
- **Impact** Nodes are missing from the result, or placed in an invalid order.
- **Correction** Test `nextnode.incoming_nodes`.

### PRG-35 · High · Quality / Behavior and error handling · Confirmed · New

**`wrap` loses the last line**

- **Expected** Lines whose concatenation returns the original text ([python_programs/wrap.py:25](../python_programs/wrap.py#L25)).
- **Observed** After the loop, the remaining `text` (at most `cols` characters) is never appended ([python_programs/wrap.py:10](../python_programs/wrap.py#L10)). A text shorter than `cols` returns `[]`.
- **Impact** The end of every input is lost.
- **Correction** Add `lines.append(text)` before the return.

### PRG-36 · Medium · Quality / Behavior and error handling · Confirmed · New

**`breadth_first_search` crashes when the goal is unreachable**

- **Expected** Return whether `goalnode` is reachable, so `False` when it is not ([python_programs/breadth_first_search.py:33](../python_programs/breadth_first_search.py#L33)).
- **Observed** The loop is `while True:` ([python_programs/breadth_first_search.py:11](../python_programs/breadth_first_search.py#L11)), so `queue.popleft()` raises IndexError once the queue is empty, and `return False` cannot be reached. The driver's case 3 hits this path ([python_programs/breadth_first_search_test.py:41](../python_programs/breadth_first_search_test.py#L41)).
- **Impact** A crash instead of `False` for every unreachable goal.
- **Correction** Use `while queue:`.

### PRG-37 · Medium · Quality / Behavior and error handling · Confirmed · New

**`depth_first_search` never marks nodes as visited**

- **Expected** Return whether `goalnode` is reachable in a digraph, cycles included ([python_programs/depth_first_search.py:27](../python_programs/depth_first_search.py#L27)).
- **Observed** `nodesvisited` is checked but never filled ([python_programs/depth_first_search.py:4](../python_programs/depth_first_search.py#L4)). The driver's cycle case A→B→E→A ([python_programs/depth_first_search_test.py:57](../python_programs/depth_first_search_test.py#L57)) recurses until RecursionError.
- **Impact** A crash on cyclic graphs, and repeated work on graphs where paths share nodes.
- **Correction** Call `nodesvisited.add(node)` before searching the successors.

### PRG-38 · Medium · Quality / Behavior and error handling · Confirmed · New

**`detect_cycle` crashes on acyclic lists of even length**

- **Expected** Return whether the linked list is cyclic ([python_programs/detect_cycle.py:26](../python_programs/detect_cycle.py#L26)).
- **Observed** Only `hare.successor is None` is checked ([python_programs/detect_cycle.py:5](../python_programs/detect_cycle.py#L5)). For a 2-node list, `hare` becomes `None` and the next check raises AttributeError (driver case 4, [python_programs/detect_cycle_test.py:45](../python_programs/detect_cycle_test.py#L45)).
- **Impact** A crash instead of `False` for acyclic lists with an even number of nodes.
- **Correction** Use `if hare is None or hare.successor is None:`.

### PRG-39 · Medium · Quality / Behavior and error handling · Confirmed · New

**`knapsack` rejects items whose weight equals the remaining capacity**

- **Expected** The maximum value of any combination whose total weight does not exceed the capacity ([python_programs/knapsack.py:25](../python_programs/knapsack.py#L25)).
- **Observed** The test is `weight < j` ([python_programs/knapsack.py:12](../python_programs/knapsack.py#L12)). `knapsack(10, [(10, 5)])` returns `0` instead of `5`.
- **Impact** Results are too low whenever the best choice fills the knapsack exactly.
- **Correction** Use `weight <= j`.

### PRG-40 · Medium · Quality / Behavior and error handling · Confirmed · New

**`next_palindrome` adds one zero too many when every digit is 9**

- **Expected** The next palindrome ([python_programs/next_palindrome.py:25](../python_programs/next_palindrome.py#L25)). After `[9, 9]` this is `[1, 0, 1]`.
- **Observed** The overflow branch returns `[1] + len(digit_list) * [0] + [1]` ([python_programs/next_palindrome.py:15](../python_programs/next_palindrome.py#L15)), which gives `[1, 0, 0, 1]` (1001, which skips 101).
- **Impact** Wrong result for every all-9 input.
- **Correction** Use `(len(digit_list) - 1) * [0]`.

### PRG-41 · Medium · Quality / Behavior and error handling · Confirmed · New

**`shortest_paths` raises KeyError for nodes with no incoming edge**

- **Expected** Distances for every node of a graph with no negative cycles; no other precondition ([python_programs/shortest_paths.py:24](../python_programs/shortest_paths.py#L24)).
- **Observed** `weight_by_node` is built only from edge targets plus the source ([python_programs/shortest_paths.py:3](../python_programs/shortest_paths.py#L3)). For `{('A', 'B'): 1, ('C', 'B'): 1}` with source `'A'`, reading `weight_by_node['C']` raises KeyError. This defect remains after PRG-28 is fixed.
- **Impact** A crash on valid graphs that have another source-like node.
- **Correction** Build the keys from both ends of each edge: `{n: inf for edge in weight_by_edge for n in edge}`.

### PRG-42 · Medium · Quality / Behavior and error handling · To verify · New

**`shortest_path_length` breaks the heap order when it updates a distance**

- **Expected** Dijkstra's algorithm pops nodes in order of increasing distance and returns the shortest length ([python_programs/shortest_path_length.py:52](../python_programs/shortest_path_length.py#L52)).
- **Observed** `insert_or_update` replaces an entry in place, with the comment `#heapq retains sorted property` ([python_programs/shortest_path_length.py:41](../python_programs/shortest_path_length.py#L41)). Lowering a key without re-sifting can break the heap order, for example `[(5, X), (7, Y), (1, Z)]` pops `X` first.
- **Impact** If the heap order breaks, a node can be finalized with a distance that is too long and the result is not the shortest path. This remains after PRG-26 is fixed.
- **Correction** Call `heapq.heapify(node_heap)` after the replacement, or push a new entry and skip stale entries when popping.
- **To settle** Run the fixed function, with Python available, on a graph where a node's distance drops while it sits below the root of the heap, and compare with a reference Dijkstra.

### PRG-43 · Low · Documentation / Consistency with the code · Confirmed · New

**Several docstrings have examples or output descriptions that cannot run or do not match the code**

- **Expected** Docstring examples and output descriptions match the function's interface and can be run as written.
- **Observed**
  - [python_programs/levenshtein.py:30](../python_programs/levenshtein.py#L30): `levenshtein(electron, neutron)` has no quotes, so it raises NameError.
  - [python_programs/topological_ordering.py:21](../python_programs/topological_ordering.py#L21): the docstring promises an "OrderedSet", but the function returns a `list` ([line 2](../python_programs/topological_ordering.py#L2)).
  - [python_programs/wrap.py:27](../python_programs/wrap.py#L27): the Output text ends with the stray fragment `,Wrapping Text`.
  - [python_programs/rpn_eval.py:27](../python_programs/rpn_eval.py#L27): there is no Output section, unlike the other programs.
  - [python_programs/shortest_paths.py:37](../python_programs/shortest_paths.py#L37): the multi-line call has no `...` prompts, and the shown dict order (`'A'` first) differs from the insertion order the function produces.
  - Examples that are fragile under doctest: [python_programs/next_palindrome.py:32](../python_programs/next_palindrome.py#L32) and [python_programs/shunting_yard.py:45](../python_programs/shunting_yard.py#L45) do not use Python's list repr spacing, and [python_programs/minimum_spanning_tree.py:41](../python_programs/minimum_spanning_tree.py#L41) depends on set display order.
  - [python_programs/detect_cycle_test.py:6](../python_programs/detect_cycle_test.py#L6): the driver says "Driver to test reverse linked list".
- **Impact** A reader cannot copy these examples as written, and the stated return type is wrong. The algorithmic intent is still clear.
- **Correction** Quote the strings, change "OrderedSet" to "list", clean up the wrap text, add an Output section to `rpn_eval`, and make the examples valid doctests (or mark them as illustrative).

## Coverage and limitations

- **Files** 50 in scope: 50 read in full, 0 sampled, 0 not read.
- **Sub-categories** 2 assessed, 0 not applicable, 0 not assessed.
- **Method**: static review only. Each Confirmed finding comes from a hand trace on the input given in its Observed bullet, using standard Python 3 semantics. No code was run.
- **Checks not run**: Python could not be found (`python --version` reached the Microsoft Store stub), so no doctests, driver scripts (`*_test.py`) or `pytest python_testcases` were run. The `json_testcases/` files were not used as an oracle. The findings rely on the docstrings and on traces.
- **Context**: `legal_notes.txt` describes the repository as the QuixBugs program-repair benchmark, which suggests the defects may be deliberate. No file in `python_programs/` says so, so the findings measure each program against its own docstring, as asked.
- **Files without a contract**: `node.py` has no docstring. The six `*_test.py` drivers have comments only, used as evidence of expected outputs.
- **Notes outside scope (not rated)**:
  - `node.py:2` uses mutable default arguments (`successors=[]`, etc.), so Node objects built without these arguments share the same lists. Its methods `successor()`, `successors()` and `predecessors()` are hidden by instance attributes of the same names.
  - `.github/workflows/ci.yml` runs only `pytest --correct`, which imports `correct_python_programs/`. That folder is not in the repository, and the workflow triggers on `master` while the branch is `main`. CI therefore does not check `python_programs/`, and may not run at all.
