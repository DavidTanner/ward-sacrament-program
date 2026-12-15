# Read and write the Public format

Needs: 03
Read: [storage.md](../docs/storage.md#public-file)

Two functions: document to column A chunks (plus blanks for leftover rows), and CSV text back to document.

Done when a round-trip test passes with quotes, commas, line breaks inside strings, and an emoji exactly on a chunk boundary, and a short document written over a longer one.
