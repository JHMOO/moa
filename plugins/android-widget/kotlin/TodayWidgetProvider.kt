package __WIDGET_PACKAGE__

import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.content.Context
import android.content.Intent
import android.os.Bundle

/**
 * ① 오늘 루틴 체크 위젯.
 *
 * 위젯의 루틴을 누르면(달성률 위젯의 루틴 칸도 같은 브로드캐스트) 이 리시버가 받아
 * 스냅샷(snapshot.json)의 오늘 체크·달성률·횟수를 바로 고치고, 앱에 넘길 기록(pending.json)도
 * 함께 남긴 뒤 **두 위젯을 모두** 즉시 다시 그린다. 앱을 열면 pending.json 을 읽어 실제 기록에 합친다.
 */
class TodayWidgetProvider : AppWidgetProvider() {

    override fun onUpdate(
        context: Context,
        appWidgetManager: AppWidgetManager,
        appWidgetIds: IntArray,
    ) {
        for (appWidgetId in appWidgetIds) {
            WidgetRender.renderTodayWidget(context, appWidgetManager, appWidgetId)
        }
    }

    override fun onAppWidgetOptionsChanged(
        context: Context,
        appWidgetManager: AppWidgetManager,
        appWidgetId: Int,
        newOptions: Bundle,
    ) {
        WidgetRender.renderTodayWidget(context, appWidgetManager, appWidgetId)
    }

    override fun onReceive(context: Context, intent: Intent) {
        when (intent.action) {
            ACTION_TOGGLE -> {
                val routineId = intent.getStringExtra(EXTRA_ROUTINE_ID)
                if (!routineId.isNullOrEmpty()) {
                    WidgetStore.toggle(context, routineId)
                    WidgetRender.updateAll(context)
                }
                return
            }

            ACTION_MIDNIGHT,
            Intent.ACTION_DATE_CHANGED,
            Intent.ACTION_TIME_CHANGED,
            Intent.ACTION_TIMEZONE_CHANGED -> {
                // 날짜가 바뀌면 오늘 체크 상태를 새로 그린다 (달성률 위젯도 함께).
                WidgetRender.updateAll(context)
                return
            }
        }
        super.onReceive(context, intent)
    }

    companion object {
        const val ACTION_TOGGLE = "__APP_PACKAGE__.widget.action.TOGGLE_TODAY"
        /** 다음 자정에 스스로 다시 그리기 위한 알람 (DATE_CHANGED 는 Android 8+ 에서 오지 않는다) */
        const val ACTION_MIDNIGHT = "__APP_PACKAGE__.widget.action.MIDNIGHT"
        const val EXTRA_ROUTINE_ID = "routine_id"
    }
}
