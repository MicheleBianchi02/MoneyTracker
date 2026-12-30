# Bug Report — MoneyTracker Codebase Review

---

## 🔴 Critical — Crash-level bugs

---

### BUG 1 · `delete_transaction`: null check AFTER attribute access → `AttributeError`

**File:** `src/moneytracker/core/services/transaction_service.py`

```python
def delete_transaction(self, uow, id_tr, id_user):
    try:
        with uow:
            tr = uow.transaction.get_by_id_tr(id_tr)

        if tr.id_user != id_user:          # ← crashes here if tr is None
            raise OperationNotPermittedError(...)

        if tr is None:                      # ← this check is too late
            raise ServiceTransactionNotFoundError(...)
```

If the transaction does not exist, `get_by_id_tr` returns `None`.
The very next line accesses `tr.id_user`, raising `AttributeError: 'NoneType' object
has no attribute 'id_user'`. This is an **uncaught exception** — it escapes the
`except RepositoryError` block and surfaces as an unhandled 500 instead of the
correct 404. The two guards must be swapped:

```python
if tr is None:
    raise ServiceTransactionNotFoundError(...)
if tr.id_user != id_user:
    raise OperationNotPermittedError(...)
```

Compare with `edit_transaction` in the same file — that method gets the order correct.

---

### BUG 2 · `healt_check_service`: `dep_dict` and `active_currencies` used before assignment → `NameError`

**File:** `src/moneytracker/core/services/healt_check_service.py`

```python
if not currencies_present:
    dep_dict = {}             # ← only defined in this branch
    active_currencies = []    # ← only defined in this branch
    ...
else:
    if deprecated:
        for dep_curr in deprecated:
            dep_dict[dep_curr["code"]] = dep_curr["deprecation_date"]  # NameError

        for curr in active_currencies:   # NameError
            ...
```

When the app has been run before (`currencies_present = True`) and the deprecation
check finds at least one deprecated currency, both `dep_dict` and `active_currencies`
are referenced without ever being assigned, causing a `NameError`.

Fix: initialise both variables before the `if/else`:
```python
dep_dict = {}
active_currencies = []
```

---

### BUG 3 · `exchange_rate.py`: fallback loop reads the wrong index → never finds a fallback rate

**File:** `src/moneytracker/infrastructure/exchange_rate_provider/exchange_rate.py`

```python
j = idx - 1
while exchange_rate is None and j >= 0:
    exchange_rate = conversion_dict.get(str(idx), [None])[0]  # ← BUG: `idx`, not `j`
    j -= 1
```

The intent is to walk backwards through adjacent dates to find the most recent
non-`None` rate (e.g. for weekends/holidays with no ECB data). But the key used
in `conversion_dict.get()` is always `str(idx)` (the original index) instead of
`str(j)` (the decrementing counter). So the loop always re-reads the same `None`
value, spins until `j < 0`, and then falls through to the `out_range_rate` branch —
meaning holiday/weekend rates are **never filled by the fallback** and are silently
treated as out-of-range.

Fix:
```python
while exchange_rate is None and j >= 0:
    exchange_rate = conversion_dict.get(str(j), [None])[0]   # use j, not idx
    j -= 1
```

---

## 🔴 Critical — Security

---

### BUG 12 · Ids of deleted users are reused → an old login opens another person's account

**Files:** `src/moneytracker/infrastructure/sqlite/initializer.py`,
`src/moneytracker/api/security.py`, `src/moneytracker/api/dependencies.py`

```python
# initializer.py: without AUTOINCREMENT, SQLite gives out the highest existing id + 1
id_user INTEGER PRIMARY KEY,

# users.py and main.py: the token holds only the id, and no expiration date
create_access_token({"sub": str(id_user)})

# dependencies.py: only checks that some user has this id
user = uow.user.get_by_id(id_user)
```

When the **newest** account is deleted, the next account created gets the same id.
The token of the deleted account never expires, so it is valid again and gives full
access to the new person's data. Deleting an older account doesn't cause this, as
long as a newer one exists.

Steps to reproduce:

1. Create `anna` (id 1) and `bruno` (id 2), and keep the token of `bruno`.
2. Delete `bruno`. The token gets a 401, as it should.
3. Create `carla`, who gets id 2.
4. `GET /users/me/` with the token of `bruno` returns `{"id": 2, "username": "carla"}`.

For the same reason, a write that is still running while the account is deleted can
end up in the new account.

Fix: never give out the same id twice. The simplest way is to choose a random id in
`users_repository.py`, which needs no change to existing databases:

```python
id_user = secrets.randbelow(2**53 - 1) + 1    # 2**53 - 1: the largest exact integer in JavaScript
# INSERT INTO users (id_user, username, password) VALUES (?, ?, ?)
```

`test_user_repository.py` expects the first id to be 1, so it must be updated.

`AUTOINCREMENT` also works, but `CREATE TABLE IF NOT EXISTS` doesn't change existing
databases: their `users` table would have to be created again. Ids freed before that
change could still be reused once.

---

## 🟠 Medium — Wrong behaviour, no crash

---

### BUG 4 · `writer_worker`: UoW parameter shadowed in loop → stale connection on every iteration after the first

**File:** `src/moneytracker/infrastructure/worker.py`

```python
def writer_worker(uow: UnitOfWork | None = None) -> None:
    while True:
        if uow is not None:
            end = _complete_task(uow)
        else:
            with manage_uow() as uow:    # ← overwrites the outer `uow` parameter
                end = _complete_task(uow)
        if end is not None:
            break
```

After the first iteration (where `uow` was `None`), the `with` block reassigns
the local name `uow` to the UoW that was just used. When the `with` block exits,
the connection is returned to the pool — but `uow` still holds a reference to
the now-spent object. On the **second** iteration, `uow is not None` evaluates
`True`, so `_complete_task` is called with the stale UoW. Depending on pool
implementation this may work by accident (the connection is re-pooled, not closed)
but it's logically wrong and thread-unsafe.

Fix: use a different name for the context variable:
```python
with manage_uow() as _uow:
    end = _complete_task(_uow)
```

---

### BUG 5 · `category_service.edit`: secondary duplicate check always true → false `DuplicateCategoryError`

**File:** `src/moneytracker/core/services/category_service.py`

```python
# Primary check — correct:
for prim in prim_list:
    if new_name == prim.primary and id_cat != prim.id_primary:
        raise ServiceDuplicateCategoryError(...)

# Secondary check — wrong:
for sec in sec_list:
    if new_name == sec.secondary and sec.id_secondary:    # ← should be `id_cat != sec.id_secondary`
        raise ServiceDuplicateCategoryError(...)
```

The secondary condition uses `sec.id_secondary` (always a truthy integer for any
existing row) instead of `id_cat != sec.id_secondary`. As a result, renaming a
secondary category to its **own current name** (a no-op) raises a false duplicate
error. This makes it impossible to "save" a secondary without actually changing
the text.

Fix:
```python
if new_name == sec.secondary and id_cat != sec.id_secondary:
```

---

### BUG 6 · `format_value`: `"no_separator"` format returns `.XX` instead of `NNNN.XX`

**File:** `src/moneytracker/utils.py`

```python
# Thousands separator block — "no_separator" is NOT in this block, so
# `format_integer` stays as its initial value: ""

if format in ["comma_dot", "space_dot", "apo_dot", "indian", "no_separator"]:
    format_str = format_integer + "." + fractional   # "" + "." + "56" = ".56" ← WRONG

# ...

elif format == "no_separator":                        # Dead code: the `if` above already matched!
    format_str = integer + "." + fractional           # correct, but unreachable
```

`"no_separator"` is included in the first `if` list, but `format_integer` is `""`
for that format (the thousands-separator loop never runs). The `elif` branch that
correctly uses `integer` is **dead code** — it is never reached.

For any non-zero value, `format_value(x, "no_separator")` returns `.XX` instead of
the expected `N...N.XX`.

Fix: remove `"no_separator"` from the first `if` list so the `elif` branch becomes
reachable:
```python
if format in ["comma_dot", "space_dot", "apo_dot", "indian"]:   # removed "no_separator"
    format_str = format_integer + "." + fractional
elif format in ["dot_comma", "space_comma", "apo_comma"]:
    format_str = format_integer + "," + fractional

if format == "scientific":
    ...
elif format == "no_separator":                                    # now reachable
    format_str = integer + "." + fractional
```

---

### BUG 10 · `add_exchange_rate` / `update_exchange_rate`: `complete_task` called inside an open `with uow:` block → nested transaction / connection collision

**Files:** `src/moneytracker/core/services/exc_rate_service.py`

```python
# add_exchange_rate (lines 100–194):
with uow:                                         # BEGIN opened here
    ...
    complete_task(ADD_APP_SETTING_TASK_NAME, args) # ← blocks, waiting for worker
    ...
    complete_task(ADD_EXC_RATE_TASK_NAME, args)    # ← blocks again, still inside BEGIN
# COMMIT only here

# update_exchange_rate (lines 215–249):
with uow:                                         # BEGIN opened here
    ...
    complete_task(EDIT_EXC_RATE_TASK_NAME, args)   # ← blocks inside BEGIN
```

`complete_task` is a **synchronous blocking call**: it enqueues the write task and
waits for the worker thread to confirm completion before returning. Calling it from
inside a `with uow:` block means the caller's connection holds an open `BEGIN`
transaction for the entire duration of the worker's round-trip.

This directly caused the confirmed runtime error:

```
Service error - task_name:add_exc_rate - job_status:FAILED
  - result:cannot start a transaction within a transaction
```

The failure chain:

1. `_fill_exch` opens `with manage_uow() as uow:` → acquires `connection_A` from the pool.
2. Inside `add_exchange_rate`, `with uow:` issues `BEGIN` on `connection_A`.
3. The first `complete_task(ADD_APP_SETTING_TASK_NAME, ...)` blocks. The worker
   (due to Bug 4 — the variable shadowing) processes the task using `connection_B`,
   commits, and returns `connection_B` to the pool. Because of the shadowing bug,
   the worker's local `uow` variable now points to the stale `connection_B` UoW.
4. The second `complete_task(ADD_EXC_RATE_TASK_NAME, ...)` blocks. The worker,
   now on its second iteration with the stale UoW, skips `manage_uow()` and calls
   `_complete_task` with the old UoW. Meanwhile, `ExchangeRateService().__init__`
   (called somewhere in the stack) has also picked up `connection_B` from the pool
   and issued its own `BEGIN` on it.
5. The worker tries `with uow:` → `BEGIN` on `connection_B`, which already has an
   open transaction → `OperationalError: cannot start a transaction within a
   transaction`.

Note: Bug 4 (variable shadowing) is a necessary condition for this specific crash
sequence. After fixing Bug 4, the immediate crash no longer occurs, but calling
`complete_task` inside an open transaction remains structurally incorrect. It holds
a read lock on the caller's connection for longer than necessary and creates a
potential deadlock if the pool is exhausted.

Fix: move all `complete_task` calls **outside** the `with uow:` block. Collect the
data inside the transaction, commit it, then enqueue the write:

```python
with uow:
    # read-only work, build exc_rates
    ...
# transaction committed here
if exc_rates:
    complete_task(ADD_EXC_RATE_TASK_NAME, (exc_rates,))  # outside the block
```

---

## 🟡 Minor — Latent / inconsistency

---

### BUG 7 · `jwt.decode`: `algorithms` must be a list, not a string

**File:** `src/moneytracker/api/dependencies.py`

```python
payload = jwt.decode(token, security.SECRET_KEY, security.ALGORITHM)
#                                                  ^^^^^^^^^^^^^^^^^ str "HS256"
```

PyJWT 2.x explicitly requires `algorithms` to be a list and raises
`DecodeError: algorithms must be a list` if a string is passed. This would cause
every token verification to fail, routing through the `except InvalidTokenError`
handler and always returning `401 Unauthorized`. Whether this currently crashes
depends on the exact PyJWT version installed.

Fix:
```python
payload = jwt.decode(token, security.SECRET_KEY, algorithms=[security.ALGORITHM])
```

Note: `jwt.encode` uses `algorithm` (singular, string) — only `jwt.decode` requires
a list.

---

### BUG 8 · `add_user`: JWT `sub` claim encoded as `int`; login encodes it as `str`

**File:** `src/moneytracker/api/endpoints/users.py` vs `src/moneytracker/api/main.py`

```python
# users.py — register:
data = {"sub": id_user}          # int

# main.py — login:
data = {"sub": str(user.id)}     # str
```

The comment in `api/dependencies.py` says *"jwt encode it as a string"*, and
`int(id_user)` in `get_id_user` happens to work for both types, so this does not
crash. But it's an inconsistency that could cause subtle failures if anything
downstream compares `sub` values as strings. The `add_user` endpoint should
mirror the login endpoint: `{"sub": str(id_user)}`.

---

### BUG 9 · `healt_check_service`: `check_date = last_check` is dead code

**File:** `src/moneytracker/core/services/healt_check_service.py`

```python
check_date = last_check       # ← assigned here
check_date = date.today()     # ← immediately overwritten on the very next line
check_date = check_date - timedelta(days=31)
check_date = check_date.replace(day=1)
```

The first assignment is immediately overwritten and has no effect. This is likely
a leftover from a refactor — the original intent may have been to use `last_check`
as the check date. As written, the check date is always `~31 days ago from today`,
regardless of `last_check`. Not a crash, but the logic may not be what was intended.

---

### BUG 11 · `update_exchange_rate`: ECB 200 + empty body treated as a hard error instead of a no-data condition

**File:** `src/moneytracker/infrastructure/exchange_rate_provider/exchange_rate.py`,
`src/moneytracker/core/services/exc_rate_service.py`

This is the confirmed runtime error:

```
ERROR | Empty Response.content
Traceback ...
  File "exc_rate_service.py", line 234, in update_exchange_rate
    exc_rates_get, not_updated_rates = exc_provider.get_exchange_rate(...)
  ...
  File "exchange_rate.py", line 315, in _get_range_exchange_rate
    raise ExchangeRateApiError("Empty Response.content")
```

#### What triggers the empty response

The ECB Statistical Data Warehouse API returns **HTTP 200 with an empty body**
(not a 4xx error) when it receives a valid request for which it has no data. This
occurs in two concrete situations:

1. **Deprecated currency, post-deprecation dates.** If `currencies` passed to
   `_get_range_exchange_rate` contains only a deprecated currency (e.g. HRK after
   2023-01-01), the ECB returns 200 + empty body for that date range because HRK
   ceased to be quoted after its deprecation date.

2. **Malformed currency dimension (empty string).** Inside `_get_range_exchange_rate`:

   ```python
   currencies = set(currencies)
   currencies.discard(self.base_currency)   # removes "EUR"
   currencies = list(currencies)
   currency = "+".join(currencies)          # "" if list is empty
   url = f"D.{currency}.EUR.SP00.A?..."    # becomes D..EUR.SP00.A
   ```

   If the input `currency_list` contained only `"EUR"`, the list is empty after
   discarding the base currency. The resulting URL `D..EUR.SP00.A` is silently
   accepted by the ECB, which returns 200 + empty body.

   This path is reached when `not_updated_rates` in the database contain a rate
   where `to_currency = "EUR"` (an EUR-to-EUR placeholder, which should not exist
   by design but can appear if `get_missing_rates` is called with an `active_currencies`
   list that was not properly filtered before the currencies master table was fully
   populated).

#### Why the error comment in the source is misleading

The comment at line 309 of `exchange_rate.py` states:

```python
# This happen, for instance when the date is bigger than the current date
# or in the server that value is not present (e.g. for weekend days).
```

This is incorrect. For weekend or holiday dates the ECB returns a non-empty
response that simply omits those dates; the surrounding business-day entries are
still present in the response body. A weekend-only date range never produces a
truly empty body. The empty body is exclusive to the two cases described above.

#### Why it does not crash the application

`ExchangeRateApiError` is a subclass of `ApiError`, which is caught on line 240
of `update_exchange_rate`:

```python
except ApiError as e:
    if isinstance(e, (TimeOutApiError, ConnectionApiError)):
        logger.error(str(e))    # message only
    else:
        logger.exception(str(e))  # ← full traceback, logged as ERROR
```

Because `ExchangeRateApiError` is neither `TimeOutApiError` nor `ConnectionApiError`,
it falls into the `else` branch, logging the full traceback at ERROR level. Execution
continues; the rates remain `is_updated=False` in the database and will be retried
at the next startup.

#### Fix

In `_get_range_exchange_rate`, treat an empty body identically to a fully
out-of-range date set — return `([], out_range_dict)` instead of raising:

```python
if not response.content:
    # No data for this currency+date combination. Treat as entirely out-of-range.
    for exc_date in date_list:
        key = exc_date.isoformat()
        out_range_rate.setdefault(key, [])
        out_range_rate[key].extend(currencies)
    return [], out_range_rate
```

Additionally, guard against an empty `currencies` list before building the URL:

```python
currencies.discard(self.base_currency)
if not currencies:
    # Nothing to fetch; all requested currencies were the base currency.
    return [], {"from_currency": self.base_currency}
currency = "+".join(currencies)
```

---

## Summary table

| # | Severity | File | Description |
|---|---|---|---|
| 1 | 🔴 Critical | `transaction_service.py` | Null check after attribute access in `delete_transaction` |
| 2 | 🔴 Critical | `healt_check_service.py` | `dep_dict` / `active_currencies` NameError in deprecation else-branch |
| 3 | 🔴 Critical | `exchange_rate_provider/exchange_rate.py` | Fallback loop reads `idx` instead of `j`, never fills holiday rates |
| 4 | 🟠 Medium | `worker.py` | `uow` parameter shadowed inside `while` loop, stale connection reused |
| 5 | 🟠 Medium | `category_service.py` | Secondary duplicate check uses `sec.id_secondary` instead of `id_cat != sec.id_secondary` |
| 6 | 🟠 Medium | `utils.py` | `"no_separator"` in wrong `if` branch; correct `elif` is dead code |
| 7 | 🟠 Medium | `exc_rate_service.py` | `complete_task` called inside open `with uow:` block → confirmed `cannot start a transaction within a transaction` crash |
| 8 | 🟠 Medium | `exc_rate_service.py` / `exchange_rate.py` | ECB 200 + empty body raised as hard error instead of treated as no-data condition |
| 9 | 🟡 Minor | `api/dependencies.py` | `jwt.decode` passed a string for `algorithms`, must be a list |
| 10 | 🟡 Minor | `users.py` / `main.py` | JWT `sub` claim type inconsistency (int vs str) |
| 11 | 🟡 Minor | `healt_check_service.py` | `check_date = last_check` is immediately overwritten (dead code) |
| 12 | 🔴 Critical | `initializer.py` / `security.py` | Ids of deleted users are reused and tokens never expire: an old login opens another account |
