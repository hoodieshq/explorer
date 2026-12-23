## Formatters

[formatSerdeIdl](<>) - formats a modern (0.30+) Anchor IDL into the shape used to construct an Anchor `Program`. It is an identity pass-through now: legacy (pre-0.30) IDLs are converted to Codama by the resolver and decode through `@explorer/idl-decode`, never through `new Program()`, so no legacy→modern conversion happens here anymore.

[formatDisplayIdl](<>) - formats IDL for human-readable display. It is an identity pass-through now: legacy (pre-0.30) IDLs are converted to Codama by the resolver (`normalizeAnchorIdl`) and render through the Codama formatter, so no legacy display conversion happens here anymore.

[formatReferenceSerdeIdl](<>) - reference implementation for the formatter. Used only to keep track of limitations of original implementation
