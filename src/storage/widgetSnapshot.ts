import type { ISODateKey, PersistedState } from '../models/types';
import { startOfWeek, toDateKey } from '../utils/date';
import {
  getCurrentStreak,
  getRoutineWeekProgress,
  getWeekDays,
  isCompleted,
} from '../utils/week';

/**
 * 2단계(WidgetKit + AppIntent) 연동용 스냅샷.
 *
 * 위젯 확장과 AppIntent는 React Native 런타임 밖에서 돌기 때문에,
 * 앱이 화면을 그릴 때 계산한 결과를 **평평한 JSON 한 덩어리**로 만들어
 * App Group 컨테이너의 UserDefaults(`widget_snapshot`)에 써 두는 구조를 권장한다.
 *
 *   suite:  group.com.jhmo.dailyroutine
 *   key:    widget_snapshot
 *   value:  JSON.stringify(WidgetSnapshot)
 *
 * AppIntent가 위젯에서 체크를 누르면 (1) 이 JSON의 해당 루틴 `isCompletedToday`와
 * `completions`를 갱신하고, (2) 앱은 다음 실행 때 저장소를 다시 읽어 합친다.
 * 그래서 완료 로그를 `YYYY-MM-DD#routineId` 평면 키로 유지한다.
 */
export interface WidgetRoutineSnapshot {
  id: string;
  title: string;
  emoji: string;
  weeklyGoal: number;
  /** 이번 주(월~일) 달성 횟수 */
  completedCount: number;
  isGoalReached: boolean;
  /** 월~일 완료 여부 */
  completedDays: boolean[];
  isCompletedToday: boolean;
  /** 오늘까지 이어진 연속 달성 일수 */
  currentStreak: number;
}

export interface WidgetSnapshot {
  version: number;
  /** 스냅샷을 만든 시각 (epoch ms) */
  generatedAt: number;
  /** 이번 주 월요일 `YYYY-MM-DD` */
  weekStart: ISODateKey;
  /** 오늘 `YYYY-MM-DD` */
  todayKey: ISODateKey;
  /** 완료 로그 원본 (위젯이 직접 토글할 때 사용) */
  completions: Record<string, number>;
  routines: WidgetRoutineSnapshot[];
}

export function buildWidgetSnapshot(
  state: PersistedState,
  reference: Date = new Date(),
): WidgetSnapshot {
  const days = getWeekDays(reference);
  const today = toDateKey(reference);

  return {
    version: state.version,
    generatedAt: Date.now(),
    weekStart: toDateKey(startOfWeek(reference)),
    todayKey: today,
    completions: { ...state.completions },
    routines: state.routines.map((routine) => {
      const progress = getRoutineWeekProgress(routine, state.completions, days);
      return {
        id: routine.id,
        title: routine.title,
        emoji: routine.emoji,
        weeklyGoal: progress.goal,
        completedCount: progress.completedCount,
        isGoalReached: progress.isGoalReached,
        completedDays: progress.completedDays,
        isCompletedToday: isCompleted(
          state.completions,
          today,
          routine.id,
        ),
        currentStreak: getCurrentStreak(
          state.completions,
          routine.id,
          reference,
        ),
      };
    }),
  };
}
