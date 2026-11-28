"""Database lifecycle and persistence boundary.

The initial scaffold loads committed seed JSON at startup. SQLite schema and
repositories are introduced in the backend data ticket.
"""


def initialize_database(*, reset: bool = False) -> None:
    """Initialize storage; implementation is owned by BE-10."""
    del reset
