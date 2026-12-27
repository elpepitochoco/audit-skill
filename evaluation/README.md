# Evaluation protocol

The skill is judged on real repositories against a plain prompt, not on planted defects. The question is the one in [docs/VISION.md](../docs/VISION.md): does it bring back more useful findings, with no more noise, and enough of them to justify any extra cost?

## Contenders

On the same commit of the same repository, with the same scope:

1. **Plain prompt**: "Audit this repository on three themes: security, documentation and code quality. Write a report listing findings with an ID, theme, priority, location, observation and proposed fix."
2. **Current release**: the skill from `main`.
3. **Candidate**: the skill from the branch under test.

Each runs in its own copy of the repository, with an agent that has no context of the project or of the other runs, the same model and the same tools. No network and no installation, unless every contender gets them. Earlier reports in `audits/` are removed from every copy so that each run is a first audit.

## Measures

For each run:

- **Findings**: the number of distinct findings. One cause listed twice counts once.
- **Unique**: the findings no other contender found.
- **Tokens, cost and duration**, as the agent tool reports them, subagents included. Record uncached input, cached input and output separately: they are not billed at the same price.
- **Files read in full**, from the run's log when there is one, otherwise as the report states.
- **Noise**: on a sample, the share of findings the repository owner would not act on, including a documented choice reported as a defect. When the owner cannot review, mark only what can be checked: a finding contradicted by the code, or a deliberate choice of the project's references reported as a gap.
- **Misses**: serious findings of one contender that another missed, checked in the code.

One run per contender is an order of magnitude, not a measurement. Repeat a run before drawing a conclusion from a small difference.

## Recording

Keep the reports outside this repository when the audited code is private, and never copy vulnerability details of a private project into [results.md](results.md): record the figures, the kinds of findings and what they show about the skill.
