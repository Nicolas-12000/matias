# SQL injection test, 2026-12-30

**Result: no injection found.** About 12,000 requests with sqlmap 1.10.12 against a local copy of the API (Docker, PostgreSQL 17, no burst limit), never against production.

## What was tested

Level 3 and risk 3, with the boolean, error, union, stacked and time-based techniques. The session was an administrator with the data policy accepted.

| Input | Requests that reached the database |
| --- | --- |
| Search text and page size of the public routines | Yes, for the text; a page size that is not a number is refused |
| Cursors of public routines and sync, encoded as the API expects | No: a changed cursor is refused |
| Cursor of the account list | No: it goes to the identity provider, here a local stand-in |
| Cursor of the coach changes | No: refused |
| Id in the path of a public routine | No: only a UUID is accepted |
| Names of a routine and of a personal exercise, through sync | Yes, stored as plain text |
| Name of a global exercise | Yes, stored as plain text |
| Display name and time zone of the profile | Yes, for the name |
| Coach invitation code | Almost none: the format is checked first |

As a control, the same command found the injection of a query made vulnerable on purpose in 5 seconds. The attacked tables were still there at the end, with the hostile names saved as text, and there was no 500.

## Limits

- Aurora DSQL was not tested. The queries are the same, but the database is not.
- Other text fields were not run through sqlmap: names of gyms and days, notes, notification subscriptions, and the invitation form of the administrator. They use the same parameterised queries, and `SqlInjectionTest` covers the storage of hostile text.

## Found on the way

The 256 KB limit read the size the client declares, so a body sent in chunks skipped it. The API now answers 411 to a body that does not declare its size. On AWS every body arrives whole and with its size, which was checked with a few harmless requests to the public API.
