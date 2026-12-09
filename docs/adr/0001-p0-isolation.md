# ADR 0001: P0 Uses an Application-Owned DSH Profile

## Status

Accepted.

## Context

The existing `~/.dsh` installation contains user credentials, plugins, sessions
and memory. CoreAgent needs an independent runtime but still needs to inherit
DSH's proven agent loop and MCP support.

## Decision

CoreAgent ships its own resolved DSH package and creates an application-owned
profile. Development uses `CoreAgent-Dev`; packaged builds use a separate
`CoreAgent` data directory. The normal profile composes official DSH bundles
with a small local CoreAgent bundle. An independent safe profile loads only the
official base and web bundles when compatibility or extensions fail.

## Consequences

- Existing DSH control files can be hashed before and after startup.
- CoreAgent can update its runtime independently.
- The P0 installer must package the local bundle with the desktop application.
- Extensions from the user DSH home are intentionally absent.
- Development and packaged credentials never share the same Home.
- Safe mode remains available when the CoreAgent extension contract changes.
