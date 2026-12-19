# Real replies

Saved from https://api.imcity.am on 2026-12-19 without signing in, so
`is_followed`, `is_going` and `has_user_emotion` are always false or 0. The
data is the server's seed data. Lists are trimmed to two rows, and place
detail's `working_times` and the gallery to two entries.

Added later on 2026-12-19, after the server changed:
- `place-reviews.json`: `/reviews/48/place`, trimmed to two reviews (both with photos).
- `place-items.hy.json`: `/places/48/items?limit=3`. Items now carry `place_section_id`, and the name is in `title`.
- `place-public.hy.json` was saved again: `/places/48` now has `category_id`, `category_name` and the sub-category fields. `working_times` is trimmed to two days.
