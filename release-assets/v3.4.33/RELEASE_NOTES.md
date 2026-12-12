# BCS Store 3.4.33

- Fixes the Apps page lagging, worst right after install or update: while sources are still loading, the Store redraws every 120ms, and that redraw used to re-check the entire list of components and sources from scratch every single time even when nothing about them had changed. Now it only re-checks what might actually have changed each tick; the full list is rebuilt only when the updater actually reports something new. This matters more than it used to now that BCS Store carries dozens of its own sources.
- Tapping the Apps or Tools tab again while already on it now jumps the list back to the top, instead of doing nothing. Switching tabs, or opening a page from one and going Back, is unaffected.
