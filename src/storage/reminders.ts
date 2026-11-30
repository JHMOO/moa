import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

import type { PersistedState } from '../models/types';
import { addDays, startOfDay, toDateKey } from '../utils/date';
import { isCompleted } from '../utils/week';
import { isRestDay } from '../utils/targets';

/**
 * 루틴 알림.
 *
 * 매일 반복 알림 대신 **앞으로 며칠치 한 번짜리 알림**을 미리 걸어 둔다.
 * 그래야 오늘 이미 완료한 루틴은 오늘 알림만 빼고 걸 수 있다.
 * 상태가 바뀔 때마다(체크·루틴 수정) 전부 지우고 다시 건다. 앱을 며칠 안 열어도
 * 걸어 둔 날까지는 울리고, 다음에 앱을 열면 다시 채워진다.
 *
 * iOS 는 한 앱이 걸어 둘 수 있는 알림이 64개라, 루틴 수에 맞춰 날짜 수를 줄인다.
 */

const CHANNEL_ID = 'routine-reminders';
const MAX_SCHEDULED = 60;
const MAX_DAYS = 7;

let configured = false;

function configure() {
  if (configured) return;
  configured = true;
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: true,
      shouldSetBadge: false,
    }),
  });
  if (Platform.OS === 'android') {
    Notifications.setNotificationChannelAsync(CHANNEL_ID, {
      name: '루틴 알림',
      importance: Notifications.AndroidImportance.DEFAULT,
    }).catch(() => undefined);
  }
}

/** 알림 권한을 확인하고, 아직 묻지 않았으면 묻는다. 허용되면 true */
export async function ensureReminderPermission(): Promise<boolean> {
  configure();
  try {
    const current = await Notifications.getPermissionsAsync();
    if (current.granted) return true;
    if (!current.canAskAgain) return false;
    const asked = await Notifications.requestPermissionsAsync();
    return asked.granted;
  } catch {
    return false;
  }
}

/**
 * 다시 걸기는 한 번에 하나씩만 — 앞의 작업이 알림을 거는 중에 다음 작업이 '모두 지우기'를 하면
 * 앞 작업의 늦게 걸린 알림이 남아 같은 알림이 두 번 울릴 수 있다.
 */
let rescheduleChain: Promise<void> = Promise.resolve();

/** 걸려 있는 알림을 모두 지우고, 지금 상태에 맞춰 다시 건다 */
export function rescheduleReminders(state: PersistedState, now?: Date): Promise<void> {
  const run = rescheduleChain.then(() => rescheduleNow(state, now ?? new Date()));
  rescheduleChain = run.catch(() => undefined);
  return run;
}

async function rescheduleNow(state: PersistedState, now: Date) {
  configure();
  const withReminder = state.routines.filter((routine) => routine.reminderTime);
  try {
    await Notifications.cancelAllScheduledNotificationsAsync();
    if (withReminder.length === 0) return;
    const permission = await Notifications.getPermissionsAsync();
    if (!permission.granted) return;

    const days = Math.max(1, Math.min(MAX_DAYS, Math.floor(MAX_SCHEDULED / withReminder.length)));
    const today = startOfDay(now);
    const jobs: Promise<string>[] = [];
    for (let offset = 0; offset < days; offset += 1) {
      const day = addDays(today, offset);
      const dateKey = toDateKey(day);
      for (const routine of withReminder) {
        const [hour, minute] = (routine.reminderTime ?? '').split(':').map(Number);
        const at = new Date(day.getFullYear(), day.getMonth(), day.getDate(), hour, minute);
        if (at.getTime() <= now.getTime()) continue;
        if (isCompleted(state.completions, dateKey, routine.id)) continue;
        if (isRestDay(routine, dateKey)) continue;
        jobs.push(
          Notifications.scheduleNotificationAsync({
            content: {
              title: `${routine.emoji} ${routine.title}`,
              body: '오늘 루틴, 지금 해 볼까요?',
              data: { routineId: routine.id, dateKey },
            },
            trigger: {
              type: Notifications.SchedulableTriggerInputTypes.DATE,
              date: at,
              channelId: CHANNEL_ID,
            },
          }),
        );
      }
    }
    await Promise.all(jobs);
  } catch (error) {
    console.warn('[reminders] 알림을 다시 걸지 못했습니다.', error);
  }
}

/** `07:30` → `오전 7:30` */
export function formatReminderTime(time: string): string {
  const [hour, minute] = time.split(':').map(Number);
  const period = hour < 12 ? '오전' : '오후';
  const displayHour = hour % 12 === 0 ? 12 : hour % 12;
  return `${period} ${displayHour}:${String(minute).padStart(2, '0')}`;
}
