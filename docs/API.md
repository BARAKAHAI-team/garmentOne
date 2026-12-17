# Garments One HTTP API

Use the Express origin with the /api prefix. The local base is [http://localhost:4000/api](http://localhost:4000/api). Send JSON unless uploading an image. Protected routes require the Authorization header with a Bearer Supabase access token. Every /admin route requires an unblocked admin profile.

## Public and signed-in routes

| Method | Path | Result |
| --- | --- | --- |
| GET | /health | API process status |
| GET | /posts | Public cards, with items and total |
| GET | /posts/:slug | One visible article, Tiptap JSON body, SEO fields and three related cards at most |
| GET | /blog-topics | Categories and tags used on published posts |
| GET | /posts/:slug/comments | Approved comments, newest first |
| POST | /posts/:slug/comments | Signed-in reader submits name and message. Returns 201 and pending status. |
| GET | /journal/me | Signed-in profile with id, name, role, blocked |
| GET | /market-rates | Latest price per material and unit on or before today in IST |

Lists use page starting at 1 and limit from 1 to 48, default 12. The journal UI uses nine stories per page. Post filters include q (title, author or summary), kind (blog or news), category (slug) and tag (slug). For example, [news page 1](http://localhost:4000/api/posts?kind=news&page=1&limit=9). The status filter cannot override public visibility.

## Administrative routes

| Method | Path | Purpose |
| --- | --- | --- |
| GET, POST | /admin/posts | List all statuses, optionally filter by status, or create a post |
| GET, PUT, DELETE | /admin/posts/:id | Fetch, replace or delete by UUID |
| GET | /admin/blog-topics | List all categories and tags |
| POST | /admin/blog-categories, /admin/blog-tags | Add a name and unique slug |
| PUT, DELETE | /admin/blog-categories/:id, /admin/blog-tags/:id | Rename or delete an unused topic |
| GET, POST | /admin/market-rates | List rate history or create a daily entry |
| PUT, DELETE | /admin/market-rates/:id | Correct or remove a rate |
| GET | /admin/comments | List comments, optionally filtered by status |
| PATCH, DELETE | /admin/comments/:id | Set status to approved, rejected or pending, or remove the message |
| GET, POST | /admin/media | List uploaded assets with usage counts, or upload one file |
| DELETE | /admin/media/:id | Remove an unused image from Cloudinary and the database |

Submit the full article on create and update. Replace the category UUID with a real value from the topic endpoint when publishing. A draft may have a null category. An image must come from the media endpoint.

```json
{
  "title": "How to compare swatches",
  "slug": "how-to-compare-swatches",
  "kind": "blog",
  "author": "Editorial team",
  "excerpt": "Label samples before testing the finish.",
  "body": {
    "type": "doc",
    "content": [
      { "type": "paragraph", "content": [{ "type": "text", "text": "Start with two samples." }] }
    ]
  },
  "category_id": null,
  "tag_ids": [],
  "status": "draft",
  "publish_at": null,
  "featured": false,
  "comments_enabled": true,
  "cover_url": null,
  "cover_alt": "",
  "cover_caption": "",
  "cover_focus": "center",
  "seo_title": "",
  "seo_description": ""
}
```

- For PUT, add the integer version from the last GET. For DELETE send only the version, for example `{"version":1}`. An outdated version returns 409.
- Publishing requires a title, slug, author, category, summary and body text. Scheduled posts require a future ISO datetime with an offset. Published posts can keep their original publication instant. Use null for immediate publication.
- The editor supports paragraph, text, heading levels 2 and 3, orderedList, bulletList, listItem, hardBreak, blockquote and image nodes. Supported marks include bold, italic, strike, underline and HTTP or HTTPS links.
- Use multipart/form-data with a file field named image. A successful upload returns id, url, width, height, uses and deleting. Pass that URL as cover_url or the src of an image node. Image attributes include alt, title (caption) and size (small, column or wide).
- Rate submissions contain item, value (nonnegative INR amount to two decimal places), unit, rate_date (YYYY-MM-DD) and note. An empty note is valid.
- Comment submissions accept name and message only. Moderation accepts status only.

## Errors

Responses include an error message. Status codes cover invalid inputs (400), missing or expired credentials (401), insufficient access (403), missing or hidden records (404), duplicates or stale edits (409), oversized payloads (413), throttling (429) and provider failures (502 or 503). Successful creates return 201. Other successful requests return 200. The server does not send private provider credentials in its error responses.

## Extending the platform

The public health endpoint returns status, service, uptime and timestamp. It can respond before Supabase is configured.

For a new feature, add a service in `backend/src/services`, an HTTP controller in `backend/src/controllers` and any input schemas in `backend/src/validators`. Mount its router in `backend/src/routes/index.ts` alongside the health and Journal routers. Document its endpoints here and add tests for access and errors.
