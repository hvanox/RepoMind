# RepoMind

## What it is
RepoMind is a local-first onboarding agent for codebases. Paste a GitHub URL (or open the bundled Aurora sample) and it indexes the repository, then answers questions with file-and-line citations, maps the import graph, flags risky code, and writes an onboarding document.

## Who it is for
Developers joining an unfamiliar repository, maintainers onboarding contributors, and reviewers who need to understand a change before touching it. Students and solo builders are the first audience; the workflow is the same for a team.

## The one job
Answer "where is this, and how does it work?" in seconds, with evidence the reader can open.

## Product truth
- Indexing runs in the app process. The sample repository is bundled and works with no network and no API key.
- GitHub indexing fetches a tarball over HTTPS and keeps the index in memory. Nothing is written to a third-party service.
- The answer engine is retrieval-first. If an OpenAI-compatible key is configured it composes the final prose; otherwise a deterministic extractive agent produces the same cited answer.
- The sample repo, Aurora, is a small billing dashboard written to exercise the index. All numbers shown on the landing page are measured from it.

## Current release
Working local build, landing page, workspace, sample repository, README and a three-minute product walkthrough. No accounts, no billing, no database server.

## Product decisions
- Single user, local machine, desktop-first with a usable phone layout.
- English UI.
- The sample is the fastest path to value; a real GitHub URL is supported when the machine is online.
- Public repositories only. Private access needs a token and a permission model, which this release does not have.
