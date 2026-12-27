# MoneyTracker — Backend Architecture

## Table of Contents

1. [Overview](#1-overview)
2. [Project Layout](#2-project-layout)
3. [Layered Architecture](#3-layered-architecture)
4. [SQLite and the Concurrency Problem](#4-sqlite-and-the-concurrency-problem)
5. [Connection Pool](#5-connection-pool)
6. [Unit of Work](#6-unit-of-work)
7. [Repositories](#7-repositories)
8. [The Write Worker and the Job Manager](#8-the-write-worker-and-the-job-manager)
9. [Service Layer](#9-service-layer)
10. [API Layer](#10-api-layer)
11. [Exchange Rate Pipeline](#11-exchange-rate-pipeline)
12. [Application Configuration and Data Paths](#12-application-configuration-and-data-paths)
13. [Startup Sequence](#13-startup-sequence)

---

## 1. Overview

MoneyTracker is a local-first personal finance application. The backend is an HTTP
REST API built with FastAPI and Uvicorn, backed by a single SQLite database file.
There is no remote server: the API process runs on the user's own machine and is
consumed either by the integrated terminal UI (TUI) or by any HTTP client.

Because the application is local and single-user-per-installation in practice, the
architecture prioritises simplicity and correctness over horizontal scalability.
The dominant design constraint is **SQLite's write serialisation requirement**,
which shapes every concurrency decision in the codebase.

---

## 2. Project Layout

```
src/moneytracker/
├── api/                        # HTTP layer (FastAPI routers, auth, dependencies)
│   ├── endpoints/              # One router module per resource
│   ├── dependencies.py         # FastAPI dependency injection (auth token -> id_user)
│   ├── main.py                 # Application entry point, CLI parsing, server startup
│   └── security.py             # JWT creation and secret key management
│
├── core/
│   ├── domain/                 # Pure data models (Pydantic). No I/O.
│   ├── exceptions.py           # Exception hierarchy (domain -> service -> HTTP)
│   └── services/               # Business logic. Orchestrates repos via UoW.
│
├── infrastructure/
│   ├── sqlite/
│   │   ├── initialize_database.py   # Schema creation and migrations
│   │   ├── unit_of_work.py          # Transaction boundary management
│   │   └── repositories/            # One repository class per aggregate root
│   ├── exchange_rate_provider/      # ECB API client
│   ├── connection_pool.py           # SQLite connection pool
│   ├── dependencies.py              # get_uow / manage_uow helpers
│   ├── job_manager.py               # Synchronous completion of queued write tasks
│   ├── task_queue.py                # Thread-safe FIFO queue for write tasks
│   └── worker.py                    # Background thread that drains the write queue
│
├── tui/                        # Rich-based terminal UI
├── default_settings.py         # Seed values for user settings
├── startup.py                  # Post-server-start background tasks
└── utils.py                    # Number formatting utilities
```

---

## 3. Layered Architecture

The codebase follows a classic layered architecture with strict upward dependency
flow:

```
HTTP Request
     |
     v
+--------------------------------------+
|  API Layer (FastAPI routers)         |  Parses HTTP, validates input,
|  src/moneytracker/api/               |  maps service exceptions to HTTP codes.
+------------------+-------------------+
                   |  calls
                   v
+--------------------------------------+
|  Service Layer                       |  Business rules, validation,
|  src/moneytracker/core/services/     |  orchestration of reads and writes.
+------------------+-------------------+
                   |  calls
                   v
+--------------------------------------+
|  Unit of Work + Repositories         |  Database access. All SQL lives here.
|  src/moneytracker/infrastructure/    |  UoW groups repos under one transaction.
+------------------+-------------------+
                   |  uses
                   v
+--------------------------------------+
|  SQLite (via connection pool)        |
+--------------------------------------+
```

Domain models (`core/domain/`) are plain Pydantic classes used as data transfer
objects across all layers. They carry no database logic and no business methods.

Exceptions are defined in `core/exceptions.py` in two families:

- **Repository exceptions** (`RepositoryError`, `DuplicateEntityError`, ...): raised
  by repositories when the database reports a constraint violation or an unexpected
  error.
- **Service exceptions** (`ServiceError`, `ServiceUserNotFoundError`, ...): raised by
  services to express business-level failures. The API layer maps these to
  appropriate HTTP status codes (404, 403, 409, 500).

This two-tier exception system keeps SQLite-specific errors from leaking into the
HTTP layer.

---

## 4. SQLite and the Concurrency Problem

SQLite serialises all writes: at any point in time, at most one write transaction
may be open on the database file. When a second connection attempts to write while
a write transaction is active, it receives `SQLITE_BUSY` and must wait or retry.

FastAPI is an ASGI framework that runs request handlers concurrently via an
asyncio event loop (or, for synchronous route functions, in a thread pool). This
means that multiple requests can be in-flight simultaneously, and each needs
database access.

For **reads**, concurrent access is safe under SQLite's Write-Ahead Logging (WAL)
mode: readers do not block writers and writers do not block readers. Multiple
`SELECT` operations from different connections can proceed in parallel without
conflict.

For **writes**, the situation is more complex. If two request handlers both attempt
to begin a write transaction simultaneously, one of them will receive `SQLITE_BUSY`.
While SQLite's busy timeout can retry for a period, a naive approach leads to:

- Unpredictable latency spikes under even mild concurrent load.
- Potential transaction ordering issues when multiple writes depend on the result
  of a preceding read that was itself part of a transaction.

The architecture resolves this with a **single-threaded write serialiser**: all
database mutations are handed off to a dedicated background thread (the _write
worker_) through a thread-safe queue. At any moment, exactly one write transaction
is in flight, eliminating `SQLITE_BUSY` errors entirely for writes and making the
serialisation order explicit and predictable.

### WAL Mode

The database is opened in WAL mode (`PRAGMA journal_mode = WAL`). This is
important because the write worker and the request-handling threads need to coexist:
reader threads (request handlers performing `SELECT` queries) must not be blocked
by the writer thread's active transaction, and vice versa. WAL mode provides this
guarantee.

---

## 5. Connection Pool

**File:** `src/moneytracker/infrastructure/connection_pool.py`

SQLite connections are not thread-safe by default and are relatively expensive to
open. A connection pool maintains a fixed set of pre-opened connections and lends
them to callers for the duration of a single request or task.

Key characteristics:

- Each connection is opened with `check_same_thread=False` so that a connection
  obtained in one thread (e.g. by FastAPI's dependency injection) can be used in
  the same thread without the default per-thread check raising an error. Thread
  safety is enforced at a higher level by the single-writer design.
- WAL mode and foreign key enforcement are configured at connection-open time.
- A `managed_connection()` context manager returns a connection on entry and
  releases it back to the pool on exit, even in the presence of exceptions.

The pool is a module-level singleton (`connection_pool`) initialised at startup
with the resolved database path. Both the FastAPI dependency (`get_uow`) and the
worker's `manage_uow` import and use this singleton.

---

## 6. Unit of Work

**File:** `src/moneytracker/infrastructure/sqlite/unit_of_work.py`

The Unit of Work (UoW) pattern provides a single object that:

1. Holds one database connection for the duration of a logical operation.
2. Exposes all repository instances (one per aggregate root) that share that
   connection.
3. Manages the transaction boundary: it issues `BEGIN` on entry and either
   `COMMIT` or `ROLLBACK` on exit, depending on whether an exception was raised.

```python
class UnitOfWork:
    def __enter__(self):
        self._connection.execute("BEGIN")
        return self

    def __exit__(self, exc_type, exc_val, traceback):
        if not exc_val:
            self.commit()
        else:
            self.rollback()
        return False   # exceptions are always propagated
```

Usage pattern in service methods:

```python
with uow:
    result = uow.transaction.get(...)  # read within the transaction
# uow.__exit__ commits here
```

If any repository method raises an exception inside the `with` block, `__exit__`
calls `rollback()` and re-raises the exception. This guarantees that partial
writes are never committed: the database remains consistent even if a multi-step
operation fails halfway through.

The UoW does not open a connection itself. It receives an already-open connection
from the pool via the dependency injection helpers (`get_uow` for FastAPI,
`manage_uow` for non-request contexts such as the worker thread).

### Why the transaction is begun manually

Python's `sqlite3` module, when `isolation_level` is not `None` (the default),
auto-issues `BEGIN` before DML statements and commits before DDL or
`connection.commit()`. This auto-commit behaviour is difficult to control precisely
and can interfere with the explicit transaction management required here. The pool
opens connections with `isolation_level = None` (autocommit mode) so that the
application has full control: every transaction is begun and ended explicitly
through the UoW.

---

## 7. Repositories

**Directory:** `src/moneytracker/infrastructure/sqlite/repositories/`

Each repository encapsulates all SQL for one aggregate root:

| Repository | Aggregate |
|---|---|
| `UserRepository` | Users |
| `CategoryRepository` | Categories (primary and secondary) |
| `TransactionRepository` | Transactions, including currency conversion |
| `UserSettingRepository` | Per-user settings and currencies |
| `AppSettingRepository` | Application-wide settings and currency master data |
| `ExchangeRateRepository` | Exchange rates |

Repositories receive a `sqlite3.Connection` at construction time. They do not
manage transactions themselves — that responsibility belongs to the UoW. This
separation means that several repository calls can be grouped within a single
`BEGIN / COMMIT` block simply by calling them on repositories obtained from the
same UoW instance.

Repositories raise typed exceptions from `core/exceptions.py` (e.g.
`DuplicateEntityError` for `UNIQUE` constraint violations, `ForeignKeyError` for
`FOREIGN KEY` violations). The mapping from `sqlite3.IntegrityError` error codes
to typed exceptions is done inside each repository, keeping the service layer free
of SQLite-specific details.

---

## 8. The Write Worker and the Job Manager

**Files:** `src/moneytracker/infrastructure/worker.py`,
`src/moneytracker/infrastructure/job_manager.py`,
`src/moneytracker/infrastructure/task_queue.py`

### Motivation

As established in section 4, all database writes must be serialised. The mechanism
chosen is a dedicated background thread — the _write worker_ — that drains a FIFO
queue of write tasks one at a time.

This design has several advantages over alternatives such as a global write lock
or an async queue:

- **No lock contention in request handlers**: a service method enqueues the write
  and waits for confirmation without holding any application-level lock.
- **Explicit ordering**: tasks are processed in the exact order they were enqueued,
  which is important for operations that have logical dependencies (e.g. inserting
  exchange rates before the transaction that references them).
- **Isolation from I/O wait**: the worker thread has its own connection obtained
  from the pool. It does not share a connection or a transaction with any request
  handler, so a slow write on the worker side does not interfere with reads on
  request handler connections.

### Task Queue

`task_queue.py` wraps Python's `queue.Queue` (a thread-safe FIFO) with two
functions:

- `add_task(task_name, job_id, args)` — places a tuple on the queue.
- `get_task()` — blocks until a tuple is available and returns it.

Each task is identified by a `task_name` string constant (defined in `worker.py`,
e.g. `ADD_TR_TASK_NAME = "add_transaction"`) and a unique `job_id` UUID. The
`args` tuple carries the data the worker needs to perform the operation.

### Job Manager

`job_manager.py` tracks the status of each job by `job_id` in a shared dictionary:

```
job_id  ->  { "status": PENDING | COMPLETED | FAILED, "result": ... }
```

`complete_task(task_name, args, timeout)` is the function called by service
methods. It:

1. Generates a `job_id`.
2. Sets the initial status to `PENDING`.
3. Calls `add_task` to enqueue the work.
4. **Blocks** until the job's status transitions to `COMPLETED` or `FAILED`
   (polling with a configurable timeout).
5. Raises an exception if the job failed or timed out.
6. Returns (with the result, if any) on success.

This synchronous-wait design means that from the perspective of a service method,
calling `complete_task` feels like a synchronous database write: it returns only
when the write has been durably committed (or has failed). The caller does not need
to reason about asynchronous state.

### The Worker Thread

`writer_worker` is launched as a `threading.Thread` at application startup. It
runs an infinite loop:

```python
while True:
    task_name, job_id, args = get_task()   # blocks until work arrives
    # dispatch to the correct handler based on task_name
    ...
    update_status(job_id, COMPLETED_CODE)  # unblocks the waiting service
```

Each iteration acquires a fresh connection from the pool via `manage_uow()`,
performs the write within a UoW transaction, and releases the connection. Because
only one iteration runs at a time and `get_task()` blocks, the worker is the sole
source of write transactions at any moment.

A special `END_WORKER_TASK_NAME` task causes the loop to exit cleanly. It is
enqueued by `end_worker()`, which is called during application shutdown to allow
any in-flight write to complete before the process terminates.

### Why one job at a time is sufficient

The application is designed for personal use on a single machine. Even with
multiple concurrent HTTP requests (e.g. from a TUI and a second client), the
write throughput required is very low. The latency added by the queue (typically
sub-millisecond on a local machine with WAL mode) is imperceptible to the user.
The simplicity gained — no lock management, no retry logic, no partial-write
rollback coordination between threads — outweighs any throughput cost at this
scale.

---

## 9. Service Layer

**Directory:** `src/moneytracker/core/services/`

Service classes contain all business logic. They are instantiated once per module
at import time (they are stateless) and their methods are called by the API layer.

Each service method follows one of two patterns:

**Read path** (no worker involved):

```
service.get_something(uow, ...)
  -> with uow:
       return uow.some_repo.get(...)
     # commit on __exit__ (harmless for reads, but consistent)
```

**Write path** (goes through the worker):

```
service.add_something(uow, ...)
  -> with uow:
       # 1. Validate: read from repos to check preconditions
       id = uow.some_repo.get_id(...)
     # uow commits the read-only checks
  -> complete_task(TASK_NAME, args)
       # 2. Enqueue: hand args to the worker
       # 3. Block until worker commits the write
```

The split between the validation phase (which uses the caller's UoW and connection)
and the write phase (which uses the worker's own connection) is deliberate.
Validation reads are performed under a transaction so that they form a consistent
snapshot. Once validation passes, the service releases that transaction and enqueues
the write. The worker then performs the write atomically under its own transaction.

This means there is a window between validation and write during which the database
state could change (e.g. a duplicate could be inserted by another request). This is
handled at the SQLite level with `ON CONFLICT DO UPDATE` or `UNIQUE` constraints,
and at the service level by treating worker failures (which propagate back through
`complete_task`) as definitive errors.

---

## 10. API Layer

**Directory:** `src/moneytracker/api/`

### FastAPI and synchronous handlers

All route handlers are defined as regular synchronous functions (not `async def`).
FastAPI runs synchronous route handlers in a thread pool executor, which is correct
for blocking I/O such as SQLite access. Using `async def` for routes that perform
blocking database calls would block the asyncio event loop and reduce throughput.

### Dependency Injection

FastAPI's `Depends` mechanism is used for two purposes:

**Authentication** (`api/dependencies.py` — `get_id_user`):

Every protected endpoint declares `id_user: int = Depends(get_id_user)`. This
dependency decodes and validates the JWT Bearer token from the `Authorization`
header, looks up the user in the database to confirm the account still exists,
and returns the numeric user ID. If the token is absent, invalid, or refers to a
deleted user, `UnauthorizedException` (HTTP 401) is raised before the route
handler is entered.

**Unit of Work** (`infrastructure/dependencies.py` — `get_uow`):

```python
def get_uow() -> UnitOfWork:
    with connection_pool.managed_connection() as connection:
        uow = UnitOfWork(connection)
        yield uow
```

This generator dependency acquires a connection from the pool, wraps it in a UoW,
yields it into the route handler, and releases it back to the pool after the
response is sent. The `yield` pattern ensures the connection is always released,
even if the handler raises an exception.

### Authentication

Authentication uses JWT (JSON Web Tokens) with the HS256 algorithm. The secret key
is not hardcoded: it is generated once on first startup using
`secrets.token_hex(32)` (256 bits of cryptographic randomness), stored in the JSON
configuration file under `~/.config/MoneyTracker/`, and loaded on every subsequent
startup. Each installation therefore has a unique signing key.

Tokens carry a `sub` claim containing the user's numeric ID. They are issued at
login and on account creation. Token expiry is controlled by
`ACCESS_TOKEN_EXPIRE_MINUTES` in `security.py`.

---

## 11. Exchange Rate Pipeline

Exchange rates are sourced from the European Central Bank (ECB) Statistical Data
Warehouse API. All rates are expressed relative to EUR as the base currency (i.e.
the stored rate for USD on a given date is the EUR/USD rate).

### Fetching and storage

The `ExchangeRateProvider` class in
`infrastructure/exchange_rate_provider/exchange_rate.py` handles all HTTP
communication with the ECB API. It requests a date range rather than individual
dates, which reduces the number of API round-trips when multiple dates are needed
simultaneously.

Weekend and public holiday rates are not published by the ECB. The provider fills
these gaps by using the rate of the most recent available trading day (i.e. Friday
rates are used for the following weekend). This is handled by the index-walking
logic inside `_get_range_exchange_rate`.

Once fetched, rates are stored in the local SQLite database by the write worker,
so that subsequent requests for the same date range do not require a network call.

### Lazy fetching

Exchange rates are not pre-fetched for all dates at startup. Instead, they are
fetched on demand: when a service method requires a rate that is not present in the
database, it calls `ExchangeRateService.get_missing_rates()`, which identifies the
absent dates, fetches them from the ECB, and enqueues them for storage via the
worker. This lazy approach avoids fetching rates for dates that no transaction
references.

### Currency deprecation checks

Some currencies tracked by the ECB are deprecated over time (e.g. the Croatian
Kuna, HRK, was replaced by the Euro in January 2023). The `check_deprecated`
function in `healt_check_service.py` runs at startup and periodically (controlled
by `DAY_DELTA_DEPRECATION_CHECK`, currently 120 days) to:

1. Query the ECB for any currencies that have stopped being reported since the last
   check.
2. Mark deprecated currencies in the local currency master table
   (`is_active = False`, `deprecation_date` set).
3. Remove exchange rates stored past a currency's deprecation date.
4. Flag any user transactions recorded in a deprecated currency after its
   deprecation date for review.

### The `is_valid` flag

Many read endpoints return an `is_valid` boolean alongside their data. This flag
indicates whether all exchange rates used in the response were up-to-date at the
time of the query. A rate is considered up-to-date if it was fetched from the ECB
within the last day. If any rate used in a currency conversion was stale (stored
from an older fetch), `is_valid` is `False`. The TUI uses this flag to display a
visual indicator to the user.

---

## 12. Application Configuration and Data Paths

**File:** `src/moneytracker/core/services/app_config.py`

The application follows the XDG Base Directory Specification via the `platformdirs`
library. All user data is stored outside the installation directory, which makes
the application safe to update or relocate without touching user data.

| Purpose | Path |
|---|---|
| SQLite database | `~/.local/share/MoneyTracker/<username>/moneytracker.db` |
| Server configuration JSON | `~/.config/MoneyTracker/<username>/server_settings.json` |
| Log files | `~/.local/state/MoneyTracker/<username>/` |

The server configuration JSON stores the server's host, port, log level, TUI mode
flag, and the JWT secret key. It is created on first run with `null` values for all
optional fields, which are then overridden by command-line arguments or default
values at startup.

`AppConfig` is a module-level singleton instantiated at import time. It resolves
all paths once and exposes them as properties. Every component that needs a file
path imports and uses this singleton rather than constructing paths independently.

---

## 13. Startup Sequence

When the application is launched (via `src/moneytracker/api/main.py`), the
following steps occur in order:

1. **Argument parsing** — the `--terminal` / `--server` flag is read to determine
   whether to start the TUI or run in headless server mode.

2. **Path resolution** — `AppConfig` resolves all XDG-compliant paths for the
   current user.

3. **Database initialisation** — `initialize_database()` connects to the SQLite
   file, enables WAL mode and foreign key enforcement, and creates any missing
   tables or applies pending schema changes.

4. **Connection pool creation** — the pool is initialised with the resolved
   database path and opens its initial set of connections.

5. **Uvicorn server startup** — the FastAPI application is handed to Uvicorn. The
   `@app.on_event("startup")` hook fires after the server is ready to accept
   connections.

6. **Background tasks (startup hook)**:

   a. The write worker thread is started (`threading.Thread(target=writer_worker)`).

   b. The exchange rate background fetch (`_fill_exch`) is started in a separate
      thread. This task checks whether recent exchange rates are present in the
      database and fetches any that are missing, ensuring that currency conversions
      work immediately after startup without waiting for the first user request.

   c. The currency deprecation check (`check_deprecated`) runs in the same
      background thread after the rate fetch completes.

7. **TUI launch** (if `--terminal`) — the Rich-based terminal UI is started. The HTTP 
    server is not launched in this case.

On shutdown (SIGINT or SIGTERM), the `end_worker()` function enqueues the sentinel
task that causes the worker thread to exit after completing any in-flight write,
preventing database corruption from abrupt thread termination.
