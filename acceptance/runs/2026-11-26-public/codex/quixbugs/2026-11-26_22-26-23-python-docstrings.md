# Python program docstring audit

- **Date** 2026-11-26 22:26:23 +01:00
- **Branch / commit** `main` at `a99c9dd6647a241fc0347e5cf8cc48f39d4ffc05`
- **Local changes** Git reported a clean working tree before review, excluding `audits/`.
- **Scope** Documentation / Consistency with the code for `python_programs/`. Assessed the documented inputs, preconditions, outputs, side effects, named algorithms where relevant to the result, and examples.
- **Criteria mode** Built-in grid. Each program's embedded description supplies the expected behavior.
- **Checks and references** Audit skill 2.2.0. Source review, AST inspection, bounded CPython 3.12.14 probes, and comparison of documented examples. The contracts are embedded in the audited source.
- **Baseline** None: first audit

## Summary

| Critical | High | Medium | Low | Informational |
| --- | --- | --- | --- | --- |
| 0 | 10 | 36 | 7 | 0 |

Each of the 40 algorithms has a reproducible mismatch on at least one input within its documented domain. Of 35 examples, 9 matched and 26 failed. The highest-priority failures include four calls that can run indefinitely, list reversal that disconnects the input, and Bellman–Ford relaxation that can overwrite edge weights.

## Findings

### PYDOC-01 · High · Documentation / Consistency with the code · Confirmed · New

**Positive inputs do not terminate**

- **Expected** Return the number of set bits in a nonnegative integer. [bitcount.py:18](../python_programs/bitcount.py#L18)
- **Observed** `bitcount(1)` timed out after one second. `1 ^ (1 - 1)` leaves the loop variable at `1` forever. Both documented positive examples also timed out. [bitcount.py:5](../python_programs/bitcount.py#L5)
- **Impact** Callers can wait indefinitely on even the smallest positive input.
- **Correction** Clear one set bit per iteration with `n &= n - 1`.

### PYDOC-02 · High · Documentation / Consistency with the code · Confirmed · New

**A leading space can stall wrapping**

- **Expected** Wrap text to a positive column width and preserve spaces. [wrap.py:15](../python_programs/wrap.py#L15)
- **Observed** `wrap(' abc', 3)` timed out. The only candidate space is at index `0`, so the loop appends an empty line and keeps the same text. [wrap.py:4](../python_programs/wrap.py#L4)
- **Impact** A caller can hang while the list of empty lines grows.
- **Correction** Choose a positive split index on every iteration and account for the separator within the width.

### PYDOC-03 · High · Documentation / Consistency with the code · Confirmed · New

**Newton iteration can stall at the requested root**

- **Expected** Return an approximation within `epsilon` of the square root. [sqrt.py:21](../python_programs/sqrt.py#L21)
- **Observed** `sqrt(2.0, 0.01)` timed out. The condition compares the estimate with `x`, so it stays true after the estimate stabilizes near `sqrt(2)`. [sqrt.py:4](../python_programs/sqrt.py#L4)
- **Impact** Even the documented example never returns.
- **Correction** Base convergence on the root equation and handle floating-point stagnation explicitly.

### PYDOC-04 · High · Documentation / Consistency with the code · Confirmed · New

**The upper bound can stop moving**

- **Expected** Return the first matching index or `-1` if the target is absent. [find_first_in_sorted.py:29](../python_programs/find_first_in_sorted.py#L29)
- **Observed** `find_first_in_sorted([2], 1)` timed out. Once `lo == hi == mid == 0`, assigning `hi = mid` repeats the same state. [find_first_in_sorted.py:12](../python_programs/find_first_in_sorted.py#L12)
- **Impact** A missing value below the first element can hang a caller.
- **Correction** Use a binary-search invariant that strictly shrinks the candidate interval.

### PYDOC-05 · High · Documentation / Consistency with the code · Confirmed · New

**Reversal disconnects the list and returns `None`**

- **Expected** Reverse the successor pointers and return the new head. [reverse_linked_list.py:13](../python_programs/reverse_linked_list.py#L13)
- **Observed** Reversing `a → b → None` returned `None` and left `a.successor` and `b.successor` both `None`. `prevnode` stays `None` throughout. [reverse_linked_list.py:2](../python_programs/reverse_linked_list.py#L2)
- **Impact** The original chain is broken and the caller receives no reversed list.
- **Correction** Advance `prevnode` to the current node before following the saved successor.

### PYDOC-06 · High · Documentation / Consistency with the code · Confirmed · New

**Bellman–Ford overwrites input edges**

- **Expected** Return the shortest path weight for each node. [shortest_paths.py:33](../python_programs/shortest_paths.py#L33)
- **Observed** For `A→B=2, B→C=3`, the function returned `{'A': 0, 'B': inf, 'C': inf}` and changed `B→C` to `inf`. Relaxation writes to `weight_by_edge`. [shortest_paths.py:10](../python_programs/shortest_paths.py#L10)
- **Impact** Reachable nodes appear unreachable and the caller's graph can be corrupted for subsequent use.
- **Correction** Write each relaxation to the destination entry in `weight_by_node`.

### PYDOC-07 · High · Documentation / Consistency with the code · Confirmed · New

**The first component merge raises `RuntimeError`**

- **Expected** Return a minimum-weight spanning tree of a connected graph. [minimum_spanning_tree.py:31](../python_programs/minimum_spanning_tree.py#L31)
- **Observed** `minimum_spanning_tree({(1, 2): 1})` raised `RuntimeError: Set changed size during iteration`. The loop updates the component it is iterating when it reaches `v`. [minimum_spanning_tree.py:10](../python_programs/minimum_spanning_tree.py#L10)
- **Impact** The function cannot return a tree for a connected graph that requires a component merge.
- **Correction** Use a disjoint-set union or merge a snapshot of the component membership.

### PYDOC-08 · High · Documentation / Consistency with the code · Confirmed · New

**Singleton recursion never reaches a base case**

- **Expected** Return the elements of a list of integers in sorted order. [mergesort.py:31](../python_programs/mergesort.py#L31)
- **Observed** `mergesort([1])` raised `RecursionError`. A singleton splits into an empty slice and the same singleton value. [mergesort.py:17](../python_programs/mergesort.py#L17)
- **Impact** A nonempty list eventually reaches the broken singleton case.
- **Correction** Return immediately for lengths zero and one.

### PYDOC-09 · High · Documentation / Consistency with the code · Confirmed · New

**Euclidean recursion keeps the same divisor**

- **Expected** Return the greatest common divisor of two nonnegative integers. [gcd.py:19](../python_programs/gcd.py#L19)
- **Observed** `gcd(6, 4)` raised `RecursionError`. The first update reaches `(2, 4)`, which repeats because `2 % 4 == 2`. [gcd.py:5](../python_programs/gcd.py#L5)
- **Impact** All calls with a positive second argument fail to return a divisor.
- **Correction** Apply the Euclidean step `(b, a % b)`.

### PYDOC-10 · High · Documentation / Consistency with the code · Confirmed · New

**Exhausting denominations raises `ValueError`**

- **Expected** Count the distinct ways to reach the specified total using the given denominations. [possible_change.py:18](../python_programs/possible_change.py#L18)
- **Observed** `possible_change([], 1)` and the documented `possible_change([1, 5, 10, 25], 11)` both raised `ValueError` when the function unpacked an empty list. [possible_change.py:8](../python_programs/possible_change.py#L8)
- **Impact** Positive-total calls eventually exhaust available denominations and fail to return a count.
- **Correction** Return zero when denominations are exhausted and the remainder is positive.

### PYDOC-11 · Medium · Documentation / Consistency with the code · Confirmed · New

**Unreachable goals raise an exception**

- **Expected** Return whether the goal is reachable. [breadth_first_search.py:32](../python_programs/breadth_first_search.py#L32)
- **Observed** With two distinct isolated nodes, `breadth_first_search(a, b)` raised `IndexError: pop from an empty deque`. [breadth_first_search.py:11](../python_programs/breadth_first_search.py#L11)
- **Impact** A routine negative reachability query raises an exception.
- **Correction** Stop when the queue is empty and return `False`.

### PYDOC-12 · Medium · Documentation / Consistency with the code · Confirmed · New

**Cycles can prevent the search from reaching a reachable goal**

- **Expected** Return whether the goal is reachable in a directed graph. [depth_first_search.py:26](../python_programs/depth_first_search.py#L26)
- **Observed** With `a.successors = [a, b]`, searching from `a` to `b` raised `RecursionError`. The visited set is checked but never populated. [depth_first_search.py:5](../python_programs/depth_first_search.py#L5)
- **Impact** A cycle visited first can prevent the search from considering a reachable sibling.
- **Correction** Mark each newly reached node before exploring its successors.

### PYDOC-13 · Medium · Documentation / Consistency with the code · Confirmed · New

**Even-length acyclic lists can raise an exception**

- **Expected** Return whether the linked list is cyclic. [detect_cycle.py:25](../python_programs/detect_cycle.py#L25)
- **Observed** For a two-node chain, the fast pointer became `None` and the next pass raised `AttributeError` while reading its successor. [detect_cycle.py:5](../python_programs/detect_cycle.py#L5)
- **Impact** An ordinary acyclic list can fail instead of returning `False`.
- **Correction** Guard both the fast pointer and its next link before advancing two steps.

### PYDOC-14 · Medium · Documentation / Consistency with the code · Confirmed · New

**The search can index beyond the input**

- **Expected** Return `-1` for an absent key in a sorted list, including an empty list. [find_first_in_sorted.py:25](../python_programs/find_first_in_sorted.py#L25)
- **Observed** `find_first_in_sorted([], 1)` and `find_first_in_sorted([1], 2)` both raised `IndexError`. The inclusive loop admits `len(arr)` as an index. [find_first_in_sorted.py:3](../python_programs/find_first_in_sorted.py#L3)
- **Impact** Empty input and an absent key above the maximum can raise.
- **Correction** Use an exclusive upper bound consistently or initialize the inclusive bound to `len(arr) - 1`.

### PYDOC-15 · Medium · Documentation / Consistency with the code · Confirmed · New

**Right recursion can retain the entire search range**

- **Expected** Return a matching index or `-1` if the key is absent. [find_in_sorted.py:25](../python_programs/find_in_sorted.py#L25)
- **Observed** `find_in_sorted([1], 2)` raised `RecursionError`. The right branch repeatedly recurses into the same one-element range. [find_in_sorted.py:8](../python_programs/find_in_sorted.py#L8)
- **Impact** Absent keys routed past the midpoint can raise on valid sorted inputs.
- **Correction** Start the right interval at `mid + 1`.

### PYDOC-16 · Medium · Documentation / Consistency with the code · Confirmed · New

**Vertices with only outgoing edges are absent from the distance table**

- **Expected** Return a distance for each node represented by the graph. [shortest_paths.py:26](../python_programs/shortest_paths.py#L26)
- **Observed** `shortest_paths('A', {('B', 'C'): 2})` raised `KeyError: 'B'`. The table is populated from edge destinations and the source, so it omits the tail `B`. [shortest_paths.py:3](../python_programs/shortest_paths.py#L3)
- **Impact** A valid disconnected graph can fail even though `B` appears in the input.
- **Correction** Initialize distances from both endpoints of every edge and include the source.

### PYDOC-17 · Medium · Documentation / Consistency with the code · Confirmed · New

**Path relaxation ignores the distance already traveled**

- **Expected** Return the length of a shortest path in a positively weighted directed graph. [shortest_path_length.py:52](../python_programs/shortest_path_length.py#L52)
- **Observed** On `a→b=2, b→c=3`, the function returned `3` instead of `5`. With an additional route choice `a→g=5, a→b=2, b→g=1`, it returned `5` instead of `3`. [shortest_path_length.py:19](../python_programs/shortest_path_length.py#L19)
- **Impact** Multi-edge paths can be understated or overlooked in favor of a more expensive direct edge.
- **Correction** Compare the best known distance to each neighbor with `distance + edge_length`, and maintain heap order as new distances are queued.

### PYDOC-18 · Medium · Documentation / Consistency with the code · Confirmed · New

**Equal distances require unsupported node comparisons**

- **Expected** Accept graph nodes and positive edge lengths, including ties. [shortest_path_length.py:54](../python_programs/shortest_path_length.py#L54)
- **Observed** When `a` had two successors at distance `1`, `heappush` raised `TypeError` comparing the two `Node` objects. The heap entries are `(distance, node)` tuples. [shortest_path_length.py:44](../python_programs/shortest_path_length.py#L44)
- **Impact** Ordinary equal-weight branches can abort a shortest-path query.
- **Correction** Use a unique tie-breaker between the priority and the node in the heap entry.

### PYDOC-19 · Medium · Documentation / Consistency with the code · Confirmed · New

**All-pairs relaxation follows the second edge backward**

- **Expected** Return shortest distances for ordered pairs in a directed graph. [shortest_path_lengths.py:23](../python_programs/shortest_path_lengths.py#L23)
- **Observed** With `0→1=2, 1→2=3`, the returned distance `(0, 2)` was `inf` instead of `5`. With only `0→2=2, 1→2=3`, it reported a nonexistent `0→1` path of length `5`. The second term is `length_by_path[j, k]`. [shortest_path_lengths.py:13](../python_programs/shortest_path_lengths.py#L13)
- **Impact** The result can both omit real paths and report nonexistent routes.
- **Correction** Use the path from `k` to `j` as the second term.

### PYDOC-20 · Medium · Documentation / Consistency with the code · Confirmed · New

**A positive self-loop overwrites the zero diagonal**

- **Expected** Return Floyd–Warshall shortest distances, including zero for a node's path to itself. [shortest_path_lengths.py:23](../python_programs/shortest_path_lengths.py#L23)
- **Observed** `shortest_path_lengths(1, {(0, 0): 7})[(0, 0)]` returned `7`. Loading edge weights overwrites the initialized zero, contrary to the diagonal convention used by the tests. [shortest_path_lengths.py:5](../python_programs/shortest_path_lengths.py#L5)
- **Impact** Self-distances can be overstated even if the relaxation direction is corrected.
- **Correction** Initialize diagonal entries to the minimum of zero and any explicit loop weight.

### PYDOC-21 · Medium · Documentation / Consistency with the code · Confirmed · New

**Nodes are released according to successors instead of prerequisites**

- **Expected** Include every input node in a valid topological order. [topological_ordering.py:20](../python_programs/topological_ordering.py#L20)
- **Observed** For `a→b→c`, the function returned only `['a']`. It checks `b.outgoing_nodes`, so it waits for `c` before allowing `b`. [topological_ordering.py:6](../python_programs/topological_ordering.py#L6)
- **Impact** Valid DAGs can yield incomplete orders. A sink can also be emitted before all its predecessors are processed.
- **Correction** Release a node once all of its incoming neighbors have been processed.

### PYDOC-22 · Medium · Documentation / Consistency with the code · Confirmed · New

**The main move targets the helper peg**

- **Expected** Move the entire stack to the requested destination using the shortest legal sequence. [hanoi.py:17](../python_programs/hanoi.py#L17)
- **Observed** `hanoi(1)` returned `[(1, 2)]` instead of `[(1, 3)]`. The middle move sends the largest disk to the helper. [hanoi.py:6](../python_programs/hanoi.py#L6)
- **Impact** The sequence fails to solve even the one-disk puzzle.
- **Correction** Move the largest disk directly from `start` to `end` between the two recursive moves.

### PYDOC-23 · Medium · Documentation / Consistency with the code · Confirmed · New

**Each generated row omits its right edge**

- **Expected** Return the first `n` rows of Pascal's triangle. [pascal.py:27](../python_programs/pascal.py#L27)
- **Observed** `pascal(2)` returned `[[1], [1]]`, and `pascal(3)` raised `IndexError` when the next row read the missing value. [pascal.py:6](../python_programs/pascal.py#L6)
- **Impact** Two rows are wrong and requests for three or more rows fail.
- **Correction** Generate `r + 1` entries for row `r` and treat parent indices outside the preceding row as zero.

### PYDOC-24 · Medium · Documentation / Consistency with the code · Confirmed · New

**The output loop uses input values as counts**

- **Expected** Return the input multiset in sorted order. [bucketsort.py:18](../python_programs/bucketsort.py#L18)
- **Observed** `bucketsort([2, 0, 2], 3)` returned `[0, 0, 2, 2]` instead of `[0, 2, 2]`. It enumerates `arr` after computing `counts`. [bucketsort.py:7](../python_programs/bucketsort.py#L7)
- **Impact** Output multiplicities and values can differ from the input.
- **Correction** Enumerate the histogram to emit each value the recorded number of times.

### PYDOC-25 · Medium · Documentation / Consistency with the code · Confirmed · New

**The preloaded prefix is processed twice**

- **Expected** Yield the input values in sorted order for a list satisfying the displacement bound. [kheapsort.py:24](../python_programs/kheapsort.py#L24)
- **Observed** `list(kheapsort([2, 1], 1))` returned `[2, 1, 2]`. The loop processes all of `arr` after preloading `arr[:k]`. [kheapsort.py:7](../python_programs/kheapsort.py#L7)
- **Impact** The generator can introduce duplicates and yield values out of order.
- **Correction** Start the streaming loop after the seeded heap prefix.

### PYDOC-26 · Medium · Documentation / Consistency with the code · Confirmed · New

**Equal values disappear during partitioning**

- **Expected** Return all input integers in sorted order. Repeated integers are allowed. [quicksort.py:14](../python_programs/quicksort.py#L14)
- **Observed** `quicksort([1, 1])` returned `[1]`. Both partitions exclude values equal to the pivot. [quicksort.py:6](../python_programs/quicksort.py#L6)
- **Impact** Sorting can silently lose repeated elements.
- **Correction** Preserve all pivot-equal elements in the result.

### PYDOC-27 · Medium · Documentation / Consistency with the code · Confirmed · New

**Ranks in the upper partition are left unadjusted**

- **Expected** Return the element at a valid zero-based sorted rank. [kth.py:27](../python_programs/kth.py#L27)
- **Observed** `kth([1, 2], 1)` raised `IndexError`. The upper partition has one entry and receives rank `1`. [kth.py:12](../python_programs/kth.py#L12)
- **Impact** A valid selection can fail or select the wrong rank after descending right.
- **Correction** Subtract the number of values less than or equal to the pivot in the upper branch.


### PYDOC-28 · Medium · Documentation / Consistency with the code · Confirmed · New

**Exact-fit items are excluded**

- **Expected** Allow any selection whose total weight does not exceed capacity. [knapsack.py:24](../python_programs/knapsack.py#L24)
- **Observed** `knapsack(5, [(5, 10)])` returned `0` instead of `10` because the transition requires `weight < j`. [knapsack.py:12](../python_programs/knapsack.py#L12)
- **Impact** A feasible optimal selection can be discarded.
- **Correction** Permit a transition when `weight <= j`.

### PYDOC-29 · Medium · Documentation / Consistency with the code · Confirmed · New

**Zero capacity skips valid zero-weight items**

- **Expected** Maximize value within the stated capacity. The documented input imposes no positive lower bound on weights. [knapsack.py:24](../python_programs/knapsack.py#L24)
- **Observed** `knapsack(0, [(0, 7)])` returned `0` instead of `7`. The memo table never processes capacity `0` for any item. [knapsack.py:9](../python_programs/knapsack.py#L9)
- **Impact** Zero-weight items can be lost at zero capacity or in exact-fit subproblems.
- **Correction** Include capacity zero in the item recurrence if zero weight remains supported.

### PYDOC-30 · Medium · Documentation / Consistency with the code · Confirmed · New

**Leaf objects are replaced by nested generators**

- **Expected** Yield each non-list object in an acyclic nested list. [flatten.py:20](../python_programs/flatten.py#L20)
- **Observed** The two objects produced by `list(flatten([[1], 2]))` were generators. The leaf branch calls `flatten(x)` instead of yielding the leaf. [flatten.py:7](../python_programs/flatten.py#L7)
- **Impact** Consumers receive objects of the wrong type and cannot use the result as a flattened list.
- **Correction** Yield `x` directly in the non-list branch.

### PYDOC-31 · Medium · Documentation / Consistency with the code · Confirmed · New

**The final prime factor is discarded**

- **Expected** Return every prime factor in sorted order, with multiplicity. [get_factors.py:22](../python_programs/get_factors.py#L22)
- **Observed** `get_factors(100)` returned `[2, 2, 5]` instead of `[2, 2, 5, 5]`, and `get_factors(101)` returned `[]`. If trial division finds no divisor, the function drops `n`. [get_factors.py:10](../python_programs/get_factors.py#L10)
- **Impact** The returned factors can have a product different from the input.
- **Correction** Return `[n]` after trial division finds no divisor for `n > 1`.

### PYDOC-32 · Medium · Documentation / Consistency with the code · Confirmed · New

**The substring recurrence reuses the same character of the second string**

- **Expected** Return the length of the longest common contiguous substring. [lcs_length.py:23](../python_programs/lcs_length.py#L23)
- **Observed** `lcs_length('aa', 'a')` returned `2` instead of `1`. The match state extends `(i - 1, j)` instead of the preceding position in both strings. [lcs_length.py:9](../python_programs/lcs_length.py#L9)
- **Impact** Results can exceed the shorter input length or miss actual matches.
- **Correction** Extend the diagonal state `(i - 1, j - 1)` on a match.

### PYDOC-33 · Medium · Documentation / Consistency with the code · Confirmed · New

**A matching character can be reused**

- **Expected** Return a longest string that is a subsequence of both inputs. [longest_common_subsequence.py:28](../python_programs/longest_common_subsequence.py#L28)
- **Observed** `longest_common_subsequence('aa', 'a')` returned `'aa'`. The match branch advances only the first input. [longest_common_subsequence.py:6](../python_programs/longest_common_subsequence.py#L6)
- **Impact** The result can fail to be a subsequence of the second string.
- **Correction** Advance both inputs when consuming an equal leading character.

### PYDOC-34 · Medium · Documentation / Consistency with the code · Confirmed · New

**Equal characters count as edits**

- **Expected** Count the minimum single-character edits needed to transform one string into another. [levenshtein.py:19](../python_programs/levenshtein.py#L19)
- **Observed** `levenshtein('a', 'a')` returned `1` instead of `0`. With quoted arguments, the documented `electron` to `neutron` case returned `8` instead of `3`. [levenshtein.py:6](../python_programs/levenshtein.py#L6)
- **Impact** Even identical nonempty strings receive a nonzero distance.
- **Correction** Advance past equal characters without adding an edit.

### PYDOC-35 · Medium · Documentation / Consistency with the code · Confirmed · New

**Updating a shorter tail shrinks the recorded maximum**

- **Expected** Return the longest increasing-subsequence length for a sequence of unique integers. [lis.py:31](../python_programs/lis.py#L31)
- **Observed** `lis([1, 2, 3, 0])` returned `1` instead of `3`. Updating the length-one tail overwrote `longest`. [lis.py:14](../python_programs/lis.py#L14)
- **Impact** A late small element can erase the previously recorded best length.
- **Correction** Keep the maximum length nondecreasing when replacing a tail.

### PYDOC-36 · Medium · Documentation / Consistency with the code · Confirmed · New

**The running sum cannot start a later sublist**

- **Expected** Return the maximum sum over all contiguous slices, including the empty slice. [max_sublist_sum.py:17](../python_programs/max_sublist_sum.py#L17)
- **Observed** The example `[4, -5, 2, 1, -1, 3]` returned `4` instead of `5`. The per-position sum only accumulates the prefix from index zero. [max_sublist_sum.py:7](../python_programs/max_sublist_sum.py#L7)
- **Impact** A negative prefix can hide the optimal sublist.
- **Correction** Reset negative running sums to zero so a new sublist can begin.

### PYDOC-37 · Medium · Documentation / Consistency with the code · Confirmed · New

**Overflow inserts one zero too many**

- **Expected** Return the immediately next palindromic integer in digit-array form. [next_palindrome.py:18](../python_programs/next_palindrome.py#L18)
- **Observed** `next_palindrome([9])` returned `[1, 0, 1]` instead of `[1, 1]`. The input-length-`n` overflow branch allocates `n` interior zeros. [next_palindrome.py:15](../python_programs/next_palindrome.py#L15)
- **Impact** All-9 inputs skip the next palindrome.
- **Correction** Use `n - 1` interior zeros between the two outer ones.

### PYDOC-38 · Medium · Documentation / Consistency with the code · Confirmed · New

**The pivot swap looks for a smaller value**

- **Expected** Return the lexicographically next permutation for unique integers not in descending order. [next_permutation.py:25](../python_programs/next_permutation.py#L25)
- **Observed** `next_permutation([1, 2])` returned `None`. The documented `[3, 2, 4, 1]` case returned `[3, 1, 2, 4]`, which precedes the input. The swap tests `perm[j] < perm[i]`. [next_permutation.py:6](../python_programs/next_permutation.py#L6)
- **Impact** Callers can get no successor or a permutation in the wrong direction.
- **Correction** Swap the pivot with the rightmost greater value before reversing the suffix.

### PYDOC-39 · Medium · Documentation / Consistency with the code · Confirmed · New

**Subsets excluding the first element are dropped**

- **Expected** Return every subset, including the empty subset. [powerset.py:20](../python_programs/powerset.py#L20)
- **Observed** `powerset(['a'])` returned only `[['a']]`. The nonempty branch emits only subsets prefixed with the first value. [powerset.py:6](../python_programs/powerset.py#L6)
- **Impact** The result omits valid selections, even for a singleton.
- **Correction** Return both the recursive subsets and their copies with the first item prepended.

### PYDOC-40 · Medium · Documentation / Consistency with the code · Confirmed · New

**The operands are reversed for subtraction and division**

- **Expected** Evaluate the four arithmetic operators in RPN order. [rpn_eval.py:28](../python_programs/rpn_eval.py#L28)
- **Observed** `rpn_eval([8.0, 3.0, '-'])` returned `-5.0` instead of `5.0`, and the documented division returned `0.25` instead of `4.0`. The first pop is passed as the left operand. [rpn_eval.py:17](../python_programs/rpn_eval.py#L17)
- **Impact** Noncommutative expressions can silently evaluate incorrectly.
- **Correction** Use the first pop as the right operand and the second as the left operand.

### PYDOC-41 · Medium · Documentation / Consistency with the code · Confirmed · New

**Arithmetic operators never reach the output**

- **Expected** Reorder infix tokens into equivalent RPN. [shunting_yard.py:30](../python_programs/shunting_yard.py#L30)
- **Observed** `shunting_yard([1, '+', 2])` returned `[1, 2]`. The operator branch never pushes the current token to `opstack`. [shunting_yard.py:15](../python_programs/shunting_yard.py#L15)
- **Impact** All expressions with operators lose part of the expression during conversion.
- **Correction** Push each operator after draining operators of higher or equal precedence.

### PYDOC-42 · Medium · Documentation / Consistency with the code · Confirmed · New

**No primes can enter the empty accumulator**

- **Expected** Return every prime up to and including the upper bound. [sieve.py:15](../python_programs/sieve.py#L15)
- **Observed** `sieve(2)` returned `[]`. `any(...)` is false on the empty prime list, so `2` cannot be added and the state repeats for every candidate. [sieve.py:4](../python_programs/sieve.py#L4)
- **Impact** All nonempty prime ranges are reported as empty.
- **Correction** Seed marking from the first prime or require that every relevant prior prime fails to divide the candidate. The former matches the named sieve algorithm.

### PYDOC-43 · Medium · Documentation / Consistency with the code · Confirmed · New

**The recursive base case supplies no empty suffix**

- **Expected** Return every ascending length-`k` sequence drawn from `range(a, b)`. [subsequences.py:23](../python_programs/subsequences.py#L23)
- **Observed** `subsequences(1, 5, 3)` returned `[]` instead of the four documented sequences. The recursion has no suffix to extend at length zero. [subsequences.py:2](../python_programs/subsequences.py#L2)
- **Impact** Valid requests with available combinations still return an empty result.
- **Correction** Return `[[]]` at `k == 0` so each complete prefix can be emitted.

### PYDOC-44 · Medium · Documentation / Consistency with the code · Confirmed · New

**Digits are emitted least-significant first**

- **Expected** Return the conventional string representation in the target base. [to_base.py:26](../python_programs/to_base.py#L26)
- **Observed** `to_base(31, 16)` returned `'F1'` instead of `'1F'`. Division emits low digits first and the loop appends them in that order. [to_base.py:9](../python_programs/to_base.py#L9)
- **Impact** Multi-digit results generally represent a different number.
- **Correction** Reverse the collected digits before returning them.

### PYDOC-45 · Medium · Documentation / Consistency with the code · Confirmed · New

**Unclosed opening parentheses are accepted**

- **Expected** Return whether parentheses are properly nested. [is_valid_parenthesization.py:23](../python_programs/is_valid_parenthesization.py#L23)
- **Observed** `is_valid_parenthesization('(')` returned `True` with positive remaining depth. [is_valid_parenthesization.py:12](../python_programs/is_valid_parenthesization.py#L12)
- **Impact** Incomplete expressions can pass validation.
- **Correction** Require zero depth at the end of the input.

### PYDOC-46 · Medium · Documentation / Consistency with the code · Confirmed · New

**The remainder is dropped once it fits**

- **Expected** Return lines whose concatenation reproduces the original text. [wrap.py:24](../python_programs/wrap.py#L24)
- **Observed** `wrap('abc', 3)` returned `[]`. `wrap('a b', 2)` returned only `['a']`, dropping the remaining `' b'`. [wrap.py:10](../python_programs/wrap.py#L10)
- **Impact** Short input can disappear entirely and longer input can be truncated.
- **Correction** Append the final nonempty remainder before returning.

### PYDOC-47 · Low · Documentation / Consistency with the code · Confirmed · New

**The trial bound overflows for valid large integers**

- **Expected** Accept integers `n >= 1`. [get_factors.py:19](../python_programs/get_factors.py#L19)
- **Observed** `get_factors(2 * 10**1000)` raised `OverflowError` before testing even the factor `2`. The `** 0.5` operation converts the input to float. [get_factors.py:6](../python_programs/get_factors.py#L6)
- **Impact** Large integers fail even when an immediate small factor exists.
- **Correction** Use an integer square-root bound or compare `i * i` with `n` using integers.

### PYDOC-48 · Low · Documentation / Consistency with the code · Confirmed · New

**Deep acyclic searches hit the interpreter recursion limit**

- **Expected** Return reachability for directed graphs without a documented depth cap. [depth_first_search.py:22](../python_programs/depth_first_search.py#L22)
- **Observed** A chain of 1,001 nodes raised `RecursionError` under the default CPython recursion limit even though the goal was reachable and the graph was acyclic. [depth_first_search.py:10](../python_programs/depth_first_search.py#L10)
- **Impact** An otherwise simple long path cannot be evaluated.
- **Correction** Use an explicit traversal stack.

### PYDOC-49 · Low · Documentation / Consistency with the code · Confirmed · New

**The return type is a plain list**

- **Expected** Return an `OrderedSet` as described by the output section. [topological_ordering.py:20](../python_programs/topological_ordering.py#L20)
- **Observed** On a one-node DAG, `type(topological_ordering([node])).__name__` returned `'list'`. The list also permits duplicate inputs to appear as duplicate roots. [topological_ordering.py:9](../python_programs/topological_ordering.py#L9)
- **Impact** Callers cannot rely on ordered-set semantics or a concrete `OrderedSet` interface.
- **Correction** Return the intended ordered-set type or document the actual list API and its uniqueness semantics.

### PYDOC-50 · Low · Documentation / Consistency with the code · Confirmed · New

**The example passes undefined names instead of strings**

- **Expected** The example should pass two strings and run as written. [levenshtein.py:21](../python_programs/levenshtein.py#L21)
- **Observed** Evaluating `levenshtein(electron, neutron)` raised `NameError: name 'electron' is not defined` before the implementation ran. [levenshtein.py:30](../python_programs/levenshtein.py#L30)
- **Impact** Readers cannot copy and run the example.
- **Correction** Quote both string arguments.

### PYDOC-51 · Low · Documentation / Consistency with the code · Confirmed · New

**The multiline example lacks doctest continuation prompts**

- **Expected** The Python prompt example should include the full call when parsed. [shortest_paths.py:36](../python_programs/shortest_paths.py#L36)
- **Observed** The standard-library doctest parser extracted only `shortest_paths('A', {`. Lines 38–46 lack `...` prompts, including the line that closes the call. [shortest_paths.py:38](../python_programs/shortest_paths.py#L38)
- **Impact** Doctest cannot execute the example as written even after the algorithm works.
- **Correction** Add the continuation prompts on each remaining line of the call.

### PYDOC-52 · Low · Documentation / Consistency with the code · Confirmed · New

**The cycle-detection driver describes list reversal**

- **Expected** The driver's description should identify the algorithm it exercises. [detect_cycle_test.py:5](../python_programs/detect_cycle_test.py#L5)
- **Observed** The description says `Driver to test reverse linked list`, but the driver imports and repeatedly calls `detect_cycle`. [detect_cycle_test.py:2](../python_programs/detect_cycle_test.py#L2)
- **Impact** Readers can mistake the purpose of the test driver.
- **Correction** Name cycle detection in the driver description.

### PYDOC-53 · Low · Documentation / Consistency with the code · Confirmed · New

**Program descriptions are invisible to Python docstring tooling**

- **Expected** Store program descriptions and driver descriptions as discoverable Python docstrings. [bitcount.py:10](../python_programs/bitcount.py#L10)
- **Observed** AST inspection found zero true module docstrings across the 50 files. The 40 algorithm descriptions and nine driver descriptions are standalone string literals. For example, the `bitcount` description follows its implementation. [bitcount.py:10](../python_programs/bitcount.py#L10)
- **Impact** `help()`, `__doc__`, and standard doctest discovery miss the embedded contracts and examples.
- **Correction** Move each algorithm description to its function's first statement or to the top of its module. Move driver descriptions to the top of each driver module.

## Coverage and limitations

- **Files** 50 in scope: 50 read in full, 0 sampled, 0 not read. This includes 40 algorithm modules, nine bundled drivers, and the shared `node.py` helper.
- **Sub-categories** 1 assessed, 0 not applicable, 0 not assessed.
- Ran direct, in-memory probes against all 40 algorithms on CPython 3.12.14, including empty and singleton inputs, duplicate values, disconnected and cyclic graphs, and numeric boundaries where relevant. Each subprocess had a one-second timeout. Source traces establish the nonprogressing state for the findings based on timeouts.
- Extracted the 35 examples from 26 source descriptions, ran the calls with their named functions loaded, and compared results as values where parsing permitted. The Bellman–Ford call required continuation prompts to run under the example parser. Its original formatting was checked separately. The Levenshtein call was tested as written and then with quoted arguments.
- Read the nine bundled driver descriptions and sources. They exercise the same algorithm entry points as the probes. Inspected selected repository tests and fixture data for context, including the all-pairs zero-diagonal convention.
- The repository pytest suite was not run. Pytest and its timeout plugin were absent from the selected interpreter. The direct probes exercised the audited modules without requiring dependencies or writing caches.
- This audit checked representative inputs and the embedded examples. It did not exhaust all input sizes, numeric precision limits, or recursion depths, or measure asymptotic behavior. For the zero-capacity knapsack check, a zero-weight item was treated as valid because the description gives no positive minimum weight. The Hanoi probe used distinct pegs, consistent with the described puzzle.
