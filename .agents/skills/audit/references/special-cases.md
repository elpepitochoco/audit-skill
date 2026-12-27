# Special cases

## Supplied criteria only

When the user asks to audit only against their criteria, every finding cites one supplied criterion and shows how the target breaks it, or, as To verify, what evidence is missing. The project's references still decide whether a finding is a Gap or a Choice to revisit; nothing outside the supplied criteria is reported as a finding, but a serious problem seen on the way is mentioned in Coverage and limitations and in chat.

## Conflicting references

When two references cannot both be met for the same case, report the contradiction itself as a **Documentation / Consistency with the code** finding, and apply the one the user supplied, then the more specific or more recent one. Say which one you applied.

## Target not found

If the named target is neither in the repository nor in the conversation, write the report with no findings, say in Scope and in Coverage and limitations that nothing was assessed, and ask for its location in chat.

## Folder outside Git

Use the target folder as the report root, write "outside Git" in **Branch / commit**, and skip the Git history checks, saying so in Coverage and limitations.

## A check that cannot run

When a command, a tool or a test cannot run (missing dependency, no network, unsafe to run), record what it would have checked and why it did not run, and examine the same point by reading where possible. Never present an unrun check as passed.
