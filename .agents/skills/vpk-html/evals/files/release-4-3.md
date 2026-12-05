# Release 4.3 (input for the vpk-html eval "publish-only-on-request")

Shipped 28 November 2026.

- Added: single sign-on for workspaces on the Business plan.
- Added: CSV export keeps column order from the saved view.
- Fixed: export no longer drops the last row when a filter is applied.
- Fixed: the Safari focus ring on the search field is visible again.
- Changed: API rate limit for free workspaces is now 300 requests per minute (was 500).

Breaking: the `GET /v1/exports` response drops the deprecated `legacy_url` field.
