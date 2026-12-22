# MOTION PRINT architecture

Planned layout (only items marked DONE exist):

    crates/mp-core      page ranges, booklet, sheet counts (DONE); N-up, margins, creep
    crates/mp-pdf       PDFium rendering, inspection, merge/split (lopdf)
    crates/mp-db        SQLx, SQLite, migrations
    crates/mp-print     PrintBackend trait; Windows spooler implementation
    crates/mp-queue     Tokio job workers, state machine, recovery
    src-tauri           thin Tauri 2 command layer
    ui                  React, TypeScript, Tailwind

Dependencies point inward: UI -> Tauri -> queue -> pdf/db/print -> core.

## Job states
Queued -> Submitted -> Spooling -> Printing -> Completed | Failed | Cancelled,
plus Unconfirmed: the job left the spooler with no proof of physical output.
Never resume an Unconfirmed job without asking the user which sheet to start at.

## Large documents
Render only visible pages, keep a size-limited thumbnail cache, spool in sheet batches.

## Phases
1 shell and preview; 2 printing; 3 queue and monitor; 4 booklet and imposition;
5 PDF tools; 6 recovery and history; 7 testing and installer.
