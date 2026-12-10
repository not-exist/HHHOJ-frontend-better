# 字段映射对照表

所有映射集中在 `src/services/api/real.ts`。页面只消费 `src/types.ts` 的领域类型，不直接接触 HHHOJ 的原始 JSON。

## 0. 通用规则

| HHHOJ | TwilightOJ 领域 | 说明 |
|---|---|---|
| 响应信封 `{success:true,...}` | 直接解包 | `success !== true` 抛 `ApiError(code,message,status)` |
| 时间文本 `YYYY-MM-DD HH:MM:SS` | epoch ms | 按 `Asia/Shanghai` 解析（无时区后缀时补 `+08:00`） |
| `used_memory`（KB） | `memoryMb`（MB） | `/1024`，保留 1 位小数 |
| 测试点 XML `memory`（KB） | `TestcaseResult.memoryMb` | `/1024` 取整 |
| `tot_size`（bytes） | `codeSizeKb` | `/1024`，保留 1 位小数 |
| `ac_num` / `submit_num` | `solved` / `submissions` | 列表页通过率 = `ac_num / submit_num` |
| `zan` / `my_zan` / `zan_multi` | `zan` / `myZan` / `zanMulti` | 总票数 / 我的净票 / 是否允许多票；缺少 `my_zan` 的列表（`/api/blogs`）按未投票处理 |

## 1. 首页 `/api/home`

```json
{
  "announcements": [{ "id", "poster", "title", "post_time", "zan", "level" }],
  "user_ranklist": [{ "rank", "username", "realname", "motto", "rating" }],
  "problem_ranklist": [{ "rank", "username", "realname", "motto", "ac_num" }]
}
```

| 原始 | 领域 |
|---|---|
| `announcements[].id/title` | `Announcement.id/title/titleEn` |
| `announcements[].post_time` | `Announcement.date`（取前 10 位） |
| `announcements[].level > 0` | `Announcement.pinned` |
| `user_ranklist` | `HomeData.userRanklist` |
| `problem_ranklist` | `HomeData.problemRanklist` |

近期比赛来自 `/api/contests` 的 `active` + `finished`，前端取 `phase !== finished` 的前三条。

## 2. 题库

### 列表 `/api/problems?page=&size=&search=&tag=`

```json
{ "items": [{ "id", "title", "ac_num", "submit_num", "zan", "zan_multi", "my_zan", "tags", "my_best_ac_submission_id" }], "total" }
```

| 原始 | 领域 |
|---|---|
| `ac_num` / `submit_num` | `solved` / `submissions` |
| `my_best_ac_submission_id != null` | 已通过，列表显示 ✓ |
| `tags` | `tags` |
| `zan` | `zan` |
| `my_zan` | `myZan` |
| `zan_multi` | `zanMulti`（可重复赞；普通用户 ±20，管理员不限） |

接口要求登录。客户端分页：每页 100 条拉全量，再在浏览器内做 12 条/页的分页、搜索、标签与状态筛选。

### 详情 `/api/problems/:id[?contest_id=]`

```json
{
  "problem": { "id", "title", "zan", "zan_multi", "my_zan", "tags" },
  "statement_html": "...",
  "statement_pdf": "",
  "limits": { "time": 1, "memory": 256 },
  "submission_requirement": [{ "name": "answer", "type": "source code", "file_name": "answer.code", "languages": ["C++17"] }],
  "can_submit": true,
  "prev_problem_id", "next_problem_id",
  "contest": { "id", "title" } | null
}
```

| 原始 | 领域 |
|---|---|
| `statement_html` | `statementHtml`（DOMPurify + MathML） |
| `limits.time`（秒） | `timeLimitMs = time * 1000` |
| `limits.memory`（MB） | `memoryLimitMb` |
| `submission_requirement` | `submissionRequirement` |
| `can_submit` | `canSubmit` |
| `prev_problem_id` / `next_problem_id` | 上一题 / 下一题 |
| `contest` | `contestId` / `contestTitle` |
| `problem.zan` / `problem.my_zan` / `problem.zan_multi` | `zan` / `myZan` / `zanMulti` |
| 详情接口没有通过率 | `countsKnown = false`，侧栏显示 — |

提交表单字段（对照原站 `SubmissionForm`）：

```text
answer_<itemName>_upload_type = editor
answer_<itemName>_editor      = <源码>
answer_<itemName>_language    = <语言>
POST /api/problems/:id/submissions[?contest_id=]
→ { submission_id }
```

## 3. 提交记录

### 列表 `/api/submissions?problem_id=&submitter=&language=&status=&page=&size=`

```json
{ "items": [{ "id", "problem_id", "problem_title", "contest_id", "submitter", "status", "status_details", "result_error", "score", "language", "used_time", "used_memory", "tot_size", "submit_time", "judge_time" }], "total" }
```

| 原始 | 领域 |
|---|---|
| `status` | 先取 `, ` 前的 head；映射见下 |
| `score` | `score`（null → 0） |
| `used_time` | `timeMs` |
| `used_memory`（KB） | `memoryMb` |
| `tot_size` | `codeSizeKb` |
| `submit_time` | `submittedAt` |
| `problem_title` | `problemTitle` |
| `result_error` | 用于 CompileError / RuntimeError 判定 |

### verdict 映射

| HHHOJ | TwilightOJ |
|---|---|
| `status = Waiting` | `Pending` |
| `status = Judging` 或 `Judged, Waiting` / `Judged, Judging` | `Judging` |
| `Judged` + `result_error` 含 `compile` | `CompileError` |
| `Judged` + `result_error` 其他 | `RuntimeError` |
| `Judged` + `score >= 100` | `Accepted` |
| `Judged` + 其他 score | `WrongAnswer` |

提交详情 `/api/submissions/:id` 额外返回：

```json
{
  "submission": {...},
  "problem": { "id", "title" },
  "content": [{ "type": "source code", "name", "file_name", "language", "content" }] | null,
  "details": "<tests><test num info score time memory .../></tests>",
  "final_result_details": "...",
  "hack": ..., "hacks": [...]
}
```

- `content` 为 `null` 表示当前账号无权看代码（不是自己的提交 / 非管理员）。
- `details` 中的 `<test>` 被解析为 `TestcaseResult[]`；`info` 映射到 verdict，`memory` KB → MB。
- 若有测试点失败，整体 verdict 采用第一个失败测试点的 verdict。
- 轮询：`/api/submissions/status?ids=1,2,3` 每 1 秒一次，直到 `judged=true`，然后重新拉列表。

## 4. 比赛

### 列表 `/api/contests?active_page=&finished_page=&size=`

```json
{
  "active": { "items": [...], "total": 0 },
  "finished": { "items": [...], "total": 0 },
  "countdown": null,
  "viewer": { "admin": false, "can_create": false }
}
```

| 原始 | 领域 |
|---|---|
| `name` | `title` / `titleEn` |
| `cur_progress` | `phase`：`in_progress`→running，`not_started`→upcoming，`pending_publish`→pending_publish，`finished`→finished |
| `contest_type` | `rule`（ACM / OI / IOI / AFC，未知按 OI） |
| `start_time` / `end_time` | `startAt` / `endAt` |
| `player_num` | `participantCount` |
| `has_registered` | `registered` |
| `last_min` | `lastMin` |
| `zan` / `my_zan` / `zan_multi` | `zan` / `myZan` / `zanMulti`（可重复赞；普通用户 ±20，管理员不限） |

### 详情 `/api/contests/:id/dashboard`

| 原始 | 领域 |
|---|---|
| `contest`（含 `rated.enabled`、`registered`、`zan`、`my_zan`、`zan_multi`、`contest_type`、`cur_progress`） | `Contest`；赞字段映射为 `zan` / `myZan` / `zanMulti`，赛制支持 AFC，待公布状态保留 |
| `description_html` | `descriptionHtml` |
| `problems[]` | `ContestDetailData.problems`（id/title/pos/my_ac_submission_id） |
| `notices[]` | 公告 tab |
| `can_ask` | `canAsk`（仅保留） |

### 榜单 `/api/contests/:id/standings`

```json
{
  "problems": [{ "pos", "problem_id", "title" }],
  "rows": [{ "rank", "username", "realname", "total_score", "total_time", "total_memory", "cells": [{ "pos", "score", "time", "waiting" }] }]
}
```

| 原始 | 领域 |
|---|---|
| `total_score` | `score` / `totalScore` |
| `total_time`（秒） | `penaltyMinutes = round(total_time/60)` |
| `cells[].score > 0` | ACM：solved、`solvedAtMin = round(time/60)`；OI：显示分数 |
| `cells[]` 按 `pos` 对齐到题目列（缺失补 0） | `StandingsRow.cells` |

榜单接口可能因未报名 / 未公布而报错；页面显示错误信息并提供“原站榜单”链接。

## 5. 博客 / 讨论区

### 列表 `/api/blogs?page=&size=`

```json
{ "items": [{ "id", "poster", "title", "post_time", "zan" }], "total": 0 }
```

| 原始 | 领域 |
|---|---|
| `poster` | `author` |
| `title` | `title` / `titleEn` |
| `post_time` | `createdAt` |
| `zan` | `likes` |
| 无标签 | `node='share'`，前端隐藏节点筛选 |

该列表不返回 `my_zan`，列表项的 `myZan` 按 0 处理（首次点击前不高亮，见“已知限制”）。

### 详情 `/api/blogs/:id?with_comments=1&comment_page=1&comment_size=20`

```json
{
  "blog": { "id", "poster", "title", "content_html", "post_time", "zan", "tags" },
  "my_zan": 0,
  "comments": { "items": [{ "id", "poster": { "username", ... }, "content", "post_time", "zan", "my_zan", "replies": [...] }], "total": 0 }
}
```

| 原始 | 领域 |
|---|---|
| `content_html` | `contentHtml`（DOMPurify + MathML） |
| `tags` | `tags` |
| `poster.username` | 评论作者 |
| `zan` / `my_zan` | 帖子与顶层评论的 `likes` / `myZan`；回复只有 `likes`，不显示赞/踩按钮 |
| `comments.total` | `commentCount` |

评论写入：

```text
POST /api/blogs/:id/comments                     { content }
POST /api/blogs/:id/comments/:commentId/replies  { content }
```

### 赞 / 踩 `POST /api/zan`

```text
POST /api/zan                              { type: "P"|"C"|"B"|"BC", id, delta: 1|-1 }
POST /api/zan?contest_id=<contestId>       （题目位于比赛上下文时）
→ { zan, my_zan }
```

| type | 目标 |
|---|---|
| `P` | 题目 |
| `C` | 比赛 |
| `B` | 博客帖子 |
| `BC` | 博客评论（仅顶层评论展示按钮） |

- 返回 `{ zan, my_zan }`：目标总票数与我的净票。
- 非 `zan_multi` 目标：同侧再点不变，对侧归零。
- `zan_multi` 为 true 的目标按次累加；普通用户净票上限 ±20，达到上限后同向点击报错（前端 toast“每个对象最多点 20 次”），管理员不限。
- `contest_id` 只在比赛上下文传递：从 `?contest_id=` 打开题目时，`/api/problems/:id` 与投票请求都带该参数。

## 6. 用户资料 `/api/users/:username`

```json
{
  "user": { "username", "email", "qq", "sex", "motto", "realname", "rating", "avatar_hash" },
  "groups": [{ "name", "note" }],
  "ac_problems": [1, 2],
  "rating_history": [{ "contest_id", "name", "start_time", "rank", "rating", "delta" }],
  "register_time": "..."   // 仅超级管理员可见
}
```

| 原始 | 领域 |
|---|---|
| `user.motto` | `bio` / `bioEn` |
| `user.realname` | `school` / `realName` |
| `ac_problems` | `acCount`，批量 `/api/problems/batch` 取标题 |
| `rating_history[].rating` | `ratingHistory`（曲线） |
| `groups[].name` | 资料卡徽章 |
| `register_time` | `joinedAt`（无权限时显示 —） |

### 用户卡片 `/api/users/cards?names=a,b`

```json
{ "cards": { "alice": { "username", "rating", "rank_percent", "is_superuser", "avatar_hash", "badge": { "text", "color", "text_color" } } } }
```

| 原始 | 领域 |
|---|---|
| `rating` | `UserCard.rating` |
| `rank_percent` | `UserCard.rankPercent`（用户名默认配色：0 榜首，1 榜尾） |
| `is_superuser` | `UserCard.isSuperuser`（管理员彩虹名） |
| `avatar_hash` | `UserCard.avatarHash` |
| `badge.*` | `UserCard.badge`（用户名后的徽章） |

`UserLink` 通过 `src/components/useUserCards.ts` 按页批量请求，同一 tick 合并，单批最多 500 个名字。

补充请求：

- `/api/submissions?submitter=<name>&size=100` → 提交 tab 与提交总数
- `/api/users/<name>/blogs?page=1&size=100` → 讨论帖子 tab
- `/api/problems/batch?ids=...` → 已解决题目标题（接口要求登录）

## 7. 认证

| 操作 | 端点 | 说明 |
|---|---|---|
| 会话 | `GET /api/auth/me` | `user` 为 null 表示未登录；`usergroup` 0/1/2/3/4 → pending/user/admin/teacher/developer |
| 登录 | `POST /api/auth/login` | `{ username, password: md5(password, CLIENT_SALT) }` |
| 注册 | `POST /api/auth/register` | `{ username, password: md5(...), email, realname, motto }` |
| 登出 | `POST /api/auth/logout` | 清除 `hhhoj_session` |

`CLIENT_SALT = IsVmReCClDLEBJGHemt9ZsIqxPambZFR`，与 HHHOJ `frontend/src/config.ts` 保持一致。

注册后的真实行为：第一个用户成为管理员，其余用户进入 `pending`，需管理员审核后才能登录。前端在注册成功后跳转登录页并提示等待审核；不会伪造会话。

## 8. 回退路径

以下原站能力不接管，导航到这些路径时脚本在路由门退出，由 HHHOJ 原站完整提供：

- 博客写作 / 删除 / 归档 / 幻灯片：`/blog/:username/...`
- 提交详情与 hack：`/submission/:id`
- 比赛内提交、报名、管理、AFC 榜：`/contest/:id/submissions`、`/contest/:id/register`、`/contest/:id/manage` 等
- 题目数据管理 / 题解 / 附件：`/problem/:id/manage/*`、`/problem/:id/solution`
- 私信、系统消息、用户设置：`/user/msg`、`/user/system-msg`、`/user/modify-profile`
- ranklist、公告、FAQ、反馈、捐赠、后台：`/ranklist`、`/announcements`、`/faq`、`/feedback`、`/donate/*`、`/super-manage/*`

## 9. HHHOJ v0.5.1 / C++ backend contract update

对照 HHHOJ `master`（commit `13055bda923bb793c2add1ebad2dfe7f2dc56935`，2026-12-10 读取）核对。成功响应仍为 `{success:true,...}`，列表仍使用 `{items,total}`，写入仍使用 `POST`，文件输入仍使用 `multipart/form-data`。

### 9.1 题目与提交要求

- `GET /api/problems` 的列表项可附带 `can_manage_meta`、`can_write`；接管层映射为题目领域的 `canManageMeta`、`canWrite`。
- `GET /api/problems/:id` 的 `custom_test_requirement` 可能为 `null` 或要求数组；`custom_test` 返回本人最近一次自定义测试状态。文本要求可带 `field`，提交层按 `field` 生成表单字段。
- `POST /api/problems/:id/submissions?contest_id=` 继续返回 `{submission_id}`；支持多个 source/text requirement，每项带 `<base>_upload_type`、`<base>_editor`、可选 `<base>_file`，源码项额外带 `<base>_language`。
- 新增 `POST /api/problems/:id/custom-tests?contest_id=`，返回 `{custom_test_id}`；`GET /api/problems/:id/custom-tests/:tid` 返回 `{judged,status,result}`。接管页支持提交与轮询。

### 9.2 语言与评测状态

HHHOJ v0.5.1 新增 `C17`、`C++20`、`C++23`；保留 `C`、`C++`、`C++11/14/17`。接管层语言选项和模板已同步。

`GET /api/submissions` 仍返回原始 `status/result_error/score`，但筛选参数为：

- `problem_id`、`contest_id`、`submitter`
- `min_score`、`max_score`
- `language`（含 `hack`）
- `status=waiting|judging|accepted|unaccepted|compile_error|judgement_failed|cancelled`

接管层继续把原始状态归一化为领域 `Verdict`，新增 `JudgementFailed` 和 `Cancelled`；`Judged, Waiting` 仍显示为评测中，避免两阶段评测在 UI 中提前显示终态。

### 9.3 提交详情

`GET /api/submissions/:id` 的最新字段包括 `details_faded`、`final_result_details`、`hack`、`can_rejudge`、`can_cancel_score`、`can_delete`、`can_hack`。详情 XML 中的 `info-block` 会映射为分块详情；比赛进行中的隐藏内容由 `details_faded` 提示用户。

提交摘要/详情中的比赛字段 `contest_title`、`contest_rank`、`contest_type`、`contest_progress` 已归一化到领域模型，AFC 赛制映射为 `ContestRule='AFC'`。

### 9.4 比赛

`GET /api/contests` 返回 `active`、`finished`、`countdown`、`viewer`；列表项支持 `pending_publish`、`AFC`、`managers`、`groups` 和现有投票字段。`countdown` 映射为 `countdown.contestId/name/restSeconds`，viewer 映射为 `admin/canCreate`。

`GET /api/contests/:id/dashboard` 额外返回 `my_asks`、`public_asks`、`my_is_rated`；`GET /api/contests/:id/standings` 的 cell 可带 `attempts`。接管层保留旧公告/榜单领域接口，并保留这些新版字段供后续页面扩展。

### 9.5 错误

服务端失败仍为 `{success:false,code,message,detail?}`。`message` 保留服务端原文，`detail` 优先显示；没有 message 时 transport 回退到 HTTP `statusText`。HTTP 状态继续区分 401、403、404、409。
