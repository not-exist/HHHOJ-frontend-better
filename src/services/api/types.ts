import type {
  Announcement,
  Comment,
  Contest,
  HomeData,
  OJUser,
  Problem,
  StandingsRow,
  Submission,
  Thread,
  UserRole,
} from '@/types'
import type { ZanDelta, ZanTargetType } from '@/utils/zan'

export interface SessionUser {
  username: string
  usergroup: number
  role: UserRole
  rating: number
  email?: string
  unreadMessages?: number
  unreadSystemMessages?: number
  groups?: { name: string; note?: string }[]
  selectedGroup?: string
}

export interface UserCard {
  username: string
  rating: number
  /** 0 = 榜首，1 = 榜尾；非普通用户为 1 */
  rankPercent: number
  isSuperuser: boolean
  avatarHash: string
  badge?: { text: string; color: string; textColor: string }
}

export interface RegisterInput {
  username: string
  password: string
  email: string
  realname: string
  motto: string
}

export type SubmissionStatusFilter =
  | 'waiting'
  | 'judging'
  | 'accepted'
  | 'unaccepted'
  | 'compile_error'
  | 'judgement_failed'
  | 'cancelled'

export interface SubmissionListParams {
  page?: number
  size?: number
  problemId?: number
  contestId?: number
  submitter?: string
  minScore?: number
  maxScore?: number
  language?: string
  status?: SubmissionStatusFilter | 'Waiting' | 'Judging'
}

export interface SubmissionPage {
  items: Submission[]
  total: number
}

export interface SubmissionStatus {
  id: number
  judged: boolean
  status: string
  statusDetails: string
}

export interface SubmissionPartInput {
  name: string
  type: 'source code' | 'text'
  field?: string
  editor?: string
  language?: string
  file?: File | null
}

export interface CreateSubmissionInput {
  problemId: number
  /** submission_requirement 中 source code 条目的 name，通常是 answer */
  itemName: string
  language: string
  code: string
  contestId?: number | null
  /** 多文件/文本题目的完整字段；未提供时使用上面的单源码兼容字段。 */
  parts?: SubmissionPartInput[]
}

export interface ContestProblem {
  id: number
  title: string
  pos: number
  myAcSubmissionId: number | null
}

export interface ContestListData {
  items: Contest[]
  active: { items: Contest[]; total: number }
  finished: { items: Contest[]; total: number }
  countdown: { contestId: number; name: string; restSeconds: number } | null
  viewer: { admin: boolean; canCreate: boolean }
}

export interface CustomTestStatus {
  judged: boolean
  status: string
  result: { details?: string } | null
}

export interface ContestQuestion {
  id: number
  username: string
  content: string
  answer?: string | null
  postTime: string
  replyTime?: string | null
  hidden?: boolean
}

export interface ContestDetailData {
  contest: Contest
  problems: ContestProblem[]
  notices: { id: number; title: string; content: string; time: string }[]
  standings: StandingsRow[] | null
  standingsError?: string
  canAsk?: boolean
  myIsRated?: number | null
  myAsks?: ContestQuestion[]
  publicAsks?: { items: ContestQuestion[]; total: number }
}

export interface UserProfileData {
  user: OJUser
  groups: { name: string; note?: string }[]
  solved: Problem[]
  submissions: Submission[]
  submissionsTotal: number
  threads: Thread[]
  ratingHistory: { contestId: number; name: string; startTime: string; rank: number; rating: number; delta: number }[]
}

export interface RanklistPage {
  items: HomeData['userRanklist']
  total: number
}

export interface ThreadPage {
  items: Thread[]
  total: number
}

export interface ZanResult {
  my_zan: number
  zan: number
}

export interface ApiClient {
  readonly isMock: boolean

  home(): Promise<HomeData>
  announcements(): Promise<Announcement[]>
  problems(): Promise<Problem[]>
  problem(id: number, contestId?: number): Promise<Problem | undefined>
  contests(): Promise<ContestListData>
  contest(id: number): Promise<ContestDetailData>
  threads(): Promise<Thread[]>
  thread(id: number): Promise<Thread | undefined>
  user(name: string): Promise<UserProfileData | undefined>
  userCards(names: string[]): Promise<Record<string, UserCard>>

  submissions(params?: SubmissionListParams): Promise<SubmissionPage>
  submission(id: number): Promise<Submission | undefined>
  createSubmission(input: CreateSubmissionInput): Promise<number>
  createCustomTest(input: { problemId: number; parts: SubmissionPartInput[]; contestId?: number | null }): Promise<number>
  customTestStatus(problemId: number, testId: number): Promise<CustomTestStatus>
  submissionStatus(ids: number[]): Promise<SubmissionStatus[]>

  postComment(blogId: number, content: string, replyTo?: number): Promise<void>
  vote(type: ZanTargetType, id: number, delta: ZanDelta, contestId?: number): Promise<ZanResult>

  auth: {
    me(): Promise<SessionUser | null>
    login(username: string, password: string): Promise<SessionUser>
    register(input: RegisterInput): Promise<string>
    logout(): Promise<void>
  }
}

export type { Comment, Announcement, Contest, OJUser, Problem, StandingsRow, Submission, Thread }
