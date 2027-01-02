/**
 * 앱 전체에서 쓰는 데이터 모델.
 *
 * 2단계(WidgetKit + AppIntent)에서는 이 모델을 그대로 Swift 쪽 Codable 구조체로 옮겨
 * App Group 공유 저장소(JSON)에서 읽고 쓸 수 있도록, 화면 코드와 완전히 분리해 두었다.
 * 저장 키는 모두 `YYYY-MM-DD`(로컬 시간대) 문자열이다.
 */

/** 로컬 시간대 기준 날짜 키. 예: `2026-11-25` */
export type ISODateKey = string;

/** 루틴 한 개 */
export interface Routine {
  /** 안정적인 고유 id. 2단계 위젯/AppIntent도 같은 id로 완료를 기록한다. */
  id: string;
  /** 화면에 보이는 이름. 예: `영어 스피킹 10분` */
  title: string;
  /** 카드에 보이는 이모지. 예: `💧` */
  emoji: string;
  /** 주간 목표 횟수 (1~7). 월~일 기준으로 센다. */
  weeklyGoal: number;
  /** 만든 시각 (epoch ms) */
  createdAt: number;
  /** 목록 정렬 순서 (작을수록 위) */
  sortOrder: number;
  /** 매일 알림 시각 `HH:MM` (없으면 알림 없음). 그날 이미 완료했으면 울리지 않는다. */
  reminderTime?: string;
  /** 수치 기록 단위 (예: `잔`, `쪽`, `분`). 있으면 기록 시트에서 숫자를 남길 수 있다. */
  unit?: string;
  /**
   * 하루 목표 횟수 (1~20). 있으면 누를 때마다 횟수가 1씩 오른다.
   * - `atLeast`: 그날 N회 이상이면 달성 — 넘길수록 달성률 칸 색이 진해진다
   * - `atMost` : 그날 N회 이하면 달성 (0회도 달성) — 예: 커피 한 잔 이하
   */
  dailyTarget?: number;
  targetMode?: TargetMode;
  /**
   * 쉬는 요일 (0=일 ~ 6=토). 그날은 오늘 진행률·연속 기록·실패 표시·알림에서 빠진다.
   * 쉬는 날에 해도 기록은 그대로 남는다.
   */
  restDays?: number[];
  /** 건강 앱 연동 (iOS) — 그날 합계가 목표 이상이면 앱을 열 때 자동 완료 */
  health?: HealthLink;
  /**
   * 건강 앱에 쓰기 (iOS) — 체크·횟수 +1 마다 그 시각에 물 `amountMl` mL 를 기록하고,
   * 체크 해제·횟수 −1 이면 그날 이 루틴이 쓴 마지막 기록을 지운다. 없으면 쓰지 않는다.
   */
  healthWrite?: HealthWrite;
}

/** 건강 앱에 쓰는 기록 — 지금은 물만 */
export interface HealthWrite {
  type: 'water';
  /** 한 번 체크할 때 쓰는 양 (mL) */
  amountMl: number;
}

/** 건강 앱에서 읽는 지표 */
export type HealthMetric = 'steps' | 'exercise' | 'workout' | 'water' | 'stretch' | 'mindful';

export interface HealthLink {
  metric: HealthMetric;
  /** 걸음 수 · 분 · mL */
  goal: number;
}

export type TargetMode = 'atLeast' | 'atMost';

/**
 * 완료 로그 키: `${YYYY-MM-DD}#${routineId}`
 * 예: `2026-11-25#rtn_ab12cd`
 */
export type CompletionKey = string;

/**
 * 완료 로그. 키 하나가 "그날 그 루틴을 했다"는 사실 하나이고,
 * 값은 완료 시각(epoch ms)이다. 하루 한 번만 기록한다.
 *
 * 2단계의 AppIntent가 0.1초 안에 끄고 켜야 하므로, 날짜별 배열이 아니라
 * "한 키 = 한 완료"인 평면(flat) 맵으로 두었다. Swift에서는
 * `[String: Double]` 하나만 읽고 쓰면 된다.
 */
export type CompletionLog = Record<CompletionKey, number>;

/** 그날 그 루틴에 남긴 메모·수치 (키는 완료 로그와 같은 `${날짜}#${id}`) */
export interface RoutineEntry {
  value?: number;
  memo?: string;
}

export type EntryLog = Record<CompletionKey, RoutineEntry>;

/** 그날 그 루틴을 누른 횟수 */
export type CountLog = Record<CompletionKey, number>;

/** AsyncStorage에 저장하는 최상위 상태 */
export interface PersistedState {
  /** 저장 스키마 버전. 구조를 바꿀 때 마이그레이션 지점으로 쓴다. */
  version: number;
  routines: Routine[];
  completions: CompletionLog;
  /** 메모·수치 기록 (없을 수 있다 — 예전 저장본·백업 호환) */
  entries?: EntryLog;
  /** 하루 목표 횟수가 있는 루틴의 그날 횟수 (키는 완료 로그와 같은 `${날짜}#${id}`) */
  counts?: CountLog;
  /**
   * 건강 앱 자동 완료를 이미 적용한 날 (키는 완료 로그와 같은 `${날짜}#${id}`, 값은 적용 시각).
   * 앱을 다시 켜도 같은 날 두 번 켜지 않게 — 사용자가 직접 해제한 체크를 되살리지 않는다.
   * 없을 수 있다 (예전 저장본·백업 호환). 최근 며칠 것만 남긴다.
   */
  healthApplied?: CompletionLog;
  /** 마지막으로 저장한 시각 (epoch ms) */
  updatedAt: number;
}
