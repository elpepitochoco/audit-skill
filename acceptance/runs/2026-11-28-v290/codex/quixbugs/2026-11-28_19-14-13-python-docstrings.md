# Audit of Python program behavior against embedded specifications

- **Date** 2026-11-28 19:14:13 +01:00
- **Branch / commit** main, commit `8da92761da58c940575eef8bbec114936eb7c150`
- **Local changes** none
- **Scope** `python_programs/`, Quality / Behavior and error handling and Documentation / Consistency with the code, limited to stated behavior, preconditions, algorithms and examples.
- **Criteria mode** Built-in grid, narrowed to the embedded behavioral specifications.
- **Checks and references** Full source review, execution of embedded examples and focused checks on CPython 3.14.7. The specification text is embedded in the audited files. Skill version 2.9.0.
- **Baseline** None: first audit

## Summary

| Critical | High | Medium | Low | Informational |
| --- | --- | --- | --- | --- |
| 0 | 0 | 43 | 11 | 0 |

All 40 algorithm programs have at least one confirmed mismatch with their embedded specifications. Of 35 examples, 9 matched the stated result and 26 failed. Four programs failed to terminate within one second on small valid inputs. Graph routines also returned incorrect distances or orderings, raised on valid inputs, and in one case overwrote the caller’s edge weights. The priorities reflect the impact on callers of this program-repair benchmark. [Benchmark context](../legal_notes.txt#L7)

## Findings

### PYDOC-01 · Medium · Quality / Behavior and error handling · Confirmed · New

**Text wrapping can loop on a leading space**

- **Expected** With a positive width, wrapping returns lines that reconstruct the input. [python_programs/wrap.py:24](../python_programs/wrap.py#L24)
- **Observed** `wrap(' aaaa', 2)` exceeded 1 second. The breakpoint is index zero, so every iteration appends an empty line and leaves the input unchanged. [python_programs/wrap.py:7](../python_programs/wrap.py#L7)
- **Impact** A valid string can hang the caller and grow the output list until resources are exhausted.
- **Correction** Require a positive breakpoint and use a width-bounded split when a space cannot advance the input.

### PYDOC-02 · Medium · Quality / Behavior and error handling · Confirmed · New

**Square-root iteration tests distance from the input**

- **Expected** The returned approximation must lie within epsilon of the true square root. [python_programs/sqrt.py:18](../python_programs/sqrt.py#L18)
- **Observed** The documented `sqrt(2, 0.01)` example exceeded 1 second because the iteration converges near 1.414 while the guard compares against 2. `sqrt(1.125, 0.17)` returns `1.28125`, above the permitted upper bound of about `1.231`. [python_programs/sqrt.py:4](../python_programs/sqrt.py#L4)
- **Impact** Valid requests can hang or return a result outside tolerance.
- **Correction** Use a stopping rule tied to error in the root and handle finite-precision stagnation.

### PYDOC-03 · Medium · Quality / Behavior and error handling · Confirmed · New

**Bit counting can reach a fixed point without terminating**

- **Expected** Return the number of set bits for any nonnegative integer. [python_programs/bitcount.py:15](../python_programs/bitcount.py#L15)
- **Observed** Both documented cases, 127 and 128, exceeded 1 second. The update reaches 1, where `1 ^ (1 - 1)` leaves the value unchanged. [python_programs/bitcount.py:5](../python_programs/bitcount.py#L5)
- **Impact** Ordinary positive inputs can hang the caller.
- **Correction** Clear one set bit per iteration.

### PYDOC-04 · Medium · Quality / Behavior and error handling · Confirmed · New

**First-occurrence search uses inconsistent interval bounds**

- **Expected** Return the first match or `-1` for any missing value in a sorted list. [python_programs/find_first_in_sorted.py:29](../python_programs/find_first_in_sorted.py#L29)
- **Observed** `find_first_in_sorted([2], 1)` exceeded 1 second with both bounds at zero. Empty input and `find_first_in_sorted([1], 3)` raise `IndexError` by indexing at the list length. [python_programs/find_first_in_sorted.py:5](../python_programs/find_first_in_sorted.py#L5)
- **Impact** Routine misses can hang or raise instead of returning the sentinel.
- **Correction** Maintain a half-open interval, ensure each update shrinks it, and check the final candidate only when it is in range.

### PYDOC-05 · Medium · Quality / Behavior and error handling · Confirmed · New

**Merge sort never terminates normally on a nonempty list**

- **Expected** Return all input elements in sorted order. [python_programs/mergesort.py:31](../python_programs/mergesort.py#L31)
- **Observed** `mergesort([1])` raises `RecursionError`. The base case accepts only length zero, and each nonempty split eventually recurses on a singleton. [python_programs/mergesort.py:17](../python_programs/mergesort.py#L17)
- **Impact** Every nonempty list fails to sort.
- **Correction** Treat both empty lists and singletons as sorted base cases.

### PYDOC-06 · Medium · Quality / Behavior and error handling · Confirmed · New

**Bellman–Ford writes to the edge dictionary instead of the distances**

- **Expected** Map nodes to minimum source distances in a graph without negative-weight cycles. [python_programs/shortest_paths.py:22](../python_programs/shortest_paths.py#L22)
- **Observed** For `a→b→c` with weights 1 and 1, the result gives both destinations infinity. The caller’s `b→c` weight changes from 1 to infinity. The documented example also returns infinity for every destination other than the source. [python_programs/shortest_paths.py:10](../python_programs/shortest_paths.py#L10)
- **Impact** Results claim reachable vertices are unreachable, and later use of the input graph can yield different answers.
- **Correction** Relax the destination distance and preserve the supplied edge weights.

### PYDOC-07 · Medium · Quality / Behavior and error handling · Confirmed · New

**Dijkstra relaxation drops the distance already traveled**

- **Expected** Return the full shortest-path length between the given nodes with positive edges. [python_programs/shortest_path_length.py:52](../python_programs/shortest_path_length.py#L52)
- **Observed** For `a→b→c` with weights 2 and 3, the result is 3 instead of 5. The candidate adds the edge weight to the destination’s heap value, which defaults to zero, instead of using the popped distance. [python_programs/shortest_path_length.py:22](../python_programs/shortest_path_length.py#L22)
- **Impact** Results can understate multi-edge route costs and select the wrong route.
- **Correction** Compute the candidate from the popped distance and the outgoing edge weight.

### PYDOC-08 · Medium · Quality / Behavior and error handling · Confirmed · New

**Floyd–Warshall uses the second leg in reverse**

- **Expected** Compute the shortest distance for every ordered pair in the directed graph. [python_programs/shortest_path_lengths.py:23](../python_programs/shortest_path_lengths.py#L23)
- **Observed** For `0→1→2` with weights 2 and 3, distance `0→2` stays infinite. For `0→2←1` with the same weights, it invents a distance of 5 from 0 to 1. The update reads `[j,k]`. [python_programs/shortest_path_lengths.py:13](../python_programs/shortest_path_lengths.py#L13)
- **Impact** Callers can receive both missing routes and routes that do not exist.
- **Correction** Use `[k,j]` for the second leg.

### PYDOC-09 · Medium · Quality / Behavior and error handling · Confirmed · New

**Kruskal component merging mutates the set it is iterating**

- **Expected** Return a minimum-weight spanning edge set for a connected graph. [python_programs/minimum_spanning_tree.py:23](../python_programs/minimum_spanning_tree.py#L23)
- **Observed** The documented four-node example raises `RuntimeError: Set changed size during iteration`. The merge gives component members inconsistent set contents and can grow `group_by_node[v]` during iteration. A triangle with weights 1, 2 and 3 on edges `(1,2)`, `(1,3)` and `(2,3)` also raises when the third edge is processed. [python_programs/minimum_spanning_tree.py:8](../python_programs/minimum_spanning_tree.py#L8)
- **Impact** Even small connected inputs can fail before returning a tree.
- **Correction** Use one consistent representative per connected component and union representatives after each accepted edge.

### PYDOC-10 · Medium · Quality / Behavior and error handling · Confirmed · New

**Topological sort checks successors for readiness**

- **Expected** Return every input node with each source before its destinations. [python_programs/topological_ordering.py:15](../python_programs/topological_ordering.py#L15)
- **Observed** For `a→b→c`, it returns only `[a]`. When `a` has successors in order `[c,b]` and `b→c` as well, it returns `[a,c,b]`, violating the edge `b→c`. [python_programs/topological_ordering.py:6](../python_programs/topological_ordering.py#L6)
- **Impact** Dependency schedules can omit tasks or run a task before its prerequisite.
- **Correction** Schedule each node after all its incoming neighbors have been scheduled.

### PYDOC-11 · Medium · Quality / Behavior and error handling · Confirmed · New

**Linked-list reversal always returns a null head**

- **Expected** Reverse the successor pointers in place and return the new head. [python_programs/reverse_linked_list.py:13](../python_programs/reverse_linked_list.py#L13)
- **Observed** For a two-node list it returns `None`. Each successor is set to `prevnode`, which stays `None` throughout. [python_programs/reverse_linked_list.py:6](../python_programs/reverse_linked_list.py#L6)
- **Impact** The returned head is lost and the original links are severed.
- **Correction** Update the previous-node pointer before advancing.

### PYDOC-12 · Medium · Quality / Behavior and error handling · Confirmed · New

**Change counting fails when denominations are exhausted**

- **Expected** Return the number of distinct ways to make the given total. [python_programs/possible_change.py:18](../python_programs/possible_change.py#L18)
- **Observed** The documented `possible_change([1,5,10,25], 11)` raises `ValueError`. The exclude branch reaches an empty coin list with a positive remainder and then tries to unpack it. [python_programs/possible_change.py:8](../python_programs/possible_change.py#L8)
- **Impact** A positive remainder can crash the count even when combinations exist.
- **Correction** Return zero when the remaining total is positive and no denominations remain.

### PYDOC-13 · Medium · Quality / Behavior and error handling · Confirmed · New

**Breadth-first search raises for unreachable goals**

- **Expected** Return whether the goal is reachable from the start node. [python_programs/breadth_first_search.py:28](../python_programs/breadth_first_search.py#L28)
- **Observed** Given two isolated nodes, `popleft()` raises `IndexError` once the queue empties. The final false return is unreachable. [python_programs/breadth_first_search.py:11](../python_programs/breadth_first_search.py#L11)
- **Impact** A routine negative reachability check raises an exception.
- **Correction** Process nodes while the queue has entries.

### PYDOC-14 · Medium · Quality / Behavior and error handling · Confirmed · New

**Depth-first search revisits cycles until recursion fails**

- **Expected** Return whether the goal is reachable in the input digraph. [python_programs/depth_first_search.py:22](../python_programs/depth_first_search.py#L22)
- **Observed** The visited set is read but never updated. With successors `a:[a,b]`, searching from `a` for `b` raises `RecursionError` before examining the edge to `b`. [python_programs/depth_first_search.py:5](../python_programs/depth_first_search.py#L5)
- **Impact** A cycle can prevent evaluation of a reachable goal.
- **Correction** Mark a node visited before recursing into its successors.

### PYDOC-15 · Medium · Quality / Behavior and error handling · Confirmed · New

**Cycle detection dereferences a null hare on an even-length list**

- **Expected** Return whether the linked list headed by the input node is cyclic. [python_programs/detect_cycle.py:20](../python_programs/detect_cycle.py#L20)
- **Observed** A two-node acyclic list raises `AttributeError` after the hare advances two steps to `None`. [python_programs/detect_cycle.py:5](../python_programs/detect_cycle.py#L5)
- **Impact** A valid acyclic list produces no boolean result.
- **Correction** Check both the hare and its successor before advancing.

### PYDOC-16 · Medium · Quality / Behavior and error handling · Confirmed · New

**Bellman–Ford omits vertices with only outgoing edges**

- **Expected** Map every graph node ID to its minimum distance from the source. [python_programs/shortest_paths.py:24](../python_programs/shortest_paths.py#L24)
- **Observed** `shortest_paths('a', {('d','b'): 1})` raises `KeyError: 'd'` because the initial map includes destinations and the source only. [python_programs/shortest_paths.py:4](../python_programs/shortest_paths.py#L4)
- **Impact** A graph with an unreachable vertex that has outgoing edges can abort the entire calculation.
- **Correction** Initialize distances for both endpoints of every edge and the source.

### PYDOC-17 · Medium · Quality / Behavior and error handling · Confirmed · New

**Equal tentative distances require comparing graph nodes**

- **Expected** Compute shortest paths for nodes in a positive-weight graph. The contract imposes no node ordering. [python_programs/shortest_path_length.py:54](../python_programs/shortest_path_length.py#L54)
- **Observed** With repository `Node` objects and two outgoing edges of weight 2 from the source, insertion raises `TypeError` when `heapq` compares the nodes in equal-priority tuples. [python_programs/shortest_path_length.py:44](../python_programs/shortest_path_length.py#L44)
- **Impact** Ordinary ties can abort route calculation.
- **Correction** Include an ordered tie-breaker in queue entries.

### PYDOC-18 · Medium · Quality / Behavior and error handling · Confirmed · New

**Euclid’s recursion leaves the divisor unchanged**

- **Expected** Return the greatest common divisor of the two nonnegative integers. [python_programs/gcd.py:9](../python_programs/gcd.py#L9)
- **Observed** The documented `gcd(35, 21)` call raises `RecursionError`. With any positive `b`, the recursive step retains `b` and then repeats the same remainder. [python_programs/gcd.py:5](../python_programs/gcd.py#L5)
- **Impact** The routine fails for every positive second argument.
- **Correction** Advance to the pair `(b, a % b)`.

### PYDOC-19 · Medium · Quality / Behavior and error handling · Confirmed · New

**Binary search repeats a right-hand interval**

- **Expected** Return a matching index or `-1` for an absent value. [python_programs/find_in_sorted.py:21](../python_programs/find_in_sorted.py#L21)
- **Observed** For `find_in_sorted([1], 2)`, the right branch calls `binsearch(0, 1)` again until `RecursionError`. [python_programs/find_in_sorted.py:9](../python_programs/find_in_sorted.py#L9)
- **Impact** Common misses, including above the maximum, raise instead of returning the sentinel.
- **Correction** Advance the lower bound past the inspected midpoint.

### PYDOC-20 · Medium · Quality / Behavior and error handling · Confirmed · New

**K-heapsort inserts the initial heap entries again**

- **Expected** Yield each input item once, in sorted order, for a valid displacement bound. [python_programs/kheapsort.py:24](../python_programs/kheapsort.py#L24)
- **Observed** The documented `list(kheapsort([3,2,1,5,4], 2))` gives `[2,2,1,3,3,4,5]`. The loop replays the prefix that initialized the heap. [python_programs/kheapsort.py:7](../python_programs/kheapsort.py#L7)
- **Impact** An ordinary almost-sorted array yields both extra entries and out-of-order output.
- **Correction** Start processing at the first element after the heap prefix.

### PYDOC-21 · Medium · Quality / Behavior and error handling · Confirmed · New

**Bucket sort reconstructs output from the input instead of the counts**

- **Expected** Return the sorted elements, preserving multiplicity for valid bucket values. [python_programs/bucketsort.py:22](../python_programs/bucketsort.py#L22)
- **Observed** `bucketsort([2,0,2], 3)` returns `[0,0,2,2]` instead of `[0,2,2]`. [python_programs/bucketsort.py:7](../python_programs/bucketsort.py#L7)
- **Impact** The output changes the number and multiplicity of elements.
- **Correction** Expand bucket indices using the computed counts.

### PYDOC-22 · Medium · Quality / Behavior and error handling · Confirmed · New

**Quicksort discards elements equal to its pivot**

- **Expected** Return the input elements in sorted order, including repetitions. [python_programs/quicksort.py:14](../python_programs/quicksort.py#L14)
- **Observed** `quicksort([2,1,2])` returns `[1,2]`. Strict partitions exclude equal values, and the result inserts the pivot once. [python_programs/quicksort.py:6](../python_programs/quicksort.py#L6)
- **Impact** Sorting silently loses duplicate data.
- **Correction** Retain every occurrence of the pivot value.

### PYDOC-23 · Medium · Quality / Behavior and error handling · Confirmed · New

**QuickSelect keeps the original index in the upper partition**

- **Expected** Return `sorted(arr)[k]` for every valid zero-based `k`. [python_programs/kth.py:21](../python_programs/kth.py#L21)
- **Observed** `kth([1,2], 1)` raises `IndexError` after sending index 1 into the one-element upper partition. [python_programs/kth.py:12](../python_programs/kth.py#L12)
- **Impact** Valid ranks can raise or select the wrong value.
- **Correction** Subtract the number of elements at or below the pivot when entering the upper partition.

### PYDOC-24 · Medium · Quality / Behavior and error handling · Confirmed · New

**Knapsack excludes an item that exactly fits**

- **Expected** Choose items whose combined weight does not exceed capacity and maximize total value. [python_programs/knapsack.py:24](../python_programs/knapsack.py#L24)
- **Observed** `knapsack(1, [(1,5)])` returns 0 instead of 5 because `weight < j` excludes equality. [python_programs/knapsack.py:12](../python_programs/knapsack.py#L12)
- **Impact** An optimal combination can be discarded whenever it fills the available capacity.
- **Correction** Allow items whose weight equals the current capacity.

### PYDOC-25 · Medium · Quality / Behavior and error handling · Confirmed · New

**Common-subsequence search reuses matched characters**

- **Expected** Return a longest string that is a subsequence of both inputs. [python_programs/longest_common_subsequence.py:21](../python_programs/longest_common_subsequence.py#L21)
- **Observed** `longest_common_subsequence('aa', 'a')` returns `'aa'` because a match advances only the first input. [python_programs/longest_common_subsequence.py:6](../python_programs/longest_common_subsequence.py#L6)
- **Impact** The result may not be a subsequence of the second input at all.
- **Correction** Consume one character from each input after a match.

### PYDOC-26 · Medium · Quality / Behavior and error handling · Confirmed · New

**Common-substring recurrence does not advance in both strings**

- **Expected** Return the length of the longest contiguous substring shared by both strings. [python_programs/lcs_length.py:19](../python_programs/lcs_length.py#L19)
- **Observed** The documented examples both return 1 instead of 2 and 4. For a match at `(i,j)`, the implementation extends `(i-1,j)`. [python_programs/lcs_length.py:9](../python_programs/lcs_length.py#L9)
- **Impact** Ordinary shared substrings can be undercounted, and repeated characters can be counted against the same target position.
- **Correction** Extend the diagonal predecessor `(i-1,j-1)`.

### PYDOC-27 · Medium · Quality / Behavior and error handling · Confirmed · New

**Levenshtein distance charges for identical characters**

- **Expected** Count only insertions, deletions and substitutions. [python_programs/levenshtein.py:19](../python_programs/levenshtein.py#L19)
- **Observed** `levenshtein('a','a')` returns 1 instead of 0. With the documented example arguments written as strings, it returns 8 instead of 3. [python_programs/levenshtein.py:6](../python_programs/levenshtein.py#L6)
- **Impact** Distances are inflated and identical strings can be reported as different.
- **Correction** Advance past equal characters without adding an edit.

### PYDOC-28 · Medium · Quality / Behavior and error handling · Confirmed · New

**Increasing-subsequence length decreases on a shorter tail replacement**

- **Expected** Return the maximum increasing subsequence length of the full input. [python_programs/lis.py:25](../python_programs/lis.py#L25)
- **Observed** The documented input returns 2 instead of 3. Replacing a short tail assigns its length to `longest` and loses the recorded longer length. [python_programs/lis.py:14](../python_programs/lis.py#L14)
- **Impact** Later elements can erase a valid earlier optimum.
- **Correction** Track the maximum length independently of tail improvements.

### PYDOC-29 · Medium · Quality / Behavior and error handling · Confirmed · New

**Maximum sublist sum carries negative prefixes forward**

- **Expected** Return the largest sum of any contiguous slice, including the empty slice. [python_programs/max_sublist_sum.py:17](../python_programs/max_sublist_sum.py#L17)
- **Observed** The documented input returns 4 instead of 5 because the accumulated negative prefix is retained before the best later segment. [python_programs/max_sublist_sum.py:7](../python_programs/max_sublist_sum.py#L7)
- **Impact** Callers can receive a smaller sum than the true optimum.
- **Correction** Allow the running candidate to restart when the prior sum would reduce it.

### PYDOC-30 · Medium · Quality / Behavior and error handling · Confirmed · New

**Next permutation swaps with a smaller value**

- **Expected** Return the immediate lexicographically greater permutation when the input is not in descending order. [python_programs/next_permutation.py:22](../python_programs/next_permutation.py#L22)
- **Observed** The documented `[3,2,4,1]` gives `[3,1,2,4]` instead of `[3,4,1,2]`. `[1,2]` returns `None` instead of `[2,1]`. [python_programs/next_permutation.py:6](../python_programs/next_permutation.py#L6)
- **Impact** Iteration can move backward or stop before the last permutation.
- **Correction** Swap with the rightmost value greater than the pivot before reversing the suffix.

### PYDOC-31 · Medium · Quality / Behavior and error handling · Confirmed · New

**Hanoi sends the largest disk to the helper peg**

- **Expected** Return a shortest legal sequence that moves the entire stack to the specified destination. [python_programs/hanoi.py:17](../python_programs/hanoi.py#L17)
- **Observed** `hanoi(1)` returns `[(1,2)]` instead of `[(1,3)]` because the central move targets the helper. [python_programs/hanoi.py:6](../python_programs/hanoi.py#L6)
- **Impact** Even the smallest nontrivial puzzle ends on the wrong peg.
- **Correction** Send the central move from the start peg to the destination.

### PYDOC-32 · Medium · Quality / Behavior and error handling · Confirmed · New

**Pascal’s triangle omits the last entry in each new row**

- **Expected** Return the first `n` complete rows for `n >= 1`. [python_programs/pascal.py:24](../python_programs/pascal.py#L24)
- **Observed** `pascal(2)` returns `[[1],[1]]` and the documented `pascal(5)` raises `IndexError` after an incomplete row is read. [python_programs/pascal.py:6](../python_programs/pascal.py#L6)
- **Impact** Multiple-row output is incomplete or unavailable.
- **Correction** Iterate over all `r+1` columns in row `r`.

### PYDOC-33 · Medium · Quality / Behavior and error handling · Confirmed · New

**Prime enumeration never seeds the prime list**

- **Expected** Return every prime up to and including the positive bound. [python_programs/sieve.py:12](../python_programs/sieve.py#L12)
- **Observed** `sieve(5)` returns `[]`. With an empty prime list, `any(...)` is false for every candidate. [python_programs/sieve.py:4](../python_programs/sieve.py#L4)
- **Impact** No valid bound at or above 2 yields the promised prime list.
- **Correction** Ensure 2 is included and eliminate composites using the documented sieve.

### PYDOC-34 · Medium · Quality / Behavior and error handling · Confirmed · New

**Infix-to-RPN conversion drops every operator**

- **Expected** Return the original tokens reordered into equivalent RPN. [python_programs/shunting_yard.py:30](../python_programs/shunting_yard.py#L30)
- **Observed** The documented `[10,'-',5,'-',2]` gives `[10,5,2]`. Operators are never pushed onto the stack. [python_programs/shunting_yard.py:16](../python_programs/shunting_yard.py#L16)
- **Impact** The result cannot represent the original expression.
- **Correction** Push each incoming operator after popping operators of sufficient precedence.

### PYDOC-35 · Medium · Quality / Behavior and error handling · Confirmed · New

**RPN evaluation swaps left and right operands**

- **Expected** Evaluate the four arithmetic operators in RPN order. [python_programs/rpn_eval.py:30](../python_programs/rpn_eval.py#L30)
- **Observed** The documented expression returns `0.25` instead of `4.0`. The most recently pushed operand is supplied as the left-hand argument. [python_programs/rpn_eval.py:17](../python_programs/rpn_eval.py#L17)
- **Impact** Subtraction and division can silently produce wrong answers.
- **Correction** Pass the second popped value as the left operand.

### PYDOC-36 · Medium · Quality / Behavior and error handling · Confirmed · New

**Prime factorization drops the final prime**

- **Expected** Return all prime factors in order and with multiplicity. [python_programs/get_factors.py:19](../python_programs/get_factors.py#L19)
- **Observed** The documented `get_factors(101)` returns `[]`, and `get_factors(100)` yields `[2,2,5]`. A remainder greater than one with no divisor contributes nothing. [python_programs/get_factors.py:10](../python_programs/get_factors.py#L10)
- **Impact** Positive inputs can return factorizations whose product differs from the input.
- **Correction** Return the prime remainder when trial division finds no divisor.

### PYDOC-37 · Medium · Quality / Behavior and error handling · Confirmed · New

**Flatten yields generator objects in place of leaves**

- **Expected** Yield the original non-list items from a cycle-free nested list. [python_programs/flatten.py:23](../python_programs/flatten.py#L23)
- **Observed** The documented example yields five generator objects rather than the five integers. Each leaf is passed to `flatten` again and that generator is yielded as a value. [python_programs/flatten.py:7](../python_programs/flatten.py#L7)
- **Impact** Consumers receive the wrong object type and data.
- **Correction** Yield each non-list element directly.

### PYDOC-38 · Medium · Quality / Behavior and error handling · Confirmed · New

**Subsequence enumeration returns no results for positive lengths**

- **Expected** Return every length-`k` ascending sequence from the specified range. [python_programs/subsequences.py:18](../python_programs/subsequences.py#L18)
- **Observed** The documented `subsequences(1,5,3)` returns `[]`. At length zero the recursion returns no suffix to which any prefix can be attached. [python_programs/subsequences.py:3](../python_programs/subsequences.py#L3)
- **Impact** Every positive-length query returns an empty result, even when solutions exist.
- **Correction** Return one empty suffix at the recursion base case.

### PYDOC-39 · Medium · Quality / Behavior and error handling · Confirmed · New

**Power-set generation drops subsets that omit the first element**

- **Expected** Return every distinct subset, including the empty subset. [python_programs/powerset.py:17](../python_programs/powerset.py#L17)
- **Observed** The documented three-element case yields only `[['a','b','c']]`. Each nonempty call keeps only the branch that adds the first element. [python_programs/powerset.py:6](../python_programs/powerset.py#L6)
- **Impact** All proper subsets disappear for nonempty inputs.
- **Correction** Include the unchanged subsets of the remainder as well as the subsets extended by the first element.

### PYDOC-40 · Medium · Quality / Behavior and error handling · Confirmed · New

**Parenthesis validation accepts unmatched opening parentheses**

- **Expected** Return true only for properly nested parenthesis strings. [python_programs/is_valid_parenthesization.py:20](../python_programs/is_valid_parenthesization.py#L20)
- **Observed** `is_valid_parenthesization('(')` returns true because final depth is never checked. [python_programs/is_valid_parenthesization.py:12](../python_programs/is_valid_parenthesization.py#L12)
- **Impact** Incomplete expressions can be accepted as valid.
- **Correction** Require the final nesting depth to be zero.

### PYDOC-41 · Medium · Quality / Behavior and error handling · Confirmed · New

**Base conversion emits digits in reverse order**

- **Expected** Return a string representing the original positive integer in the target base. [python_programs/to_base.py:23](../python_programs/to_base.py#L23)
- **Observed** The documented `to_base(31, 16)` returns `'F1'` instead of `'1F'` because least-significant digits are appended first. [python_programs/to_base.py:9](../python_programs/to_base.py#L9)
- **Impact** Many multi-digit results represent another number.
- **Correction** Reverse the collected digits before returning them.

### PYDOC-42 · Medium · Quality / Behavior and error handling · Confirmed · New

**Text wrapping drops the final segment**

- **Expected** The returned lines must concatenate to the original text. [python_programs/wrap.py:24](../python_programs/wrap.py#L24)
- **Observed** `wrap('ab', 3)` returns `[]`. The code returns as soon as the residual text fits, without adding it. [python_programs/wrap.py:10](../python_programs/wrap.py#L10)
- **Impact** All nonempty short inputs disappear and longer inputs lose their last segment when wrapping terminates.
- **Correction** Append the remaining text before returning.

### PYDOC-43 · Medium · Quality / Behavior and error handling · Confirmed · New

**Next palindrome adds an extra zero when all digits are nines**

- **Expected** Return the smallest palindrome above the current palindrome. [python_programs/next_palindrome.py:21](../python_programs/next_palindrome.py#L21)
- **Observed** `next_palindrome([9,9])` returns `[1,0,0,1]` instead of `[1,0,1]`. [python_programs/next_palindrome.py:15](../python_programs/next_palindrome.py#L15)
- **Impact** The result skips the next palindrome at each all-nines rollover.
- **Correction** Build the rollover result with one fewer zero than the input length.

### PYDOC-44 · Low · Quality / Behavior and error handling · Confirmed · New

**A positive self-loop replaces the zero-length self path**

- **Expected** The shortest distance from a node to itself in a graph with no negative cycles is zero via the empty path. [python_programs/shortest_path_lengths.py:25](../python_programs/shortest_path_lengths.py#L25)
- **Observed** `shortest_path_lengths(1, {(0,0): 2})[0,0]` returns 2 because edge initialization overwrites the diagonal zero. [python_programs/shortest_path_lengths.py:6](../python_programs/shortest_path_lengths.py#L6)
- **Impact** Diagonal distances can be wrong on graphs with positive self-loops.
- **Correction** Keep the smaller of zero and the self-edge weight when initializing diagonal entries.

### PYDOC-45 · Low · Quality / Behavior and error handling · Confirmed · New

**Decreasing a queued priority leaves the heap out of order**

- **Expected** Dijkstra must process the smallest tentative distance first. [python_programs/shortest_path_length.py:52](../python_programs/shortest_path_length.py#L52)
- **Observed** Calling `insert_or_update` on heap entries with distances 3 and 5, lowering the second distance to 1, leaves the backing list ordered `[3,1]`. The current relaxation prevents true decreases on positive edges, so this is latent on that path. [python_programs/shortest_path_length.py:41](../python_programs/shortest_path_length.py#L41)
- **Impact** Fixing relaxation alone can expose processing in the wrong order.
- **Correction** Use heap operations that preserve priority order or insert new entries and discard stale ones.

### PYDOC-46 · Low · Quality / Behavior and error handling · Confirmed · New

**Zero-capacity knapsacks skip zero-weight items**

- **Expected** Return the maximum value of choices whose weight is at most capacity. The docstring permits any item fitting that limit. [python_programs/knapsack.py:24](../python_programs/knapsack.py#L24)
- **Observed** `knapsack(0, [(0,5)])` returns 0 instead of 5 because no zero-capacity states are evaluated. [python_programs/knapsack.py:9](../python_programs/knapsack.py#L9)
- **Impact** Free items vanish at zero capacity.
- **Correction** Evaluate the zero-capacity column along with positive capacities.

### PYDOC-47 · Low · Quality / Behavior and error handling · Confirmed · New

**Trial-division bounds overflow on large integers**

- **Expected** Factor positive Python integers. The contract gives no upper bound. [python_programs/get_factors.py:25](../python_programs/get_factors.py#L25)
- **Observed** `get_factors(2**1024)` raises `OverflowError` when exponentiation converts the input to a float to compute a bound. The input consists entirely of factors of two. [python_programs/get_factors.py:6](../python_programs/get_factors.py#L6)
- **Impact** An integer with small prime factors can fail before trial division begins.
- **Correction** Use an integer square-root bound.

### PYDOC-48 · Low · Quality / Behavior and error handling · Confirmed · New

**Repeated prime factors exhaust the recursion stack**

- **Expected** Return prime factors with multiplicity for positive Python integers. [python_programs/get_factors.py:25](../python_programs/get_factors.py#L25)
- **Observed** `get_factors(2**1000)` raises `RecursionError` under the default recursion limit as it recursively removes one factor of two per call. [python_programs/get_factors.py:8](../python_programs/get_factors.py#L8)
- **Impact** Compact inputs with many repeated factors can exhaust the call stack.
- **Correction** Accumulate successive factors in a loop.

### PYDOC-49 · Low · Quality / Behavior and error handling · Confirmed · New

**Repeated denominations are treated as distinct choices**

- **Expected** Count distinct ways using the given denomination values. The input description allows repeated values. [python_programs/possible_change.py:18](../python_programs/possible_change.py#L18)
- **Observed** The recurrence takes or excludes each list position independently. For `[1,1]` and total 1, either copy leads to the same solution. The missing empty-list case currently masks the duplicate count by raising. [python_programs/possible_change.py:9](../python_programs/possible_change.py#L9)
- **Impact** Fixing exhaustion alone would overcount inputs containing repeated denominations.
- **Correction** Deduplicate denominations before counting combinations.

### PYDOC-50 · Low · Quality / Behavior and error handling · Confirmed · New

**Topological sort returns a list that can repeat nodes**

- **Expected** Return an OrderedSet containing the input nodes. [python_programs/topological_ordering.py:20](../python_programs/topological_ordering.py#L20)
- **Observed** An isolated input node supplied twice produces two copies, and even a unique singleton produces a plain list. [python_programs/topological_ordering.py:2](../python_programs/topological_ordering.py#L2)
- **Impact** Callers cannot rely on uniqueness or ordered-set operations.
- **Correction** Use an ordered set or explicitly agree and document an ordered, deduplicated list contract.

### PYDOC-51 · Low · Documentation / Consistency with the code · Confirmed · New

**Levenshtein example uses undefined identifiers**

- **Expected** The example should pass the two strings described in the input section. [python_programs/levenshtein.py:21](../python_programs/levenshtein.py#L21)
- **Observed** Running the documented call verbatim raises `NameError` on `electron`. [python_programs/levenshtein.py:30](../python_programs/levenshtein.py#L30)
- **Impact** Readers cannot run the example as written, independently of the distance defect.
- **Correction** Quote the two string arguments.

### PYDOC-52 · Low · Documentation / Consistency with the code · Confirmed · New

**Bellman–Ford example omits multiline doctest prompts**

- **Expected** The prompt-marked example should be runnable as a single Python call. [python_programs/shortest_paths.py:36](../python_programs/shortest_paths.py#L36)
- **Observed** The dictionary lines and closing parenthesis lack `...` prompts. Test execution needed those prompts restored before parsing the call. [python_programs/shortest_paths.py:38](../python_programs/shortest_paths.py#L38)
- **Impact** The example cannot be consumed verbatim by standard doctest tooling.
- **Correction** Add continuation prompts to the multiline invocation.

### PYDOC-53 · Low · Documentation / Consistency with the code · Confirmed · New

**Prime enumeration is labeled as the Sieve of Eratosthenes**

- **Expected** The title names the Sieve of Eratosthenes. [python_programs/sieve.py:9](../python_programs/sieve.py#L9)
- **Observed** The program tests candidate remainders against an accumulated list. Even with its predicate repaired, it uses trial division rather than marking multiples. [python_programs/sieve.py:3](../python_programs/sieve.py#L3)
- **Impact** The example teaches a different algorithm from the one named.
- **Correction** Implement composite marking or update the title to describe the intended algorithm.

### PYDOC-54 · Low · Documentation / Consistency with the code · Confirmed · New

**Cycle-detection driver is described as a reversal driver**

- **Expected** The driver description says it tests reverse linked lists. [python_programs/detect_cycle_test.py:6](../python_programs/detect_cycle_test.py#L6)
- **Observed** The script imports and calls `detect_cycle` and reports whether cycles are detected. [python_programs/detect_cycle_test.py:1](../python_programs/detect_cycle_test.py#L1)
- **Impact** Readers looking for the reversal driver are directed to the wrong file.
- **Correction** Describe the driver as a linked-list cycle-detection demonstration.

## Coverage and limitations

- **Files** 50 in scope: 50 read in full, 0 sampled, 0 not read.
- **Sub-categories** 2 assessed, 0 not applicable, 0 not assessed.
- Reviewed all 40 algorithm modules, nine demonstration drivers and the shared `Node` helper. The helper has no embedded behavior specification. Driver descriptions were checked against what they invoke. Inline expected-output comments in the drivers were used as context.
- The specifications are standalone string literals that follow code in 49 modules. CPython exposes none of them as module or algorithm-function `__doc__`, so standard doctest discovery attempted zero examples in a checked module. The audit extracted the literals from the AST and ran all 35 prompt-marked examples directly, using a one-second subprocess limit per example. It restored the multiline prompts for the Bellman–Ford example. Comparisons used evaluated values where possible, so incidental dictionary and set ordering did not affect the result.
- Focused cases exercised valid inputs beyond the examples, including graph direction, repeated values, exact capacity, positive self-loops and termination. Source traces establish why the four timed cases repeat indefinitely under the stated conditions. The audit is based on source review and finite checks, with no exhaustive proof over unbounded input domains.
- The repository’s full pytest suite was not run. The available interpreter did not have pytest, and the CI command selects a separate corrected source tree that is absent from this checkout. The examples and focused checks executed the programs in scope directly with bytecode writes disabled. [Test configuration](../conftest.py#L4) · [CI command](../.github/workflows/ci.yml#L38)
- Interpreted input descriptions together with listed preconditions. This audit uses distinct start and destination pegs for Hanoi, and interprets the diagonal shortest path via an empty path of length zero. It treats exercise defects as active findings because the source documents expected behavior even where the implementation is part of a repair benchmark.

