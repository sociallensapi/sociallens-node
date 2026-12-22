# SocialLens Cookbook

Task-focused recipes for the SocialLens API: public social media data from 17 networks
as clean JSON. Every recipe shows curl, Python, and Node, and nothing here needs a login
to any social account. Public data only.

- Base URL: `https://api.sociallens.dev/v1`
- Auth: send your key as `Authorization: Bearer sk_live_...`
- Free: a new key starts with 250 free reads, no card. 1 credit per delivered read.
  Errors are never charged. `ping` is free. `emails` costs 2. `profiles` is charged per
  profile returned.
- Get a key: https://sociallens.dev/register   Docs: https://sociallens.dev/docs

## Install the SDK

```bash
pip install sociallens          # Python 3.8+
npm install sociallens          # Node 18+
```

```python
from sociallens import SocialLens
client = SocialLens("sk_live_...")   # or set SOCIALLENS_API_KEY and call SocialLens()
```

```js
import { SocialLens } from 'sociallens';
const client = new SocialLens('sk_live_...'); // or set SOCIALLENS_API_KEY and new SocialLens()
```

A handle works with or without the `@`. On Reddit it is the subreddit name. Facebook and
LinkedIn also accept a full profile URL.

---

## 1. Verify your key and see remaining credits (free)

```bash
curl -s https://api.sociallens.dev/v1/ping -H "Authorization: Bearer $SOCIALLENS_API_KEY"
```
```python
print(client.ping())
```
```js
console.log(await client.ping());
```

## 2. Get an exact follower count

The flagship read. `is_exact` tells you whether the number is the precise count or a
rounded public figure.

```bash
curl -s "https://api.sociallens.dev/v1/profile?platform=instagram&username=nasa" \
  -H "Authorization: Bearer $SOCIALLENS_API_KEY"
```
```python
p = client.profile("instagram", "nasa")
print(p["followers"], p["is_exact"])
```
```js
const p = await client.profile('instagram', 'nasa');
console.log(p.followers, p.is_exact);
```

## 3. Check one creator on several networks

One request format for every network, so a loop is all you need.

```python
for net in ["instagram", "tiktok", "youtube", "x"]:
    p = client.profile(net, "mrbeast")
    print(net, p["followers"])
```
```js
for (const net of ['instagram', 'tiktok', 'youtube', 'x']) {
  const p = await client.profile(net, 'mrbeast');
  console.log(net, p.followers);
}
```

## 4. Pull up to 25 profiles in one call

Use `profiles` for a leaderboard or a watchlist. Charged per profile returned.
Networks: TikTok, Instagram, YouTube, X, Facebook, Threads, Pinterest.

```bash
curl -s https://api.sociallens.dev/v1/profiles \
  -H "Authorization: Bearer $SOCIALLENS_API_KEY" -H "Content-Type: application/json" \
  -d '{"platform":"instagram","usernames":["nasa","natgeo","nike"]}'
```
```python
batch = client.profiles("instagram", ["nasa", "natgeo", "nike"])
for item in batch["results"]:
    print(item["status"], item.get("username"), item.get("followers"))
```
```js
const batch = await client.profiles('instagram', ['nasa', 'natgeo', 'nike']);
for (const item of batch.results) console.log(item.status, item.username, item.followers);
```

## 5. Recent posts and their engagement

```python
page = client.profile_posts("youtube", "mkbhd", limit=5)
for post in page["posts"]:
    print(post["published_at"], post["likes"], post["views"])
```
```js
const page = await client.profilePosts('youtube', 'mkbhd', { limit: 5 });
for (const post of page.posts) console.log(post.published_at, post.likes, post.views);
```

## 6. Metrics for a single post or video

```python
post = client.post("tiktok", "https://www.tiktok.com/@tiktok/video/7106594312292453675")
print(post["likes"], post["views"], post["comments"])
```
```js
const post = await client.post('tiktok', 'https://www.tiktok.com/@tiktok/video/7106594312292453675');
console.log(post.likes, post.views, post.comments);
```

## 7. Read the comments on a post

Networks: TikTok, Instagram, YouTube, Facebook, Reddit.

```python
c = client.post_comments("youtube", "https://www.youtube.com/watch?v=VIDEO_ID", limit=20)
```
```js
const c = await client.postComments('youtube', 'https://www.youtube.com/watch?v=VIDEO_ID', { limit: 20 });
```

## 8. Search for creators or videos in a niche

`type="users"` is the default. Use `type="videos"` for video search.

```python
users  = client.search("tiktok", "coffee")
videos = client.search("youtube", "espresso review", type="videos")
```
```js
const users  = await client.search('tiktok', 'coffee');
const videos = await client.search('youtube', 'espresso review', { type: 'videos' });
```

## 9. Transcribe a video (for AI and content analysis)

Networks: YouTube, TikTok, Instagram, X, Reddit, Facebook, Rumble.

```python
t = client.post_transcript("youtube", "https://www.youtube.com/watch?v=VIDEO_ID")
print(t["text"][:500])
```
```js
const t = await client.postTranscript('youtube', 'https://www.youtube.com/watch?v=VIDEO_ID');
console.log(t.text.slice(0, 500));
```

## 10. Find a creator's public contact email (2 credits)

Returns the public business email a profile chooses to display. Networks:
Instagram, TikTok, YouTube, X, Facebook.

```python
print(client.emails("instagram", "somebrand"))
```
```js
console.log(await client.emails('instagram', 'somebrand'));
```

## 11. Audience demographics (TikTok)

```python
print(client.demographics("tiktok", "charlidamelio"))
```
```js
console.log(await client.demographics('tiktok', 'charlidamelio'));
```

## 12. Search a platform's public ad library

Networks: Facebook, LinkedIn, TikTok, Google. Filter Facebook by market with a two
letter country code.

```python
ads = client.ads_search("facebook", "nike", country="US")
print(ads["count"], "ads found")
```
```js
const ads = await client.adsSearch('facebook', 'nike', { country: 'US' });
console.log(ads.count, 'ads found');
```

## 13. Let an AI assistant answer social questions (MCP)

Install the MCP server once and your assistant pulls real numbers instead of guessing.
Claude Desktop (Settings, Developer, Edit Config) or Cursor (`~/.cursor/mcp.json`):

```json
{
  "mcpServers": {
    "sociallens": {
      "command": "npx",
      "args": ["-y", "sociallens-mcp"],
      "env": { "SOCIALLENS_API_KEY": "sk_live_..." }
    }
  }
}
```

Then ask: "How many followers does mrbeast have on TikTok right now?" or "Pull the last
5 YouTube videos from mkbhd with their view counts."

---

## Patterns

### Pagination

`followers`, `following`, `search`, and `ads_search` return a `cursor`. Pass it back to
get the next page.

```python
page = client.followers("tiktok_username")
while page.get("cursor"):
    page = client.followers("tiktok_username", cursor=page["cursor"])
```

### Freshness and caching

Reads use a short cache by default. Control it per call:

- `fresh=True` skips the short read cache.
- `cache_max_age="1d"` (also `3d`, `7d`, `14d`, `30d`) lets the source answer from its
  own stored copy, which can be cheaper and faster for data that moves slowly.

```python
p = client.profile("instagram", "nasa", fresh=True)
```

### Errors and credits

Errors are never charged, so a failed read does not cost a credit. Check your balance any
time with the free `ping`. A read returns `402` when you are out of credits: add credits
and the same key keeps working with no code change.

### Platform coverage

All 17 networks support `profile`. The richer endpoints cover the 9 core networks. In the
SDK, `sociallens.PLATFORMS` is the full list, `CORE_PLATFORMS` the core 9, and `COVERAGE`
maps each method to the networks it supports.

```python
import sociallens
print(sociallens.CORE_PLATFORMS)
print(sociallens.COVERAGE["post_transcript"])
```
